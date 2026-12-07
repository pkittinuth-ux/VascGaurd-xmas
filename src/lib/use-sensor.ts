import { useCallback, useEffect, useRef, useState } from "react";
import type { MqttClient } from "mqtt";

import type { Reading } from "./risk";
import {
  boardsReady,
  combine,
  deviceBaseOf,
  LEGACY_TOPIC,
  sidesForUnlabelled,
  MQTT_BROKER_URL,
  parseStatus,
  parseTelemetry,
  sideOfTopic,
  statusTopicFor,
} from "./telemetry";
import type { BoardCommand, Boards, BoardSide, Sides, Telemetry } from "./telemetry";

export type SensorMode = "device" | "demo";

export interface Sensor {
  live: Reading | null;
  mode: SensorMode | null;
  connect: (topic: string) => Promise<boolean>;
  // Tell the board to record for `seconds` (no-op in demo mode); readings then arrive in `live`.
  startRecording: (seconds: number) => void;
  stopRecording: () => void;
  startDemo: () => void;
  disconnect: () => void;
}

// How long to wait for the boards to say they are online before giving up.
const BOARD_TIMEOUT_MS = 10_000;

const NO_SIDES: Sides = { left: null, right: null };

// The deviceId (e.g. the MAC) at the end of a board's <base> topic.
function idOfBase(base: string): string {
  return base.slice(base.lastIndexOf("/") + 1);
}

// Distinct sensor boards heard so far (by <base>).
function boardCount(boards: Boards, unlabelled: ReadonlySet<string>): number {
  return new Set([...boards.keys(), ...unlabelled]).size;
}

