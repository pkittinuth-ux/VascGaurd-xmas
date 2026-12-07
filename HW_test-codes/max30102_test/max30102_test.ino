// ==================================================
// HW test: DFRobot MAX30102 heart-rate / SpO2 module (SEN0344) — XIAO ESP32-C6
//
// What it checks, in order (Serial Monitor at 115200 baud):
//   1. I2C scan on D4/D5 — lists every device address it finds (the module is 0x57).
//   2. What is at 0x57: a DFRobot module, or a bare MAX30102 chip (part ID 0x15).
//      A bare chip needs the SparkFun MAX3010x library instead of this sketch.
//   3. Starts the DFRobot module and prints heart rate, SpO2 and temperature every 4 s.
//      Put a fingertip on the sensor and keep still: the module needs ~8-10 s for the
//      first values. -1 means "no reading yet / no finger".
//
// Type "scan" + Enter to run the I2C scan again, "restart" to restart the sensor.
//
// Wiring: SDA → D4, SCL → D5, VCC → 3V3, GND → GND
// Libraries: DFRobot_BloodOxygen_S, DFRobot_RTU — Board: XIAO_ESP32C6
// ==================================================

#include <Arduino.h>
#include <Wire.h>
#include "DFRobot_BloodOxygen_S.h"

constexpr uint8_t I2C_ADDRESS = 0x57;
constexpr uint8_t MAX30102_PART_ID_REG = 0xFF;
constexpr uint8_t MAX30102_PART_ID = 0x15;

constexpr uint32_t READ_INTERVAL_MS = 4000;
constexpr uint32_t RETRY_MS = 3000;

DFRobot_BloodOxygen_S_I2C sensor(&Wire, I2C_ADDRESS);

bool sensorReady = false;
uint32_t lastRead = 0;
uint32_t lastTry = 0;

int readings = 0;
int goodReadings = 0;

// --------------------------------------------------
// I2C
// --------------------------------------------------

int scanI2C()
{
  Serial.println("I2C scan (SDA D4, SCL D5):");

  int found = 0;

  for (uint8_t addr = 1; addr < 127; addr++)
  {
    Wire.beginTransmission(addr);

    if (Wire.endTransmission() == 0)
    {
      Serial.printf("  0x%02X%s\n", addr, addr == I2C_ADDRESS ? "  <- MAX30102 address" : "");
      found++;
    }
  }

  if (found == 0)
  {
    Serial.println("  Nothing found. Check SDA→D4, SCL→D5, 3V3 and GND.");
  }

  return found;
}

// Returns the register value, or -1 if it couldn't be read.
int readRegister(uint8_t reg)
{
  Wire.beginTransmission(I2C_ADDRESS);
  Wire.write(reg);

  if (Wire.endTransmission(false) != 0)
    return -1;

  if (Wire.requestFrom(I2C_ADDRESS, static_cast<uint8_t>(1)) != 1)
    return -1;

  return Wire.read();
}

void identify()
{
  int partId = readRegister(MAX30102_PART_ID_REG);

  if (partId == MAX30102_PART_ID)
  {
    Serial.println("0x57 looks like a BARE MAX30102 chip (part ID 0x15).");
    Serial.println("  This sketch is for the DFRobot SEN0344 module; a bare chip needs the");
    Serial.println("  SparkFun MAX3010x library. Trying the DFRobot library anyway...");
  }
  else
  {
    Serial.printf("0x57 is not a bare MAX30102 (reg 0xFF = %d) - expected for the DFRobot module.\n",
                  partId);
  }
}

// --------------------------------------------------
// DFRobot module
// --------------------------------------------------

void startSensor()
{
  lastTry = millis();

  Serial.println("Starting DFRobot MAX30102 module...");

  if (!sensor.begin())
  {
    Serial.println("  Not found. Retrying in 3 s.");
    return;
  }

  sensor.sensorStartCollect();
  sensorReady = true;
  lastRead = millis();

  Serial.println("  Ready. Put a fingertip on the sensor and keep still.");
  Serial.println("  First values take about 8-10 s. -1 = no reading yet / no finger.");
}

void readSensor()
{
  // Make sure it is still on the bus.
  Wire.beginTransmission(I2C_ADDRESS);

  if (Wire.endTransmission() != 0)
  {
    sensorReady = false;
    Serial.println("Module stopped answering on I2C (loose wire?). Retrying...");
    return;
  }

  sensor.getHeartbeatSPO2();

  int heartRate = sensor._sHeartbeatSPO2.Heartbeat;
  int spo2 = sensor._sHeartbeatSPO2.SPO2;
  float temp = sensor.getTemperature_C();

  readings++;

  bool good = heartRate > 0 && spo2 > 0;

  if (good)
    goodReadings++;

  Serial.printf("[%3d] HR %4d bpm | SpO2 %4d %% | temp %5.2f C | %s\n",
                readings,
                heartRate,
                spo2,
                temp,
                good ? "OK" : "waiting for finger / signal");

  if (good && (heartRate < 40 || heartRate > 180))
    Serial.println("      HR looks unusual - press the finger gently and keep it still.");

  if (readings % 10 == 0)
    Serial.printf("      %d/%d readings had a pulse.\n", goodReadings, readings);
}

// --------------------------------------------------
// Setup / Loop
// --------------------------------------------------

void setup()
{
  Serial.begin(115200);

  delay(1500);

  Serial.println();
  Serial.println("=== HW test: DFRobot MAX30102 (SEN0344) ===");

  Wire.begin(D4, D5);
  Wire.setTimeOut(50);

  if (scanI2C() > 0)
    identify();

  startSensor();
}

void loop()
{
  if (Serial.available() > 0)
  {
    String cmd = Serial.readStringUntil('\n');
    cmd.trim();

    if (cmd == "scan")
    {
      scanI2C();
      identify();
    }
    else if (cmd == "restart")
    {
      sensorReady = false;
      startSensor();
    }
  }

  if (!sensorReady)
  {
    if (millis() - lastTry >= RETRY_MS)
      startSensor();

    return;
  }

  if (millis() - lastRead >= READ_INTERVAL_MS)
  {
    lastRead = millis();
    readSensor();
  }
}
