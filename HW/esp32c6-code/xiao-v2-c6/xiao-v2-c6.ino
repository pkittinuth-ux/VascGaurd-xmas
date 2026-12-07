// ==================================================
// VascGuard AI - XIAO ESP32-C6 sensor board (v2)
// DFRobot MAX30102 (SEN0344, I2C 0x57) + force sensor (D0)
//
// The same sketch goes on BOTH boards. Each board publishes to its own topic
// named after its MAC address, every 4 seconds:
//   tensai/vascguard/20261207-v2/<MAC>/telemetry
//   {"spo2":..,"heart_rate":..,"board_temp_c":..,"force_raw":..,
//    "force_kgf":..,"force_status":"..","uptime_ms":..}
// The website gives the lower MAC the left side (see PINNED_SIDES in
// src/lib/telemetry.ts to pin a board to a side).
//
// Wi-Fi name and password are in secrets.h (copy secrets.example.h).
// Libraries: DFRobot_BloodOxygen_S, DFRobot_RTU, PubSubClient - Board: XIAO_ESP32C6
// ==================================================

#include <Arduino.h>
#include <Wire.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <math.h>
#include "DFRobot_BloodOxygen_S.h"

#include "secrets.h"  // WIFI_SSID, WIFI_PASSWORD

// ==================================================
// MQTT
// ==================================================

const char *MQTT_HOST = "broker.hivemq.com";
constexpr uint16_t MQTT_PORT = 1883;

WiFiClient wifiClient;
PubSubClient mqtt(wifiClient);

String clientId;
String mqttTopic;

// ==================================================
// MAX30102
// ==================================================

constexpr uint8_t I2C_ADDRESS = 0x57;
DFRobot_BloodOxygen_S_I2C MAX30102(&Wire, I2C_ADDRESS);
bool maxReady = false;

// ==================================================
// Force Sensor
// ==================================================

constexpr uint8_t FORCE_PIN = D0;
constexpr int FORCE_SAMPLES = 32;

// Replace -1 with measured ADC calibration values.
constexpr int FORCE_RAW_0KG = -1;
constexpr int FORCE_RAW_10KG = -1;

// ==================================================
// Timing
// ==================================================

constexpr uint32_t READ_INTERVAL_MS = 4000;
constexpr uint32_t MQTT_RETRY_MS = 5000;
constexpr uint32_t SENSOR_RETRY_MS = 5000;

uint32_t lastRead = 0;
uint32_t lastMqttAttempt = 0;
uint32_t lastSensorAttempt = 0;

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
    Serial.println("MAX30102 not found. Retrying in 5 seconds.");
  }
}

void connectMQTT()
{
  if (WiFi.status() != WL_CONNECTED || mqtt.connected())
    return;

  uint32_t now = millis();

  if (now - lastMqttAttempt < MQTT_RETRY_MS)
    return;

  lastMqttAttempt = now;
  Serial.println("Connecting to MQTT...");

  if (mqtt.connect(clientId.c_str()))
  {
    Serial.println("MQTT connected.");
    Serial.print("Publish topic: ");
    Serial.println(mqttTopic);
  }
  else
  {
    Serial.print("MQTT connection failed. State: ");
    Serial.println(mqtt.state());
  }
}

int readForceRaw()
{
  uint32_t sum = 0;

  for (int i = 0; i < FORCE_SAMPLES; i++)
    sum += analogRead(FORCE_PIN);

  return static_cast<int>(sum / FORCE_SAMPLES);
}

void readAndPublish()
{
  int forceRaw = readForceRaw();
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

    float forceKg = constrain(ratio * 10.0f, 0.0f, 10.0f);

    if (ratio < 0.0f || ratio > 1.0f)
      forceStatus = "out_of_range";
    else
      forceStatus = "ok";

    snprintf(forceText, sizeof(forceText), "%.2f",
             static_cast<double>(forceKg));
  }

  int spo2 = -1;
  int heartRate = -1;
  float temperature = NAN;

  if (maxReady)
  {
    Wire.beginTransmission(I2C_ADDRESS);

    if (Wire.endTransmission() == 0)
    {
      MAX30102.getHeartbeatSPO2();
      spo2 = MAX30102._sHeartbeatSPO2.SPO2;
      heartRate = MAX30102._sHeartbeatSPO2.Heartbeat;
      temperature = MAX30102.getTemperature_C();
    }
    else
    {
      maxReady = false;
      Serial.println("MAX30102 disconnected. Will retry.");
    }
  }

  char temperatureText[24] = "null";

  if (isfinite(temperature))
  {
    snprintf(temperatureText, sizeof(temperatureText), "%.2f",
             static_cast<double>(temperature));
  }

  char payload[256];

  int length = snprintf(
      payload, sizeof(payload),
      "{\"spo2\":%d,"
      "\"heart_rate\":%d,"
      "\"board_temp_c\":%s,"
      "\"force_raw\":%d,"
      "\"force_kgf\":%s,"
      "\"force_status\":\"%s\","
      "\"uptime_ms\":%lu}",
      spo2, heartRate, temperatureText,
      forceRaw, forceText, forceStatus,
      static_cast<unsigned long>(millis()));

  if (length < 0 || static_cast<size_t>(length) >= sizeof(payload))
  {
    Serial.println("Payload too long; not sending.");
    return;
  }

  Serial.println(payload);

  if (!mqtt.connected())
  {
    Serial.println("MQTT offline. Sample not sent.");
    return;
  }

  bool sent = mqtt.publish(mqttTopic.c_str(), payload, false);

  Serial.println(sent ? "MQTT publish OK." : "MQTT publish failed.");
}

void setup()
{
  Serial.begin(115200);
  delay(1000);

  Wire.begin(D4, D5);
  Wire.setTimeOut(50);

  pinMode(FORCE_PIN, INPUT);
  analogReadResolution(12);
  analogSetPinAttenuation(FORCE_PIN, ADC_11db);

  lastSensorAttempt = millis() - SENSOR_RETRY_MS;
  initSensorIfNeeded();

  WiFi.mode(WIFI_STA);

  String deviceId = WiFi.macAddress();
  deviceId.replace(":", "");

  // Changed MQTT Client ID and namespace.
  // Each physical board keeps a separate topic through its MAC address.
  clientId = "vascguard-v2-" + deviceId;

  mqttTopic =
      "tensai/vascguard/20261207-v2/" +
      deviceId +
      "/telemetry";

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setBufferSize(384);
  mqtt.setSocketTimeout(3);

  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.println("Connecting to Wi-Fi...");
  Serial.print("MQTT topic: ");
  Serial.println(mqttTopic);
  Serial.println("Force sensor input: D0 / GPIO0");

  lastRead = millis();
  lastMqttAttempt = millis() - MQTT_RETRY_MS;
}

void loop()
{
  initSensorIfNeeded();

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

  if (millis() - lastRead >= READ_INTERVAL_MS)
  {
    lastRead = millis();
    readAndPublish();
  }

  delay(2);
}
