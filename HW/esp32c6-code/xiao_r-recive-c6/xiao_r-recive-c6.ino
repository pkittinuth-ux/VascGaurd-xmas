// ==================================================
// VascGuard AI — XIAO ESP32-C6 ฝั่งขวา (RIGHT)
// DFRobot MAX30102 (SEN0344, I2C 0x57) + Force Sensor (D0)
//
// หุ่นมีบอร์ด 2 ตัว ตัวละครึ่งซีก: xiao_l-recive-c6 (ซ้าย) และ xiao_r-recive-c6 (ขวา)
// โค้ดสองไฟล์เหมือนกันทุกบรรทัด ต่างกันแค่ SIDE / DEVICE_ID ด้านล่าง
//
// 1. เชื่อมต่อ Wi-Fi (ชื่อ/รหัสผ่านอยู่ใน secrets.h)
// 2. เชื่อมต่อ MQTT แล้วแจ้งสถานะ "online"
// 3. รอจนกด Start บนเว็บ แล้วจึงเริ่มส่งข้อมูลตามจำนวนวินาทีที่เว็บกำหนด
//    เว็บจะรอจนเห็นทั้งบอร์ดซ้ายและขวา online แล้วสั่ง Start ทั้งสองตัวพร้อมกัน
//
// MQTT topics (base = tensai/max30102/<DEVICE_ID>):
//   <base>/status     retained {"state":"online"|"recording"|"offline"}  ("offline" = last will)
//   <base>/cmd        {"cmd":"start","seconds":30} หรือ {"cmd":"stop"}   (ส่งมาจากเว็บ)
//   <base>/telemetry  {"side":"right","spo2":..,"heart_rate":..,"board_temp_c":..,
//                      "force_raw":..,"force_kgf":..,"force_status":"..","uptime_ms":..}
//
// Libraries: DFRobot_BloodOxygen_S, DFRobot_RTU, PubSubClient — Board: XIAO_ESP32C6
// ==================================================

// ==================================================
// ฝั่งของบอร์ดนี้ (เปลี่ยนแค่สองบรรทัดนี้ระหว่างซ้าย/ขวา)
// ==================================================

#define SIDE "right"
#define DEVICE_ID "xiao-c6-right"

#include <Arduino.h>
#include <Wire.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <math.h>
#include "DFRobot_BloodOxygen_S.h"

#include "secrets.h"  // WIFI_SSID, WIFI_PASSWORD — คัดลอก secrets.example.h เป็น secrets.h

// ==================================================
// MQTT
// ==================================================

const char *MQTT_HOST = "broker.hivemq.com";
constexpr uint16_t MQTT_PORT = 1883;

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

String clientId;
String topicBase;
String topicStatus;
String topicCmd;
String topicTelemetry;

// ==================================================
// MAX30102
// ==================================================

constexpr uint8_t I2C_ADDRESS = 0x57;

DFRobot_BloodOxygen_S_I2C MAX30102(&Wire, I2C_ADDRESS);

bool maxReady = false;

// ==================================================
// Force Sensor แบบ Analog
// ==================================================

// XIAO ESP32-C6: D0 = GPIO0 รองรับ ADC
constexpr uint8_t FORCE_PIN = D0;

// จำนวนครั้งที่อ่านแล้วนำมาเฉลี่ย
constexpr int FORCE_SAMPLES = 32;

// --------------------------------------------------
// ค่า Calibration
//
// -1 หมายถึงยังไม่ได้ Calibration
// อ่านค่า force_raw จาก Serial Monitor แล้วนำมาใส่
// --------------------------------------------------

constexpr int FORCE_RAW_0KG = -1;
constexpr int FORCE_RAW_10KG = -1;

// ==================================================
// Timing
// ==================================================