// Talks to the XIAO ESP32-C6 boards (one per half of the robot: left and right) through the
// public HiveMQ broker, straight from the browser over secure WebSocket (wss), so it also works
// from the https site on Vercel. "Connected" means at least one sensor board reported online
// (its retained status message) or sent a reading — not just that the broker answered; the
// servo board isn't needed. With one board its readings are used for both sides. Old left/right
// boards (LEGACY_TOPIC) are listened to as well; they only stream after startRecording().
export function useSensor(): Sensor {
  const [live, setLive] = useState<Reading | null>(null);
  const [mode, setMode] = useState<SensorMode | null>(null);
  const client = useRef<MqttClient | null>(null);
  // tensai/max30102/<deviceId> of each board that answered, with the side it covers;
  // commands go to <base>/cmd of every one.
  const boards = useRef(new Map<string, BoardSide>());
  // Boards that send readings without saying left or right (the v2 code), by <base>, until
  // sidesForUnlabelled can give them a side.
  const unlabelled = useRef(new Set<string>());
  const sides = useRef<Sides>(NO_SIDES);
  // Bumped on every connect/disconnect so a slower, superseded connect gives up.
  const attempt = useRef(0);
  const timer = useRef<number | null>(null);

  const send = useCallback((cmd: BoardCommand): void => {
    const mc = client.current;
    if (mc === null) {
      return;
    }
    for (const base of boards.current.keys()) {
      mc.publish(`${base}/cmd`, JSON.stringify(cmd));
    }
  }, []);

  const disconnect = useCallback((): void => {
    attempt.current += 1;
    const mc = client.current;
    if (mc !== null) {
      send({ cmd: "stop" });
      // Not forced, so the stop command is flushed before the socket closes.
      mc.end();
    }
    client.current = null;
    boards.current = new Map();
    unlabelled.current = new Set();
    sides.current = NO_SIDES;
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
    setMode(null);
    setLive(null);
  }, [send]);

  const connect = useCallback(
    async (topic: string): Promise<boolean> => {
      disconnect();
      const mine = attempt.current;
      // Loaded on demand: the mqtt browser bundle is only needed once someone starts a test.
      const { connect: mqttConnect } = await import("mqtt");
      if (mine !== attempt.current) {
        return false;
      }
      return new Promise((resolve) => {
        let settled = false;
        const mc = mqttConnect(MQTT_BROKER_URL, {
          clientId: `vascguard-web-${Math.random().toString(16).slice(2, 8)}`,
          clean: true,
          connectTimeout: 8000,
          reconnectPeriod: 3000,
        });
        client.current = mc;
        const current = (): boolean => client.current === mc && mine === attempt.current;

        let giveUp = 0;
        const finish = (ok: boolean): void => {
          if (settled) {
            return;
          }
          settled = true;
          window.clearTimeout(giveUp);
          if (ok) {
            setMode("device");
          } else {
            mc.end(true);
            if (client.current === mc) {
              client.current = null;
            }
          }
          resolve(ok);
        };
        giveUp = window.setTimeout(() => {
          finish(false);
        }, BOARD_TIMEOUT_MS);

        const topics = [topic, LEGACY_TOPIC]
          .filter((t, i, all) => all.indexOf(t) === i)
          .flatMap((t) => [t, statusTopicFor(t)]);
        mc.on("connect", () => {
          mc.subscribe(topics, (err) => {
            if (err !== null) {
              finish(false);
            }
          });
        });
        mc.on("message", (msgTopic, payload) => {
          if (!current()) {
            return;
          }
          const raw = payload.toString();
          const base = deviceBaseOf(msgTopic);
          if (msgTopic.endsWith("/status")) {
            const state = parseStatus(raw);
            const side = sideOfTopic(msgTopic);
            if (side === null) {
              // Not a left/right board of this robot.
              return;
            }
            if (state === "online" || state === "recording") {
              boards.current.set(base, side);
            } else if (state === "offline") {
              boards.current.delete(base);
            }
            if (boardsReady(boards.current)) {
              finish(true);
            }
            return;
          }
          const parsed = parseTelemetry(msgTopic, raw);
          if (parsed === null) {
            return;
          }
          let msg: Telemetry = parsed;
          if (msg.kind === "side" && msg.side === null) {
            // A board that doesn't say its side: give it one once it can be told apart.
            const known = boards.current.get(base);
            if (known === "left" || known === "right") {
              msg = { ...msg, side: known };
            } else {
              unlabelled.current.add(base);
              const assigned = sidesForUnlabelled(
                [...unlabelled.current].map((b) => idOfBase(b)),
                new Set(boards.current.values()),
              );
              for (const b of unlabelled.current) {
                const side = assigned.get(idOfBase(b));
                if (side !== undefined) {
                  boards.current.set(b, side);
                }
              }
              // undefined: the only unlabelled board so far, used for both sides.
              msg = { ...msg, side: assigned.get(idOfBase(base)) ?? null };
            }
          }
          const covers = msg.kind === "both" ? "both" : msg.side;
          // Boards without the status/cmd protocol just stream readings: accept those too.
          if (covers !== null && !boards.current.has(base)) {
            boards.current.set(base, covers);
          }
          const next = combine(
            sides.current,
            msg,
            boardCount(boards.current, unlabelled.current) <= 1,
          );
          sides.current = { left: next.left, right: next.right };
          if (next.reading !== null) {
            setLive(next.reading);
          }
          if (boardCount(boards.current, unlabelled.current) > 0) {
            finish(true);
          }
        });
      });
    },
    [disconnect],
  );

  const startRecording = useCallback(
    (seconds: number): void => {
      // Drop anything from before this run so only fresh readings are sampled.
      sides.current = NO_SIDES;
      if (client.current !== null) {
        setLive(null);
      }
      send({ cmd: "start", seconds });
    },
    [send],
  );

  const stopRecording = useCallback((): void => {
    send({ cmd: "stop" });
  }, [send]);

  const startDemo = useCallback((): void => {
    disconnect();
    setMode("demo");
    const jitter = (b: number, s: number): number => b + (Math.random() - 0.5) * s;
    timer.current = window.setInterval(() => {
      setLive({
        hrLeft: Math.round(jitter(74, 4)),
        hrRight: Math.round(jitter(77, 4)),
        tempLeft: Number(jitter(32.6, 0.3).toFixed(1)),
        tempRight: Number(jitter(32.1, 0.3).toFixed(1)),
      });
    }, 500);
  }, [disconnect]);

  useEffect(() => disconnect, [disconnect]);

  return { live, mode, connect, startRecording, stopRecording, startDemo, disconnect };
}
