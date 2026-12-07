import { z } from "zod";

import type { Reading } from "./risk";

// Messages from the XIAO ESP32-C6, as published to the public HiveMQ broker and read by
// mqtt-receiver/server.js. Topic: tensai/max30102/<deviceId>/telemetry. The board's own
// format is one sensor reading per message (numbers may arrive as strings):
//   { "heart_rate": 72, "spo2": 98, "board_temp_c": "32.40", "uptime_ms": 123456 }
// The board has a left and a right fingertip sensor. A message says which side it is from with
// a "side" (or "hand" / "sensor") field of "left"/"right"/"L"/"R", or with left/right in the
// deviceId part of the topic (e.g. tensai/max30102/vascguard-left/telemetry). A message with no
// side is used for both sides. Messages that carry both sides at once are also accepted:
//   { "hr_left": 74, "hr_right": 77, "temp_left_c": 32.6, "temp_right_c": 32.1 }
//   { "left": { "heart_rate": 74, "board_temp_c": 32.6 }, "right": { ... } }

export const MQTT_BROKER_URL = "wss://broker.hivemq.com:8884/mqtt";
// The robot's two XIAO boards run the team's v2 sensor code: each publishes a reading every 4 s
// to tensai/vascguard/20261207-v2/<its MAC address>/telemetry, with no left/right in the topic
// or the message and no status/cmd topics (see sidesForUnlabelled for how sides are given).
// The older left/right boards (HW/esp32c6-code/xiao_l|r-recive-c6, tensai/max30102/xiao-c6-left|right)
// are listened to as well (LEGACY_TOPIC), so either code works.
export const DEFAULT_TOPIC = "tensai/vascguard/20261207-v2/+/telemetry";
export const LEGACY_TOPIC = "tensai/max30102/+/telemetry";

// Control protocol with the boards (firmware: esp32c6-code/xiao_l-recive-c6 and
// esp32c6-code/xiao_r-recive-c6 — one XIAO ESP32-C6 + one sensor per half of the robot):
//   <base>/status   retained {"state":"online"|"recording"|"offline"} ("offline" is the board's
//                   MQTT last will, so the broker sets it when the board drops off)
//   <base>/cmd      {"cmd":"start","seconds":30} or {"cmd":"stop"}, sent by this web app to
//                   every board that is online
//   <base>/telemetry readings, only while recording
// where <base> is tensai/max30102/<deviceId>, e.g. xiao-c6-left / xiao-c6-right.

// tensai/max30102/+/telemetry -> tensai/max30102/+/status
export function statusTopicFor(telemetryTopic: string): string {
  return telemetryTopic.replace(/\/telemetry$/u, "/status");
}

// tensai/max30102/<deviceId>/<anything> -> tensai/max30102/<deviceId>
export function deviceBaseOf(topic: string): string {
  return topic.slice(0, topic.lastIndexOf("/"));
}

// Commands this web app sends to <base>/cmd.
export type BoardCommand = { cmd: "start"; seconds: number } | { cmd: "stop" };

const Status = z.object({ state: z.enum(["online", "recording", "offline"]) });
export type BoardState = z.infer<typeof Status>["state"];

export function parseStatus(raw: string): BoardState | null {
  try {
    const parsed = Status.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data.state : null;
  } catch {
    return null;
  }
}

export type Side = "left" | "right";

export interface SideReading {
  hr: number;
  temp: number;
}

// Latest reading of each side, while waiting for the other one.
export interface Sides {
  left: SideReading | null;
  right: SideReading | null;
}

export interface Combined extends Sides {
  reading: Reading | null;
}

export type Telemetry =
  { kind: "both"; reading: Reading } | { kind: "side"; side: Side | null; value: SideReading };

// A number, or a number sent as text. `null` (the v2 code sends "board_temp_c":null until the
// sensor is ready) is not a reading, so the message is skipped instead of reading as 0.
const num = z.union([z.number(), z.string().min(1)]).pipe(z.coerce.number());
const label = {
  side: z.string().optional(),
  hand: z.string().optional(),
  sensor: z.string().optional(),
};

const SideFields = z.union([
  z.object({ heart_rate: num, board_temp_c: num, ...label }),
  z.object({ heart_rate: num, temp_c: num, ...label }),
  z.object({ hr: num, temp: num, ...label }),
]);
type SideFieldsData = z.infer<typeof SideFields>;

const Flat = z.object({ hr_left: num, hr_right: num, temp_left_c: num, temp_right_c: num });
const Short = z.object({ hrL: num, hrR: num, tL: num, tR: num });
const Nested = z.object({ left: SideFields, right: SideFields });
const Message = z.union([Flat, Short, Nested, SideFields]);

// The sensor reports -1 until it finds a pulse: show that as 0 bpm.
function pulse(hr: number): number {
  return Math.max(0, hr);
}

function toSideReading(fields: SideFieldsData): SideReading {
  if ("hr" in fields) {
    return { hr: pulse(fields.hr), temp: fields.temp };
  }
  return {
    hr: pulse(fields.heart_rate),
    temp: "board_temp_c" in fields ? fields.board_temp_c : fields.temp_c,
  };
}