// ตอนรอ: อ่านแล้ว log ลง Serial ทุก 4 วินาที (ไม่ส่ง MQTT)
constexpr uint32_t IDLE_READ_INTERVAL_MS = 4000;
// ตอนบันทึก: ส่งทุก 1 วินาที ให้หน้าเว็บอัปเดตเร็ว (เซนเซอร์ DFRobot คำนวณค่าใหม่ทุก ~4 วินาที)
constexpr uint32_t RECORD_READ_INTERVAL_MS = 1000;
constexpr uint32_t MQTT_RETRY_MS = 5000;
constexpr uint32_t SENSOR_RETRY_MS = 5000;
// ถ้ายังต่อ Wi-Fi ไม่ได้ ให้สแกนแล้วแสดงรายชื่อ Wi-Fi ที่เห็น ทุก 30 วินาที
constexpr uint32_t WIFI_SCAN_MS = 30000;

// ส่งต่ออีกเล็กน้อยหลังเว็บนับถอยหลังจบ
constexpr uint32_t EXTRA_RECORD_MS = 3000;
constexpr int MAX_RECORD_SECONDS = 120;

uint32_t lastRead = 0;
uint32_t lastMqttAttempt = 0;
uint32_t lastSensorAttempt = 0;
uint32_t lastWifiScan = 0;

// ==================================================
// สถานะการบันทึก (สั่งจากเว็บ)
// ==================================================

bool recording = false;
uint32_t recordUntil = 0;

// ==================================================
// เริ่มต้น MAX30102 โดยไม่วนรอค้างใน setup()
// ==================================================

void initSensorIfNeeded()
{
  if (maxReady)
    return;

  if (millis() - lastSensorAttempt < SENSOR_RETRY_MS)
    return;

  lastSensorAttempt = millis();

  Serial.println("Initializing MAX30102...");

  if (MAX30102.begin())
  {
    MAX30102.sensorStartCollect();

    maxReady = true;

    Serial.println("MAX30102 ready.");
  }
  else
  {
    Serial.println(
        "MAX30102 not found. Retrying in 5 seconds.");
  }
}

// ==================================================
// Wi-Fi: ถ้ายังต่อไม่ได้ ให้แสดงรายชื่อ Wi-Fi ที่บอร์ดมองเห็น
// iPhone ใช้ ' แบบโค้ง (Keane’s) ถ้าเจอชื่อที่ตรงกันจะใช้ชื่อนั้นแทน
// ==================================================

String normalizeSsid(String s)
{
  s.replace("\xE2\x80\x99", "'");  // ’
  s.replace("\xE2\x80\x98", "'");  // ‘
  return s;
}

void scanWifiIfStuck()
{
  if (WiFi.status() == WL_CONNECTED)
    return;

  if (millis() - lastWifiScan < WIFI_SCAN_MS)
    return;

  lastWifiScan = millis();

  Serial.println("Wi-Fi not connected yet. Scanning...");

  int n = WiFi.scanNetworks();
  String match;

  for (int i = 0; i < n; i++)
  {
    Serial.printf(
        "  \"%s\"  %d dBm  ch %d\n",
        WiFi.SSID(i).c_str(),
        WiFi.RSSI(i),
        WiFi.channel(i));

    if (match.length() == 0 &&
        normalizeSsid(WiFi.SSID(i)) == normalizeSsid(WIFI_SSID))
    {
      match = WiFi.SSID(i);
    }
  }

  WiFi.scanDelete();

  if (match.length() > 0)
  {
    Serial.printf("Found \"%s\". Connecting...\n", match.c_str());
    WiFi.begin(match.c_str(), WIFI_PASSWORD);
  }
  else
  {
    Serial.println(
        "Hotspot not found. iPhone: keep Settings > Personal Hotspot open, "
        "turn on Maximize Compatibility.");
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }
}

// ==================================================
// MQTT: สถานะ + คำสั่งจากเว็บ
// ==================================================

void publishStatus(const char *state)
{
  char buf[40];

  snprintf(buf, sizeof(buf), "{\"state\":\"%s\"}", state);

  // retain เพื่อให้เว็บที่เปิดทีหลังเห็นสถานะทันที
  mqtt.publish(topicStatus.c_str(), buf, true);
}

