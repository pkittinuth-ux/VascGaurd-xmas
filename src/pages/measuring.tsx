import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef } from "react";
import type { ReactNode } from "react";

import { analyze, averageReadings } from "@/lib/risk";
import type { Outcome, Reading } from "@/lib/risk";
import { Ring, VitalCard } from "@/components/vascguard/parts";
import { useSession } from "@/components/vascguard/session";
import { MEASURE_SECONDS, Shell, useCountdown } from "@/components/vascguard/shell";

export const Route = createFileRoute("/measuring")({
  head: () => ({ meta: [{ title: "VascGuard AI — Measuring" }] }),
  component: MeasuringPage,
});

function MeasuringPage(): ReactNode {
  const { sensor, setAvg, setOutcome, setRecord } = useSession();
  const connected = sensor.mode !== null;
  const navigate = useNavigate();
  const samples = useRef<Array<Reading>>([]);

  // Tell the board to record for this run, and to stop if the page is left early.
  const { startRecording, stopRecording } = sensor;
  useEffect(() => {
    startRecording(MEASURE_SECONDS);
    return stopRecording;
  }, [startRecording, stopRecording]);

  // Only keep samples with a pulse on both sides: the sensor reports 0 until it finds a beat.
  useEffect(() => {
    const r = sensor.live;
    if (r !== null && r.hrLeft > 0 && r.hrRight > 0) {
      samples.current.push(r);
    }
  }, [sensor.live]);

  const finish = useCallback((): void => {
    const a = averageReadings(samples.current);
    setAvg(a);
    const res: Outcome = a === null ? { kind: "retry" } : analyze(a);
    if (res.kind === "retry") {
      void navigate({ to: "/retry", replace: true });
    } else {
      setOutcome(res);
      setRecord({ at: new Date(), demo: sensor.mode === "demo" });
      void navigate({ to: "/result", replace: true });
    }
  }, [navigate, setAvg, setOutcome, setRecord, sensor.mode]);

  const left = useCountdown(connected, MEASURE_SECONDS, finish);

  // Opened directly or after a refresh: no sensor yet, so connect first.
  if (!connected) {
    return <Navigate to="/intro" replace />;
  }

  return (
    <Shell>
      <div className="grid w-full items-center gap-[clamp(0.75rem,4vmin,2.5rem)] portrait:grid-cols-2 landscape:grid-cols-[1fr_auto_1fr]">
        <VitalCard
          side="Left fingertip"
          hr={sensor.live?.hrLeft ?? null}
          temp={sensor.live?.tempLeft ?? null}
        />
        <div className="flex flex-col items-center gap-[clamp(0.5rem,2vmin,1rem)] portrait:order-first portrait:col-span-2">
          <Ring value={left} total={MEASURE_SECONDS} label="seconds" />
          <div className="text-center">
            <div className="text-fluid-xl font-semibold text-brand-deep">
              Recording pulse and temperature
            </div>
            <div className="text-fluid-lg text-muted-foreground">
              Please keep your fingers still
            </div>
          </div>
        </div>
        <VitalCard
          side="Right fingertip"
          hr={sensor.live?.hrRight ?? null}
          temp={sensor.live?.tempRight ?? null}
        />
      </div>
    </Shell>
  );
}
