# VascGuard AI — servo board (regular ESP32)

Open **`esp32-servo-code.ino`** in Arduino IDE. Board: **ESP32 Dev Module**.
Libraries: **ESP32Servo**, **PubSubClient**.

Moves the robot's two arms. The board joins Wi-Fi (from `secrets.h`, git-ignored), connects to the
public HiveMQ broker and waits. The website moves the arms to match the screen. The left arm mirrors the right (left = 180° − right),
and the website sends the angles again on every page change and every button press:

| Screen | Right | Left |
| --- | --- | --- |
| Idle, start and every other screen | 0° | 180° |
| Instructions and measuring, until recording is done | 90° | 90° |
| Result: dance, back and forth every 1.6 s | 120° ↔ 0° | 60° ↔ 180° |

The arms move smoothly (90°/s). The servos are treated as 360° servos (0–360°).

## Wiring

| Servo | ESP32 signal pin |
| --- | --- |
| Left arm | GPIO16 |
| Right arm | GPIO17 |

- Servo power → a separate supply at the servos' voltage. Never from the ESP32's 3V3/5V pins.
- Servo GND → that supply's GND **and** an ESP32 GND (shared ground).

## Settings at the top of the sketch

| Setting | Default | Change it when |
| --- | --- | --- |
| `RANGE_DEG` | `360` | the servos turn 0–180° only: set `180` (angles above it are capped) |
| `LEFT_START_DEG` / `RIGHT_START_DEG` | `180` / `0` | the arms' resting angle at power-up (they jump there once), same as the web's rest pose |
| `LEFT_REVERSED` / `RIGHT_REVERSED` | `false` | a servo turns the wrong way (the web already mirrors the left arm, so normally leave these) |
| `PULSE_MIN_US` / `PULSE_MAX_US` | `500` / `2500` | a servo buzzes or pushes on its end stop at 0° or at `RANGE_DEG` |
| `SPEED_DEG_PER_S` | `90` | arms should move faster or slower |

## MQTT

Broker `broker.hivemq.com:1883`, base topic `tensai/dualservo` (the same address as the team's
dual-servo code, so the website works with either firmware on the servo ESP32):

| Topic | Direction | Payload |
| --- | --- | --- |
| `<base>/cmd` | web → board | `{"angle":90,"left":90,"right":90}` (what /guide sends). `left`/`right` move each arm; without them `angle` moves both |
| `<base>/status` | board → web | retained `{"state":"online","left":90,"right":90}` after each move; `{"state":"offline"}` = last will |

Serial Monitor (115200) shows `MQTT connected. Waiting for the website.`, then
`Command: …`, `Moving: …` and `Arrived: …` for each move.

## With the team's dual-servo code instead

That code uses the same topics but drives both servos from **one PWM signal, 0–180°**. It reads only
`"angle"`, so both arms go to the right arm's angle (fine at 90°, but at rest both go to 0°). Its status
(`servo1_cmd_deg`, `target_angle`, `moving`, every 0.5 s) is also understood by the website.