void startRecording(int seconds)
{
  seconds = constrain(seconds, 5, MAX_RECORD_SECONDS);

  recording = true;

  recordUntil =
      millis() +
      static_cast<uint32_t>(seconds) * 1000UL +
      EXTRA_RECORD_MS;

  // อ่านและส่งค่าแรกทันที
  lastRead = millis() - RECORD_READ_INTERVAL_MS;

  publishStatus("recording");

  Serial.printf("Start recording: %d s\n", seconds);
}

void stopRecording()
{
  if (!recording)
    return;

  recording = false;

  publishStatus("online");

  Serial.println("Stop recording. Waiting for Start on the website.");
}

// คำสั่งจากเว็บ: {"cmd":"start","seconds":30} / {"cmd":"stop"}
void onMqttMessage(char *topic, byte *payload, unsigned int length)
{
  String msg;

  msg.reserve(length);

  for (unsigned int i = 0; i < length; i++)
  {
    msg += static_cast<char>(payload[i]);
  }

  Serial.print("Command: ");
  Serial.println(msg);

  if (msg.indexOf("\"start\"") >= 0)
  {
    int seconds = 30;
    int at = msg.indexOf("\"seconds\"");

    if (at >= 0)
    {
      int colon = msg.indexOf(':', at);

      if (colon >= 0)
        seconds = msg.substring(colon + 1).toInt();
    }

    startRecording(seconds);
  }
  else if (msg.indexOf("\"stop\"") >= 0)
  {
    stopRecording();
  }
}

// ==================================================
// เชื่อมต่อ MQTT
// ==================================================

void connectMQTT()
{
  if (WiFi.status() != WL_CONNECTED || mqtt.connected())
    return;

  uint32_t now = millis();

  if (now - lastMqttAttempt < MQTT_RETRY_MS)
    return;

  lastMqttAttempt = now;

  Serial.println("Connecting to MQTT...");

  // Last will: ถ้าบอร์ดหลุดไป broker จะแจ้งเว็บว่า offline
  if (mqtt.connect(
          clientId.c_str(),
          nullptr,
          nullptr,
          topicStatus.c_str(),
          0,
          true,
          "{\"state\":\"offline\"}"))
  {
    mqtt.subscribe(topicCmd.c_str());

    recording = false;

    publishStatus("online");

    Serial.println("MQTT connected. Waiting for Start on the website.");

    Serial.print("Publish topic: ");
    Serial.println(topicTelemetry);
  }
  else
  {
    Serial.print("MQTT connection failed. State: ");
    Serial.println(mqtt.state());
  }
}

// ==================================================
// อ่านค่า ADC ของ Force Sensor
// ==================================================

int readForceRaw()
{
  uint32_t sum = 0;

  for (int i = 0; i < FORCE_SAMPLES; i++)
  {
    sum += analogRead(FORCE_PIN);
  }

  return static_cast<int>(sum / FORCE_SAMPLES);
}

// ==================================================
// อ่านค่า แล้วส่ง MQTT (เฉพาะตอนบันทึก)
// ==================================================

