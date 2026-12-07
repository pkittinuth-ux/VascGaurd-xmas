# Hardware test codes

Small Arduino sketches to check each part on its own before running the robot code in
[`../esp32c6-code/`](../esp32c6-code/). Open the `.ino`, upload, then open the Serial Monitor at
**115200** baud with line ending **Newline**.

| Folder | Tests | Board | Library (Library Manager) |
| --- | --- | --- | --- |
| [`servo_esp32_test/`](servo_esp32_test/) | All PWM servos | **ESP32 Dev Module** (regular ESP32) | **ESP32Servo** |
| [`max30102_test/`](max30102_test/) | DFRobot MAX30102 heart-rate / SpO2 module (SEN0344) | **XIAO_ESP32C6** | **DFRobot_BloodOxygen_S**, **DFRobot_RTU** |

## Servos — `servo_esp32_test.ino`

Up to 8 PWM servos, each with 3 wires (power, GND, signal):

| Servo | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ESP32 signal pin | GPIO13 | GPIO14 | GPIO27 | GPIO26 | GPIO25 | GPIO33 | GPIO32 | GPIO18 |

- Servo power → a **separate supply** at the servos' voltage (e.g. 12 V), strong enough for all of
  them. Never from the ESP32's 3V3/5V pins.
- Servo GND → that supply's GND **and** an ESP32 GND (shared ground, or the signal won't work).
- Fewer servos or other pins: edit `SERVO_PINS` at the top of the sketch.

All servos start at 90°. Then type:

| Command | What it does |
| --- | --- |
| `list` | Every servo: number, pin, last angle, on/off |
| `id all` / `id N` | Commands go to all servos (default) / servo N only |
| `angle A` | Move to 0–180° (all together, smoothly) |
| `center` | Move to 90° |
| `sweep` | 0° ↔ 180° three times, then back to 90° |
| `one` | Move each servo by itself, one after another — to see which number is which |
| `us P` | Raw pulse 500–2500 µs — to find a servo's real end stops |
| `speed S` | Move speed in °/s (default 90, `0` = jump) |
| `free` / `lock` | Signal off (servo goes limp) / signal on (holds its angle) |

PWM servos can't report anything back, so check them by eye: they should reach the angle smoothly
without buzzing. If one buzzes or pushes hard at 0° or 180°, find its limits with `us` and narrow
`PULSE_MIN_US` / `PULSE_MAX_US` in the sketch.

## MAX30102 — `max30102_test.ino`

| MAX30102 module | XIAO ESP32-C6 |
| --- | --- |
| SDA | D4 |
| SCL | D5 |
| VCC | 3V3 |
| GND | GND |

1. Scans the I2C bus and lists every address (the module is **0x57**).
2. Tells you whether 0x57 is the DFRobot module or a bare MAX30102 chip (a bare chip needs the
   SparkFun MAX3010x library instead).
3. Prints heart rate, SpO2 and temperature every 4 s. Put a fingertip on the sensor and keep it
   still — the first values take about 8–10 s; `-1` means no reading yet.

Type `scan` to scan again or `restart` to restart the sensor.