function sideFromText(text: string): Side | null {
  const t = text.toLowerCase();
  if (t === "l" || t.includes("left") || t.endsWith("-l") || t.endsWith("_l")) {
    return "left";
  }
  if (t === "r" || t.includes("right") || t.endsWith("-r") || t.endsWith("_r")) {
    return "right";
  }
  return null;
}

// The deviceId: the topic segment just before the last one, e.g. xiao-c6-left in
// tensai/max30102/xiao-c6-left/telemetry or the MAC in tensai/vascguard/20261207-v2/<MAC>/telemetry.
export function deviceIdOf(topic: string): string {
  return topic.split("/").at(-2) ?? "";
}

// Which half of the robot a board is on, from its deviceId (xiao-c6-left → "left");
// null when the name doesn't say.
export function sideOfTopic(topic: string): Side | null {
  return sideFromText(deviceIdOf(topic));
}

// What a board covers: one side, or both (a board that sends both sides in one message).
export type BoardSide = Side | "both";

// Online boards by <base>, each with what it covers. Boards that don't say which side they are
// on are left out: the broker is public, so any other board on tensai/max30102/+ could show up.
export type Boards = ReadonlyMap<string, BoardSide>;

// Boards whose topic and messages don't say left or right (the v2 code: its topic is its MAC).
// Pin a board to a side here by its MAC (from the "MQTT topic:" line it prints at start-up),
// e.g. new Map([["AABBCCDDEEFF", "left"]]). Unpinned boards: once there is one for each free side,
// they are sorted by MAC and the lower MAC is left.
export const PINNED_SIDES: ReadonlyMap<string, Side> = new Map<string, Side>();

// Which side each of these unlabelled boards (by deviceId) is on, given the sides that boards
// naming their side already cover. A board is left out while it can't be told apart yet (one
// unpinned board and both sides free): its readings are then used for both sides.
export function sidesForUnlabelled(
  deviceIds: ReadonlyArray<string>,
  taken: ReadonlySet<BoardSide>,
  pinned: ReadonlyMap<string, Side> = PINNED_SIDES,
): ReadonlyMap<string, Side> {
  const result = new Map<string, Side>();
  const used = new Set<BoardSide>(taken);
  const unpinned: Array<string> = [];
  for (const id of deviceIds) {
    const side = pinned.get(id);
    if (side === undefined) {
      unpinned.push(id);
    } else {
      result.set(id, side);
      used.add(side);
    }
  }
  if (used.has("both")) {
    return result;
  }
  const free = (["left", "right"] satisfies Array<Side>).filter((s) => !used.has(s));
  if (free.length === 0 || unpinned.length < free.length) {
    return result;
  }
  const sorted = unpinned.toSorted();
  free.forEach((side, i) => {
    const id = sorted[i];
    if (id !== undefined) {
      result.set(id, side);
    }
  });
  return result;
}

// Ready to measure once at least one sensor board is online (the servo board isn't needed).
// With only one board, its readings stand in for the missing side (see combine).
export function boardsReady(boards: Boards): boolean {
  return boards.size > 0;
}

function fromMessage(topic: string, d: z.infer<typeof Message>): Telemetry {
  if ("hr_left" in d) {
    return {
      kind: "both",
      reading: {
        hrLeft: d.hr_left,
        hrRight: d.hr_right,
        tempLeft: d.temp_left_c,
        tempRight: d.temp_right_c,
      },
    };
  }
  if ("hrL" in d) {
    return {
      kind: "both",
      reading: { hrLeft: d.hrL, hrRight: d.hrR, tempLeft: d.tL, tempRight: d.tR },
    };
  }
  if ("left" in d) {
    const left = toSideReading(d.left);
    const right = toSideReading(d.right);
    return {
      kind: "both",
      reading: { hrLeft: left.hr, hrRight: right.hr, tempLeft: left.temp, tempRight: right.temp },
    };
  }
  const tag = d.side ?? d.hand ?? d.sensor;
  const side = tag === undefined ? sideFromText(deviceIdOf(topic)) : sideFromText(tag);
  return { kind: "side", side, value: toSideReading(d) };
}

export function parseTelemetry(topic: string, raw: string): Telemetry | null {
  try {
    const parsed = Message.safeParse(JSON.parse(raw));
    return parsed.success ? fromMessage(topic, parsed.data) : null;
  } catch {
    return null;
  }
}

// Folds one message into the latest left/right readings and returns the combined reading once
// both sides are known. With `oneBoard` (only one sensor board online) the side it doesn't
// cover copies the side it does, so a test can run on one board.
export function combine(last: Sides, msg: Telemetry, oneBoard = false): Combined {
  if (msg.kind === "both") {
    const r = msg.reading;
    return {
      left: { hr: r.hrLeft, temp: r.tempLeft },
      right: { hr: r.hrRight, temp: r.tempRight },
      reading: r,
    };
  }
  const left = msg.side === "right" && !oneBoard ? last.left : msg.value;
  const right = msg.side === "left" && !oneBoard ? last.right : msg.value;
  const reading =
    left !== null && right !== null
      ? { hrLeft: left.hr, hrRight: right.hr, tempLeft: left.temp, tempRight: right.temp }
      : null;
  return { left, right, reading };
}