void readAndPublish()
{
  // ----------------------------------------------
  // อ่าน Force Sensor
  // ----------------------------------------------

  int forceRaw = readForceRaw();

  // ถ้ายังไม่ Calibration ให้ส่งเป็น null
  char forceText[24] = "null";

  const char *forceStatus = "uncalibrated";

  bool validCalibration =
      FORCE_RAW_0KG >= 0 &&
      FORCE_RAW_0KG <= 4095 &&
      FORCE_RAW_10KG >= 0 &&
      FORCE_RAW_10KG <= 4095 &&
      abs(FORCE_RAW_10KG - FORCE_RAW_0KG) >= 20;

  if (validCalibration)
  {
    float ratio =
        static_cast<float>(forceRaw - FORCE_RAW_0KG) /
        static_cast<float>(FORCE_RAW_10KG - FORCE_RAW_0KG);

    // ประมาณค่าในช่วง 0–10 kgf
    float forceKg = constrain(
        ratio * 10.0f,
        0.0f,
        10.0f);

    if (ratio < 0.0f || ratio > 1.0f)
    {
      forceStatus = "out_of_range";
    }
    else
    {
      forceStatus = "ok";
    }

    snprintf(
        forceText,
        sizeof(forceText),
        "%.2f",
        static_cast<double>(forceKg));
  }

  // ----------------------------------------------
  // อ่าน MAX30102
  // ----------------------------------------------

  // ไม่มีชีพจร / ไม่มีนิ้ว = 0 bpm (เดิมเซนเซอร์ให้ -1) เพื่อให้เช็กเซนเซอร์บนเว็บได้
  int spo2 = 0;
  int heartRate = 0;
  float temperature = NAN;

  if (maxReady)
  {
    // ตรวจสอบว่าอุปกรณ์ยังตอบสนองบน I2C
    Wire.beginTransmission(I2C_ADDRESS);

    if (Wire.endTransmission() == 0)
    {
      MAX30102.getHeartbeatSPO2();

      spo2 = MAX30102._sHeartbeatSPO2.SPO2;

      heartRate =
          MAX30102._sHeartbeatSPO2.Heartbeat;

      // -1 จากเซนเซอร์ = ยังไม่เจอชีพจร -> ส่ง 0
      if (heartRate < 0)
        heartRate = 0;

      if (spo2 < 0)
        spo2 = 0;

      // อุณหภูมิจริงจากเซนเซอร์ของฝั่งนี้ (ส่งทุกครั้ง แม้ยังไม่มีชีพจร)
      temperature = MAX30102.getTemperature_C();
    }
    else
    {
      maxReady = false;

      Serial.println(
          "MAX30102 disconnected. Will retry.");
    }
  }

  // ----------------------------------------------
  // เตรียมข้อมูลอุณหภูมิ
  // ----------------------------------------------

  char temperatureText[24] = "null";

  if (isfinite(temperature))
  {
    snprintf(
        temperatureText,
        sizeof(temperatureText),
        "%.2f",
        static_cast<double>(temperature));
  }

  // ----------------------------------------------
  // สร้าง JSON
  // ----------------------------------------------

  char payload[256];

  int length = snprintf(
      payload,
      sizeof(payload),

      "{\"side\":\"" SIDE "\","
      "\"spo2\":%d,"
      "\"heart_rate\":%d,"
      "\"board_temp_c\":%s,"
      "\"force_raw\":%d,"
      "\"force_kgf\":%s,"
      "\"force_status\":\"%s\","
      "\"uptime_ms\":%lu}",

      spo2,
      heartRate,
      temperatureText,
      forceRaw,
      forceText,
      forceStatus,
      static_cast<unsigned long>(millis()));

  if (
      length < 0 ||
      static_cast<size_t>(length) >= sizeof(payload))
  {
    Serial.println(
        "Payload too long; not sending.");

    return;
  }

  // แสดงข้อมูลใน Serial Monitor
  Serial.println(payload);

  // ยังไม่ได้กด Start บนเว็บ: log อย่างเดียว ไม่ส่ง
  if (!recording)
    return;

  if (!mqtt.connected())
  {
    Serial.println(
        "MQTT offline. Sample not sent.");

    return;
  }

  // ไม่ retain เพื่อไม่ให้ผู้รับใหม่ได้ข้อมูลเก่าค้าง
  bool sent = mqtt.publish(
      topicTelemetry.c_str(),
      payload,
      false);

  Serial.println(
      sent
          ? "MQTT publish OK."
          : "MQTT publish failed.");
}

// ==================================================
// Setup
// ==================================================

