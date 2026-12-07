// ==================================================
// VascGuard AI — servo board: regular ESP32 (ESP32 Dev Module) + 2 PWM servos
//
//   Left servo  signal → GPIO16
//   Right servo signal → GPIO17
//
// 1. เชื่อมต่อ Wi-Fi (ชื่อ/รหัสผ่านอยู่ใน secrets.h)
// 2. เชื่อมต่อ MQTT แล้วแจ้งสถานะ "online"
// 3. รอคำสั่งจากเว็บ (ท่าแขนตามหน้าจอ, ขวา/ซ้าย, ซ้าย = 180 − ขวา; เว็บส่งซ้ำทุกครั้งที่กดปุ่ม):
//    หน้าแรก/เริ่ม/หน้าอื่น ๆ  ขวา 0°  ซ้าย 180°
//    หน้าวิธีตรวจ + ระหว่างวัด  ขวา 90° ซ้าย 90°
//    หน้าผล: เต้น  ขวา 120°↔0°  ซ้าย 60°↔180°
//
// MQTT topics (base = tensai/dualservo — ที่อยู่เดียวกับโค้ด dual-servo ของทีม):
//   <base>/cmd     {"angle":90,"left":90,"right":90}  ส่งมาจากเว็บ (หน้าวิธีการตรวจ)
//                  มี left/right ใช้ค่าแยกข้าง ไม่มีก็ใช้ "angle" (หรือ "deg") ทั้งสองข้าง
//   <base>/status  retained {"state":"online","left":90,"right":90}  หลังขยับเสร็จ
//                  ("offline" = last will ถ้าบอร์ดหลุด)
//
// ไฟเลี้ยงเซอร์โว: ใช้แหล่งจ่ายแยก (เช่น 12 V ตามสเปกเซอร์โว) และต่อ GND ร่วมกับ ESP32
// ห้ามจ่ายไฟเซอร์โวจากขา 3V3/5V ของ ESP32
//
// Libraries: ESP32Servo, PubSubClient — Board: "ESP32 Dev Module"
// ==================================================

#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <ESP32Servo.h>

#include "secrets.h"  // WIFI_SSID, WIFI_PASSWORD — คัดลอก secrets.example.h เป็น secrets.h

// ==================================================
// Servos
// ==================================================

constexpr int LEFT_PIN = 16;
constexpr int RIGHT_PIN = 17;

// ช่วงหมุนทั้งหมดของเซอร์โว: 360 = เซอร์โว 360° (0–360°), ถ้าเป็นเซอร์โว 180° ให้ตั้ง 180
// (มุมที่เกินช่วงจะถูกตัดไว้ที่มุมสูงสุด)
constexpr float RANGE_DEG = 360;

// ความกว้างพัลส์ที่ 0° และที่ RANGE_DEG (ส่วนใหญ่ 500–2500 µs) — ปรับได้ถ้าเซอร์โวดันสุดแล้วมีเสียงครืด
constexpr int PULSE_MIN_US = 500;
constexpr int PULSE_MAX_US = 2500;

// ถ้าติดตั้งเซอร์โวสองข้างแบบกลับด้านกัน (กระจกเงา) ให้ตั้ง true กับข้างที่หมุนกลับ
// (เว็บกลับด้านแขนซ้ายให้อยู่แล้ว: ซ้าย = 180 − ขวา ปกติจึงไม่ต้องตั้ง)
constexpr bool LEFT_REVERSED = false;
constexpr bool RIGHT_REVERSED = false;

// มุมตอนเปิดเครื่อง (แขนลง) — เซอร์โวจะกระตุกไปที่มุมนี้ครั้งเดียวตอนจ่ายไฟ
// ท่าพัก เหมือนที่เว็บสั่งบนหน้าแรก: ขวา 0°, ซ้าย 180°
constexpr float LEFT_START_DEG = 180;
constexpr float RIGHT_START_DEG = 0;

// ความเร็วในการขยับ (องศา/วินาที) ให้แขนยกขึ้นนุ่ม ๆ
constexpr float SPEED_DEG_PER_S = 90;
constexpr uint32_t STEP_MS = 20;

Servo leftServo;
Servo rightServo;

float leftNow = LEFT_START_DEG;
float rightNow = RIGHT_START_DEG;
float leftTarget = LEFT_START_DEG;
float rightTarget = RIGHT_START_DEG;
bool reportWhenDone = false;
uint32_t lastStep = 0;

// ==================================================
// MQTT
// ==================================================

const char *MQTT_HOST = "broker.hivemq.com";
constexpr uint16_t MQTT_PORT = 1883;
const char *TOPIC_STATUS = "tensai/dualservo/status";
const char *TOPIC_CMD = "tensai/dualservo/cmd";

constexpr uint32_t MQTT_RETRY_MS = 5000;

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);
String clientId;
uint32_t lastMqttAttempt = 0;

// ==================================================
// Servo helpers
// ==================================================

int toUs(float deg, bool reversed)
{
  if (reversed)
    deg = RANGE_DEG - deg;

  return lround(PULSE_MIN_US + (PULSE_MAX_US - PULSE_MIN_US) * deg / RANGE_DEG);
}

void writeServos()
{
  leftServo.writeMicroseconds(toUs(leftNow, LEFT_REVERSED));
  rightServo.writeMicroseconds(toUs(rightNow, RIGHT_REVERSED));
}

