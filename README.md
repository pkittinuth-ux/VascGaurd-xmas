# VascGuard AI — Christmas Edition

The VascGuard AI robot screen with a Christmas theme, in English: snow, twinkling lights,
a Santa hat on the robot face, holly and baubles, candy-cane buttons and a green-and-red logo.
Same features as the main site: two fingertip sensors (left/right), robot arms, risk result
(Low / Medium / High from the left–right temperature difference) and a printable receipt.

Live: https://xmas-vascgaurdai.vercel.app

## Run it

```
npm install
npm run dev
```

`npm test` runs the tests, `npm run lint` the linters, `npm run build` the production build.

## Hardware (MQTT, public HiveMQ broker)

| Board | Topic | Code |
| --- | --- | --- |
| 2 × XIAO sensor boards (v2 code) | `tensai/vascguard/20261207-v2/<MAC>/telemetry`, a reading every 4 s | [`HW/esp32c6-code/xiao-v2-c6/`](HW/esp32c6-code/xiao-v2-c6/) (same sketch on both boards) |
| Servo ESP32 (right arm GPIO17, left arm GPIO16) | `tensai/dualservo/cmd` · `/status` | [`esp32-servo-code/`](esp32-servo-code/) |

The v2 sensor boards don't say which side they are on: the site gives the lower MAC address the
left side. To fix a board to a side, add its MAC to `PINNED_SIDES` in `src/lib/telemetry.ts`.

Arm angles follow the screen (left = 180° − right; the site sends them again on every page change and button press):

| Screen | Right | Left |
| --- | --- | --- |
| Idle, start and every other screen | 0° | 180° |
| Instructions and measuring | 90° | 90° |
| Result: dance | 120° ↔ 0° | 60° ↔ 180° |

Wi-Fi names and passwords go in each board folder's `secrets.h`, which is git-ignored. On a fresh
clone, copy `secrets.example.h` to `secrets.h` and fill it in.

## Folders

| Folder | What's in it |
| --- | --- |
| `src/pages/` | One file per screen |
| `src/components/vascguard/` | Shared parts; `christmas.tsx` = snow, lights, hat, holly, baubles; `arms.tsx` = arm poses |
| `src/lib/` | `use-sensor.ts` (sensor boards), `telemetry.ts` (message formats), `servo.ts` (arms), `risk.ts` (risk score) |
| `esp32-servo-code/`, `HW/` | Arduino code for the servo ESP32 and the older C6 sensor boards |
| `HW_test-codes/` | Small test sketches for the servos and the sensor |