void setup()
{
  Serial.begin(115200);

  delay(1000);

  Serial.println("VascGuard AI - XIAO ESP32-C6 (" SIDE ")");

  // XIAO ESP32-C6: SDA = D4, SCL = D5
  Wire.begin(D4, D5);

  // จำกัดเวลารอของ I2C
  Wire.setTimeOut(50);

  // ตั้งค่า Force Sensor
  pinMode(FORCE_PIN, INPUT);

  analogReadResolution(12);

  analogSetPinAttenuation(
      FORCE_PIN,
      ADC_11db);

  // เริ่มต้น MAX30102 และลองใหม่ภายหลังหากไม่พบ
  lastSensorAttempt = millis() - SENSOR_RETRY_MS;

  initSensorIfNeeded();

  // ตั้งค่า Wi-Fi
  WiFi.mode(WIFI_STA);

  // Topic ใช้ชื่อฝั่ง (เว็บรู้ว่าซ้าย/ขวาจากชื่อนี้)
  // Client ID ต่อท้ายด้วย MAC เพื่อไม่ให้ซ้ำกันบน broker
  String mac = WiFi.macAddress();

  mac.replace(":", "");

  clientId = String(DEVICE_ID) + "-" + mac;

  topicBase = String("tensai/max30102/") + DEVICE_ID;
  topicStatus = topicBase + "/status";
  topicCmd = topicBase + "/cmd";
  topicTelemetry = topicBase + "/telemetry";

  // ตั้งค่า MQTT
  mqtt.setServer(MQTT_HOST, MQTT_PORT);

  mqtt.setCallback(onMqttMessage);

  mqtt.setBufferSize(384);

  mqtt.setSocketTimeout(3);

  // เริ่มเชื่อมต่อ Wi-Fi
  WiFi.setAutoReconnect(true);

  WiFi.begin(
      WIFI_SSID,
      WIFI_PASSWORD);

  Serial.print("Connecting to Wi-Fi \"");
  Serial.print(WIFI_SSID);
  Serial.println("\"...");

  Serial.print("MQTT topic: ");
  Serial.println(topicTelemetry);

  Serial.println(
      "Force sensor input: D0 / GPIO0");

  lastRead = millis();

  lastMqttAttempt =
      millis() - MQTT_RETRY_MS;

  // สแกนครั้งแรกหลังจากรอ 15 วินาที
  lastWifiScan = millis() - WIFI_SCAN_MS + 15000;
}

// ==================================================
// Loop
// ==================================================

void loop()
{
  // หาก MAX30102 ยังไม่พร้อม ให้ลองเชื่อมต่อใหม่
  initSensorIfNeeded();

  // ตรวจสอบสถานะ Wi-Fi
  static bool previouslyConnected = false;

  bool wifiConnected =
      WiFi.status() == WL_CONNECTED;

  if (wifiConnected != previouslyConnected)
  {
    previouslyConnected = wifiConnected;

    if (wifiConnected)
    {
      Serial.print(
          "Wi-Fi connected. IP: ");

      Serial.println(
          WiFi.localIP());

      // ให้ลองเชื่อม MQTT ทันที
      lastMqttAttempt =
          millis() - MQTT_RETRY_MS;
    }
    else
    {
      Serial.println(
          "Wi-Fi disconnected.");

      mqtt.disconnect();

      recording = false;
    }
  }

  // เชื่อมต่อและดูแล MQTT
  if (wifiConnected)
  {
    connectMQTT();

    if (mqtt.connected())
    {
      mqtt.loop();
    }
  }
  else
  {
    scanWifiIfStuck();
  }

  // ครบเวลาที่เว็บสั่ง: หยุดบันทึก
  if (recording &&
      static_cast<int32_t>(millis() - recordUntil) >= 0)
  {
    stopRecording();
  }

  // ตอนบันทึกอ่านทุก 1 วินาที ตอนรออ่านทุก 4 วินาที
  uint32_t interval =
      recording
          ? RECORD_READ_INTERVAL_MS
          : IDLE_READ_INTERVAL_MS;

  if (millis() - lastRead >= interval)
  {
    lastRead = millis();

    readAndPublish();
  }

  delay(2);
}
