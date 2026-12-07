import type { MqttClient, OnMessageCallback } from "mqtt";
import { z } from "zod";

import { MQTT_BROKER_URL } from "./telemetry";

// The robot's two arm servos are driven by a separate ESP32, servos on GPIO17 (right) and
// GPIO16 (left), on the same public HiveMQ broker at `tensai/dualservo`. Two firmwares can run on it:
//  - the team's dual-servo code: one PWM signal for both servos (0–180°).
//      cmd {"angle":90}   status every 0.5 s {"servo1_cmd_deg":90,"target_angle":90,"moving":false,…}
//  - esp32-servo-code/ in this repo: each arm on its own (0–360°).
//      cmd {"left":90,"right":90}    status after arriving {"state":"online","left":90,"right":90}
// The web sends {"angle":90,"left":90,"right":90}, which both understand, and accepts either status.
// The left arm mirrors the right one: left = 180° − right (right 0° ↔ left 180°, both 90° straight out).
export const SERVO_BASE = "tensai/dualservo";

const CONNECT_TIMEOUT_MS = 6000;
// Time for the arms to get there (esp32-servo-code: 90°/s, so 360° takes 4 s) and the board to answer.
const ANSWER_TIMEOUT_MS = 8000;

// 360° servos (0–360°).
export const SERVO_RANGE_DEG = 360;

export interface ArmAngles {
  left: number;
  right: number;
}

// Where the arms are on each screen (sent by ArmController in the root layout):
//  rest     idle, start and every other screen        right 0°,  left 180°
//  measure  instructions and measuring, until done    right 90°, left 90°
//  dance    result page: right 120° ↔ 0°, left 60° ↔ 180°
// The current pose is also sent again on every button press (see ArmController).
export type ArmPose = "rest" | "measure" | "dance";

// The left arm's angle is the mirror of the right arm's.
export const MIRROR_DEG = 180;

function armsAt(right: number): ArmAngles {
  return { right, left: MIRROR_DEG - right };
}

export const REST_ARMS: ArmAngles = armsAt(0);
export const MEASURE_ARMS: ArmAngles = armsAt(90);
// Right 120° → 0° (left 60° → 180°), and back.
export const DANCE_ARMS: ReadonlyArray<ArmAngles> = [armsAt(120), armsAt(0)];
// Time per dance move (esp32-servo-code turns 90°/s, so 120° takes 1.3 s).
export const DANCE_STEP_MS = 1600;

export function poseForPath(path: string): ArmPose {
  if (path === "/guide" || path === "/measuring") {
    return "measure";
  }
  if (path === "/result") {
    return "dance";
  }
  return "rest";
}

// moved: the board says it got there. no-answer: sent, but the board didn't confirm
// (off, or not on Wi-Fi). failed: couldn't reach the broker.
export type ServoResult = "moved" | "no-answer" | "failed";

// esp32-servo-code: sent once both arms have arrived.
const EachArmStatus = z.object({
  state: z.literal("online"),
  left: z.coerce.number(),
  right: z.coerce.number(),
});

// The dual-servo code: one angle for both servos, sent every 0.5 s.
const SharedStatus = z.object({
  servo1_cmd_deg: z.coerce.number(),
  target_angle: z.coerce.number(),
  moving: z.boolean(),
});

// The one angle the dual-servo code uses for both servos: the right arm's.
function sharedAngle(target: ArmAngles): number {
  return target.right;
}

export function servoCommand(target: ArmAngles): string {
  return JSON.stringify({ angle: sharedAngle(target), left: target.left, right: target.right });
}

interface EachArmReport {
  kind: "each";
  left: number;
  right: number;
}

interface SharedReport {
  kind: "shared";
  deg: number;
  settled: boolean;
}

// What a status message says about where the arms are.
export type ServoReport = EachArmReport | SharedReport;

export function parseServoStatus(payload: string): ServoReport | null {
  let json: unknown;
  try {
    json = JSON.parse(payload);
  } catch {
    return null;
  }
  const each = EachArmStatus.safeParse(json);
  if (each.success) {
    return { kind: "each", left: each.data.left, right: each.data.right };
  }
  const shared = SharedStatus.safeParse(json);
  if (shared.success) {
    return {
      kind: "shared",
      deg: shared.data.servo1_cmd_deg,
      settled: !shared.data.moving && shared.data.target_angle === shared.data.servo1_cmd_deg,
    };
  }
  return null;
}

