// ==================================================
// HW test: PWM servos — regular ESP32 (ESP32-WROOM DevKit) + ESP32Servo library
//
// Tests ALL servos at once, or one at a time.
// Serial Monitor: 115200 baud, line ending "Newline". Type:
//
//   help            this list
//   list            every servo: number, pin, last angle, on/off
//   id all          commands below go to ALL servos (default)
//   id N            commands below go to servo N only (1–8, see SERVO_PINS)
//   angle A         move to angle A (0–180°)
//   us P            send a raw pulse of P microseconds (500–2500) — to find the real end stops
//   center          move to 90°
//   sweep           0° ↔ 180° three times, then back to 90°
//   one             move each servo by itself, one after another (find which is which)
//   speed S         move speed in °/s (default 90; 0 = jump straight there)
//   free / lock     stop the signal (servo goes limp) / send the signal again (holds angle)
//
// PWM servos can't report anything back (no position, voltage or temperature):
// you check them by watching that they move to the right angle, smoothly, without buzzing.
//
// Wiring (each servo has 3 wires: power, GND, signal):
//   Servo signal → ESP32 pin from SERVO_PINS below (servo 1 = GPIO13, servo 2 = GPIO14, ...)
//   Servo power  → separate supply at the servo's voltage (e.g. 12 V), big enough for all servos
//   Servo GND    → supply GND AND ESP32 GND (must be shared, or the signal won't work)
//   Never power servos from the ESP32's 3V3/5V pins.
//
// Library: ESP32Servo — Board: "ESP32 Dev Module"
// ==================================================

#include <Arduino.h>
#include <ESP32Servo.h>

// --------------------------------------------------
// Settings — change these to match your wiring / servos
// --------------------------------------------------

// Signal pins, servo 1 first. Avoid GPIO 0, 2, 5, 12, 15 (boot pins) and 34–39 (input only).
const int SERVO_PINS[] = {13, 14, 27, 26, 25, 33, 32, 18};
constexpr int SERVO_COUNT = sizeof(SERVO_PINS) / sizeof(SERVO_PINS[0]);

// Pulse width for 0° and 180°. Most servos: 500–2500 µs. If a servo buzzes or hits its end stop
// at 0° / 180°, use "us P" to find its real limits and narrow these.
constexpr int PULSE_MIN_US = 500;
constexpr int PULSE_MAX_US = 2500;
constexpr int PWM_HZ = 50;

constexpr int STEP_MS = 20;  // one smooth-move step = one PWM period

Servo servos[SERVO_COUNT];
float angleNow[SERVO_COUNT];  // last angle sent (PWM servos can't be read back)
bool attachedNow[SERVO_COUNT];

bool targetAll = true;
int targetIndex = 0;  // 0-based; shown to the user as servo 1..N

float speedDegPerS = 90;

// --------------------------------------------------
// Helpers
// --------------------------------------------------

bool isTarget(int i)
{
  return targetAll || i == targetIndex;
}

int angleToUs(float angle)
{
  return lround(PULSE_MIN_US + (PULSE_MAX_US - PULSE_MIN_US) * angle / 180.0f);
}

void attachServo(int i)
{
  if (attachedNow[i])
    return;

  servos[i].setPeriodHertz(PWM_HZ);
  servos[i].attach(SERVO_PINS[i], PULSE_MIN_US, PULSE_MAX_US);
  servos[i].writeMicroseconds(angleToUs(angleNow[i]));
  attachedNow[i] = true;
}

void printTarget()
{
  if (targetAll)
    Serial.printf("Target: ALL %d servos\n", SERVO_COUNT);
  else
    Serial.printf("Target: servo %d (GPIO%d)\n", targetIndex + 1, SERVO_PINS[targetIndex]);
}

void printHelp()
{
  Serial.println();
  Serial.println("Commands: help, list, id all, id N, angle A, us P, center, sweep, one,");
  Serial.println("          speed S, free, lock");
  printTarget();
  Serial.printf("Speed %.0f deg/s, pulse %d-%d us\n", speedDegPerS, PULSE_MIN_US, PULSE_MAX_US);
}

void listServos()
{
  for (int i = 0; i < SERVO_COUNT; i++)
  {
    Serial.printf("Servo %d | GPIO%-2d | %5.1f deg (%4d us) | %s%s\n",
                  i + 1,
                  SERVO_PINS[i],
                  angleNow[i],
                  angleToUs(angleNow[i]),
                  attachedNow[i] ? "on" : "off (free)",
                  isTarget(i) ? "  <- target" : "");
  }
}

// --------------------------------------------------
// Moving
// --------------------------------------------------

// Moves every target servo to `angle` together, at speedDegPerS (0 = jump).
void moveTo(float angle)
{
  angle = constrain(angle, 0.0f, 180.0f);

  for (int i = 0; i < SERVO_COUNT; i++)
  {
    if (isTarget(i))
      attachServo(i);
  }

  Serial.printf("%s -> %.1f deg (%d us)\n",
                targetAll ? "All servos" : "Servo",
                angle,
                angleToUs(angle));

  float maxStep = speedDegPerS * STEP_MS / 1000.0f;
  bool moving = true;

  while (moving)
  {
    moving = false;

    for (int i = 0; i < SERVO_COUNT; i++)
    {
      if (!isTarget(i))
        continue;

      float diff = angle - angleNow[i];

      if (speedDegPerS <= 0 || fabsf(diff) <= maxStep)
      {
        angleNow[i] = angle;
      }
      else
      {
        angleNow[i] += diff > 0 ? maxStep : -maxStep;
        moving = true;
      }

      servos[i].writeMicroseconds(angleToUs(angleNow[i]));
    }

    delay(STEP_MS);
  }

  // Give the servos time to finish the last bit of travel.
  delay(speedDegPerS <= 0 ? 600 : 150);
}

