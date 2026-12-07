# VascGuard AI — XIAO ESP32-C6 code (2 boards)

The robot has two XIAO ESP32-C6 boards, one per half, each with one DFRobot MAX30102 sensor and a
force sensor:

| Folder | Board | Open in Arduino IDE | MQTT name |
| --- | --- | --- | --- |
| [`xiao_l-recive-c6/`](xiao_l-recive-c6/) | Left half | `xiao_l-recive-c6/xiao_l-recive-c6.ino` | `xiao-c6-left` |
| [`xiao_r-recive-c6/`](xiao_r-recive-c6/) | Right half | `xiao_r-recive-c6/xiao_r-recive-c6.ino` | `xiao-c6-right` |

The two sketches are identical except for two lines near the top (`SIDE` and `DEVICE_ID`). If you
change one, make the same change in the other.

Each board joins Wi-Fi, connects to the public HiveMQ MQTT broker, says it is **online**, and
waits. The website waits until **both** the left and the right board are online, then pressing
**Start** sends a start command to both, and each sends its readings every second for the length
of the test. While waiting each board still prints a reading to the Serial Monitor every 4 s.

## Files in each folder

| File | What it is |
| --- | --- |
| `xiao_?-recive-c6.ino` | The sketch |
| `secrets.h` | Wi-Fi name and password — git-ignored, stays on this PC |
| `secrets.example.h` | Blank copy: on a fresh clone, copy it to `secrets.h` and fill it in |

## Wiring (same on both boards)

| Part | XIAO ESP32-C6 |
| --- | --- |
| DFRobot MAX30102 (SEN0344) SDA / SCL | D4 / D5 (I2C address 0x57) |
| DFRobot MAX30102 VCC / GND | 3V3 / GND |
| Force sensor (analog out) | D0 |

Force sensor calibration: read `force_raw` in the Serial Monitor with no weight and with 10 kg,
then set `FORCE_RAW_0KG` / `FORCE_RAW_10KG` in that board's sketch.

## Setup

1. Boards Manager: **esp32 by Espressif Systems** → board **XIAO_ESP32C6**.
2. Library Manager: **DFRobot_BloodOxygen_S**, **DFRobot_RTU**, **PubSubClient**.
3. Check `secrets.h` in each folder has the Wi-Fi name and password.
   iPhone hotspot: turn on **Maximize Compatibility** and keep the Personal Hotspot screen open
   while the boards connect. If a board can't connect, its Serial Monitor lists the networks it sees.
4. Upload `xiao_l-recive-c6` to the left board and `xiao_r-recive-c6` to the right board.
   Serial Monitor at **115200** baud should print
   `MQTT connected. Waiting for Start on the website.`

## MQTT

Broker `broker.hivemq.com:1883`. Base topic `tensai/max30102/xiao-c6-left` or `…/xiao-c6-right`:

| Topic | Direction | Payload |
| --- | --- | --- |
| `<base>/status` | board → web | retained `{"state":"online"\|"recording"\|"offline"}` (offline = last will) |
| `<base>/cmd` | web → board | `{"cmd":"start","seconds":30}` / `{"cmd":"stop"}` |
| `<base>/telemetry` | board → web | `{"side":"left","spo2":98,"heart_rate":72,"board_temp_c":32.40,"force_raw":1234,"force_kgf":null,"force_status":"uncalibrated","uptime_ms":…}` |

`heart_rate` / `spo2` are **0** when there is no pulse / no finger (so you can see the sensor is alive); the website only uses samples with a pulse for the result. `board_temp_c` is that side's own sensor temperature.
The website ignores boards whose name doesn't say left or right (the broker is public).
