# VascGuard AI — XIAO ESP32-C6 code

**Use [`xiao-v2-c6/`](xiao-v2-c6/)** — this is the sensor code the Christmas site reads.

| Folder | What it is |
| --- | --- |
| [`xiao-v2-c6/`](xiao-v2-c6/) | **v2 sensor code.** The same sketch goes on both boards. |
| `xiao_l-recive-c6/`, `xiao_r-recive-c6/` | Old left/right code (topic `tensai/max30102/…`, start/stop commands). The Christmas site no longer reads it. |

## v2 sensor code (`xiao-v2-c6/`)

Each board joins Wi-Fi, connects to the public HiveMQ broker and sends a reading **every 4 s**
to its own topic, named after its MAC address:

```
tensai/vascguard/20261207-v2/<MAC>/telemetry
{"spo2":98,"heart_rate":72,"board_temp_c":32.40,"force_raw":1234,"force_kgf":null,"force_status":"uncalibrated","uptime_ms":…}
```

- `heart_rate` / `spo2` are **-1** when there is no pulse; the site shows 0 bpm.
- `board_temp_c` is `null` until the sensor is ready; the site skips those readings.
- The boards don't say which side they are on: the site gives the **lower MAC** the left side.
  To fix a board to a side, add its MAC to `PINNED_SIDES` in `src/lib/telemetry.ts`.
  The MAC is printed in the Serial Monitor as part of `MQTT topic: …`.

### Files

| File | What it is |
| --- | --- |
| `xiao-v2-c6.ino` | The sketch |
| `secrets.h` | Wi-Fi name and password — git-ignored, stays on this PC |
| `secrets.example.h` | Blank copy: on a fresh clone, copy it to `secrets.h` and fill it in |

## Wiring (same on both boards)

| Part | XIAO ESP32-C6 |
| --- | --- |
| DFRobot MAX30102 (SEN0344) SDA / SCL | D4 / D5 (I2C address 0x57) |
| DFRobot MAX30102 VCC / GND | 3V3 / GND |
| Force sensor (analog out) | D0 |

Force sensor calibration: read `force_raw` in the Serial Monitor with no weight and with 10 kg,
then set `FORCE_RAW_0KG` / `FORCE_RAW_10KG` in the sketch.

## Setup

1. Boards Manager: **esp32 by Espressif Systems** → board **XIAO_ESP32C6**.
2. Library Manager: **DFRobot_BloodOxygen_S**, **DFRobot_RTU**, **PubSubClient**.
3. Check `xiao-v2-c6/secrets.h` has the Wi-Fi name and password.
   iPhone hotspot: turn on **Maximize Compatibility** and keep the Personal Hotspot screen open
   while the boards connect.
4. Upload `xiao-v2-c6/xiao-v2-c6.ino` to **both** boards. Serial Monitor at **115200** baud
   should print `MQTT connected.` then a reading and `MQTT publish OK.` every 4 s.