float stepToward(float now, float target, float maxStep)
{
  float diff = target - now;

  if (fabsf(diff) <= maxStep)
    return target;

  return now + (diff > 0 ? maxStep : -maxStep);
}

void publishStatus()
{
  char buf[80];

  snprintf(buf, sizeof(buf), "{\"state\":\"online\",\"left\":%.0f,\"right\":%.0f}", leftNow, rightNow);

  mqtt.publish(TOPIC_STATUS, buf, true);
}

// ขยับทีละนิดทุก 20 ms จนถึงเป้าหมาย แล้วแจ้งเว็บว่าเสร็จ
void updateServos()
{
  if (millis() - lastStep < STEP_MS)
    return;

  lastStep = millis();

  float maxStep = SPEED_DEG_PER_S * STEP_MS / 1000.0f;

  leftNow = stepToward(leftNow, leftTarget, maxStep);
  rightNow = stepToward(rightNow, rightTarget, maxStep);

  writeServos();

  if (reportWhenDone && leftNow == leftTarget && rightNow == rightTarget)
  {
    reportWhenDone = false;
    Serial.printf("Arrived: left %.0f, right %.0f\n", leftNow, rightNow);

    if (mqtt.connected())
      publishStatus();
  }
}

// ==================================================
// Commands from the website
// ==================================================

// อ่านตัวเลขหลัง "key": ใน JSON แบบง่าย ๆ คืนค่า -1 ถ้าไม่มี
float numberAfter(const String &msg, const char *key)
{
  String k = String("\"") + key + "\"";
  int at = msg.indexOf(k);

  if (at < 0)
    return -1;

  int colon = msg.indexOf(':', at + k.length());

  if (colon < 0)
    return -1;

  return msg.substring(colon + 1).toFloat();
}

void onMqttMessage(char *topic, byte *payload, unsigned int length)
{
  String msg;

  msg.reserve(length);

  for (unsigned int i = 0; i < length; i++)
    msg += static_cast<char>(payload[i]);

  Serial.print("Command: ");
  Serial.println(msg);

  // "angle" (หรือ "deg") = ทั้งสองข้าง, "left"/"right" = แยกข้าง (มีก็ใช้แทน)
  float both = numberAfter(msg, "angle");

  if (both < 0)
    both = numberAfter(msg, "deg");

  float left = numberAfter(msg, "left");
  float right = numberAfter(msg, "right");

  if (left < 0)
    left = both;

  if (right < 0)
    right = both;

  if (left < 0 && right < 0)
    return;

  if (left >= 0)
    leftTarget = constrain(left, 0.0f, RANGE_DEG);

  if (right >= 0)
    rightTarget = constrain(right, 0.0f, RANGE_DEG);

  reportWhenDone = true;

  Serial.printf("Moving: left %.0f, right %.0f\n", leftTarget, rightTarget);
}

void connectMQTT()
{
  if (WiFi.status() != WL_CONNECTED || mqtt.connected())
    return;

  if (millis() - lastMqttAttempt < MQTT_RETRY_MS)
    return;

  lastMqttAttempt = millis();

  Serial.println("Connecting to MQTT...");

  if (mqtt.connect(
          clientId.c_str(),
          nullptr,
          nullptr,
          TOPIC_STATUS,
          0,
          true,
          "{\"state\":\"offline\"}"))
  {
    mqtt.subscribe(TOPIC_CMD);
    publishStatus();
    Serial.println("MQTT connected. Waiting for the website.");
  }
  else
  {
    Serial.print("MQTT connection failed. State: ");
    Serial.println(mqtt.state());
  }
}

// ==================================================
// Setup / Loop
// ==================================================

void setup()
{
  Serial.begin(115200);

  delay(1000);

  Serial.println("VascGuard AI - servo board (ESP32)");

  ESP32PWM::allocateTimer(0);
  ESP32PWM::allocateTimer(1);

  leftServo.setPeriodHertz(50);
  rightServo.setPeriodHertz(50);
  leftServo.attach(LEFT_PIN, PULSE_MIN_US, PULSE_MAX_US);
  rightServo.attach(RIGHT_PIN, PULSE_MIN_US, PULSE_MAX_US);
  writeServos();

  Serial.printf("Servos (0-%.0f deg): left GPIO%d starts at %.0f, right GPIO%d starts at %.0f\n", 
                RANGE_DEG, LEFT_PIN, LEFT_START_DEG, RIGHT_PIN, RIGHT_START_DEG);

  WiFi.mode(WIFI_STA);

  String mac = WiFi.macAddress();
  mac.replace(":", "");
  clientId = "vascguard-servo-" + mac;

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(onMqttMessage);

  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.print("Connecting to Wi-Fi \"");
  Serial.print(WIFI_SSID);
  Serial.println("\"...");

  lastMqttAttempt = millis() - MQTT_RETRY_MS;
}

void loop()
{
  static bool previouslyConnected = false;

  bool wifiConnected = WiFi.status() == WL_CONNECTED;

  if (wifiConnected != previouslyConnected)
  {
    previouslyConnected = wifiConnected;

    if (wifiConnected)
    {
      Serial.print("Wi-Fi connected. IP: ");
      Serial.println(WiFi.localIP());
      lastMqttAttempt = millis() - MQTT_RETRY_MS;
    }
    else
    {
      Serial.println("Wi-Fi disconnected.");
      mqtt.disconnect();
    }
  }

  if (wifiConnected)
  {
    connectMQTT();

    if (mqtt.connected())
      mqtt.loop();
  }

  updateServos();

  delay(2);
}