// True when the board says the arms are at `target`.
export function hasArrived(report: ServoReport, target: ArmAngles): boolean {
  if (report.kind === "each") {
    return report.left === target.left && report.right === target.right;
  }
  return report.settled && report.deg === sharedAngle(target);
}

interface ServoLink {
  client: MqttClient | null;
}

// One broker connection for the servo board, kept open between moves (also in demo mode,
// which has no sensor connection).
const link: ServoLink = { client: null };

async function servoClient(): Promise<MqttClient | null> {
  const existing = link.client;
  if (existing !== null && existing.connected) {
    return existing;
  }
  existing?.end(true);
  link.client = null;
  // Loaded on demand, like the sensor connection.
  const { connect } = await import("mqtt");
  const mc = connect(MQTT_BROKER_URL, {
    clientId: `vascguard-web-servo-${Math.random().toString(16).slice(2, 8)}`,
    clean: true,
    connectTimeout: CONNECT_TIMEOUT_MS,
    reconnectPeriod: 3000,
  });
  link.client = mc;
  return new Promise((resolve) => {
    const giveUp = window.setTimeout(() => {
      resolve(null);
    }, CONNECT_TIMEOUT_MS);
    mc.once("connect", () => {
      window.clearTimeout(giveUp);
      resolve(mc);
    });
  });
}

export function clampDeg(deg: number): number {
  return Math.round(Math.min(SERVO_RANGE_DEG, Math.max(0, deg)));
}

// What the last move is doing, for the status line on the instructions page.
export type ArmState = "moving" | ServoResult;

interface ArmStateStore {
  state: ArmState;
  // Bumped on every move, so only the latest move reports its result.
  move: number;
  listeners: Set<() => void>;
}

const armStore: ArmStateStore = { state: "moving", move: 0, listeners: new Set() };

function setArmState(state: ArmState): void {
  armStore.state = state;
  for (const listener of armStore.listeners) {
    listener();
  }
}

export function subscribeArmState(listener: () => void): () => void {
  armStore.listeners.add(listener);
  return () => {
    armStore.listeners.delete(listener);
  };
}

export function getArmState(): ArmState {
  return armStore.state;
}

// Sends the arms somewhere without waiting for an answer (each dance move).
export async function sendServos(arms: ArmAngles): Promise<void> {
  const mc = await servoClient();
  if (mc !== null) {
    mc.publish(
      `${SERVO_BASE}/cmd`,
      servoCommand({ left: clampDeg(arms.left), right: clampDeg(arms.right) }),
    );
  }
}

// Sends each arm to its angle and waits for the board to say it has arrived.
export async function moveServos(arms: ArmAngles): Promise<ServoResult> {
  armStore.move += 1;
  const move = armStore.move;
  setArmState("moving");
  const result = await moveAndWait(arms);
  if (move === armStore.move) {
    setArmState(result);
  }
  return result;
}

async function moveAndWait(arms: ArmAngles): Promise<ServoResult> {
  const mc = await servoClient();
  if (mc === null) {
    return "failed";
  }
  const target: ArmAngles = { left: clampDeg(arms.left), right: clampDeg(arms.right) };
  const statusTopic = `${SERVO_BASE}/status`;
  return new Promise((resolve) => {
    let giveUp = 0;
    const finish = (result: ServoResult): void => {
      window.clearTimeout(giveUp);
      mc.removeListener("message", onMessage);
      resolve(result);
    };
    const onMessage: OnMessageCallback = (topic, payload, packet) => {
      // A retained status is from before this move.
      if (topic !== statusTopic || packet.retain) {
        return;
      }
      const report = parseServoStatus(payload.toString());
      if (report !== null && hasArrived(report, target)) {
        finish("moved");
      }
    };
    giveUp = window.setTimeout(() => {
      finish("no-answer");
    }, ANSWER_TIMEOUT_MS);
    mc.on("message", onMessage);
    mc.subscribe(statusTopic, () => {
      mc.publish(`${SERVO_BASE}/cmd`, servoCommand(target));
    });
  });
}
