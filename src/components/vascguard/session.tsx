import { createContext, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";

import type { Outcome, Reading } from "@/lib/risk";
import { useSensor } from "@/lib/use-sensor";
import type { Sensor } from "@/lib/use-sensor";
import { DEFAULT_TOPIC } from "@/lib/telemetry";

export type ResultOutcome = Extract<Outcome, { kind: "result" }>;

export interface MeasurementRecord {
  at: Date;
  demo: boolean;
}

// State shared by every page: the live sensor link (it must survive page changes), the
// MQTT topic the board publishes on (editable on /intro), and the last measurement for /result and /retry.
export interface Session {
  sensor: Sensor;
  topic: string;
  setTopic: (topic: string) => void;
  avg: Reading | null;
  setAvg: (avg: Reading | null) => void;
  outcome: ResultOutcome | null;
  setOutcome: (outcome: ResultOutcome | null) => void;
  // When the last measurement finished and whether it came from demo mode; printed on the receipt.
  record: MeasurementRecord | null;
  setRecord: (record: MeasurementRecord | null) => void;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }): ReactNode {
  const sensor = useSensor();
  const [topic, setTopic] = useState(DEFAULT_TOPIC);
  const [avg, setAvg] = useState<Reading | null>(null);
  const [outcome, setOutcome] = useState<ResultOutcome | null>(null);
  const [record, setRecord] = useState<MeasurementRecord | null>(null);

  const value = useMemo<Session>(
    () => ({ sensor, topic, setTopic, avg, setAvg, outcome, setOutcome, record, setRecord }),
    [sensor, topic, avg, outcome, record],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (session === null) {
    throw new Error("useSession must be used inside <SessionProvider>");
  }
  return session;
}