void sendPulse(int us)
{
  us = constrain(us, 500, 2500);

  for (int i = 0; i < SERVO_COUNT; i++)
  {
    if (!isTarget(i))
      continue;

    attachServo(i);
    servos[i].writeMicroseconds(us);
    // Keep angleNow in step (clamped to the configured range).
    angleNow[i] = constrain((us - PULSE_MIN_US) * 180.0f / (PULSE_MAX_US - PULSE_MIN_US), 0.0f, 180.0f);
  }

  Serial.printf("Pulse %d us sent. Watch the servo: if it buzzes or pushes on its end stop, "
                "this is past its real limit.\n", us);
}

void sweep()
{
  for (int i = 0; i < 3; i++)
  {
    moveTo(0);
    moveTo(180);
  }

  moveTo(90);
  Serial.println("Sweep done.");
}

// Moves each servo by itself so you can see which number is which.
void oneByOne()
{
  bool wasAll = targetAll;
  int wasIndex = targetIndex;

  targetAll = false;

  for (int i = 0; i < SERVO_COUNT; i++)
  {
    targetIndex = i;
    Serial.printf("--- Servo %d (GPIO%d) moving now ---\n", i + 1, SERVO_PINS[i]);
    moveTo(45);
    moveTo(135);
    moveTo(90);
  }

  targetAll = wasAll;
  targetIndex = wasIndex;
  Serial.println("Done.");
}

void setFree(bool free)
{
  for (int i = 0; i < SERVO_COUNT; i++)
  {
    if (!isTarget(i))
      continue;

    if (free && attachedNow[i])
    {
      servos[i].detach();
      attachedNow[i] = false;
    }
    else if (!free)
    {
      attachServo(i);
    }
  }

  Serial.println(free ? "Signal OFF — servos go limp (you can turn them by hand)."
                      : "Signal ON — holding the last angle.");
}

// --------------------------------------------------
// Command line
// --------------------------------------------------

void handleCommand(String line)
{
  line.trim();

  if (line.length() == 0)
    return;

  int space = line.indexOf(' ');
  String cmd = space < 0 ? line : line.substring(0, space);
  String arg = space < 0 ? "" : line.substring(space + 1);
  bool hasArg = arg.length() > 0;

  cmd.toLowerCase();
  arg.toLowerCase();

  Serial.print("> ");
  Serial.println(line);

  if (cmd == "help")
    printHelp();
  else if (cmd == "list")
    listServos();
  else if (cmd == "id" && arg == "all")
  {
    targetAll = true;
    printTarget();
  }
  else if (cmd == "id" && hasArg)
  {
    int n = arg.toInt();

    if (n < 1 || n > SERVO_COUNT)
    {
      Serial.printf("Servo number must be 1-%d.\n", SERVO_COUNT);
      return;
    }

    targetAll = false;
    targetIndex = n - 1;
    printTarget();
  }
  else if (cmd == "angle" && hasArg)
    moveTo(arg.toFloat());
  else if (cmd == "us" && hasArg)
    sendPulse(arg.toInt());
  else if (cmd == "center")
    moveTo(90);
  else if (cmd == "sweep")
    sweep();
  else if (cmd == "one")
    oneByOne();
  else if (cmd == "speed" && hasArg)
  {
    speedDegPerS = constrain(arg.toFloat(), 0.0f, 1000.0f);
    Serial.printf("Speed %.0f deg/s%s.\n", speedDegPerS, speedDegPerS <= 0 ? " (jump)" : "");
  }
  else if (cmd == "free")
    setFree(true);
  else if (cmd == "lock")
    setFree(false);
  else
    Serial.println("Unknown command. Type 'help'.");
}

// --------------------------------------------------
// Setup / Loop
// --------------------------------------------------

void setup()
{
  Serial.begin(115200);

  delay(1500);

  Serial.println();
  Serial.println("=== HW test: PWM servos (ESP32 + ESP32Servo) ===");

  // ESP32Servo uses the ESP32's hardware PWM timers.
  ESP32PWM::allocateTimer(0);
  ESP32PWM::allocateTimer(1);
  ESP32PWM::allocateTimer(2);
  ESP32PWM::allocateTimer(3);

  // Start every servo at the middle (90°). They may jump there once at power-up.
  for (int i = 0; i < SERVO_COUNT; i++)
  {
    angleNow[i] = 90;
    attachedNow[i] = false;
    attachServo(i);
  }

  Serial.printf("%d servos started at 90 deg.\n", SERVO_COUNT);
  listServos();
  printHelp();
}

void loop()
{
  if (Serial.available() > 0)
  {
    handleCommand(Serial.readStringUntil('\n'));
  }
}
