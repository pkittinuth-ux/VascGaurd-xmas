import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { Bot, Hand } from "lucide-react";
import { useCallback } from "react";
import type { ReactNode } from "react";

import { MEASURE_ARMS } from "@/lib/servo";
import type { ArmState } from "@/lib/servo";
import { useArmState } from "@/components/vascguard/arms";
import { Holly } from "@/components/vascguard/christmas";
import { EcgLine, TouchButton } from "@/components/vascguard/parts";
import { useSession } from "@/components/vascguard/session";
import { GUIDE_SECONDS, MEASURE_SECONDS, Shell, useCountdown } from "@/components/vascguard/shell";

export const Route = createFileRoute("/guide")({
  head: () => ({ meta: [{ title: "VascGuard AI — How it works" }] }),
  component: GuidePage,
});

// What the arm servos are doing, shown under the countdown.
const ARM_TEXT: Record<ArmState, string> = {
  moving: "Raising the robot arms…",
  moved: "Robot arms raised",
  "no-answer": "Command sent, but the servo board didn't answer (off, or not on Wi-Fi?)",
  failed: "Couldn't reach MQTT, so the arms can't move",
};

function GuidePage(): ReactNode {
  const { sensor } = useSession();
  const connected = sensor.mode !== null;
  const navigate = useNavigate();
  const startMeasure = useCallback((): void => {
    void navigate({ to: "/measuring", replace: true });
  }, [navigate]);
  const left = useCountdown(connected, GUIDE_SECONDS, startMeasure);
  // The arms go to the measuring pose by themselves (ArmController in the root layout).
  const arm = useArmState();

  // Opened directly or after a refresh: no sensor yet, so connect first.
  if (!connected) {
    return <Navigate to="/intro" replace />;
  }

  return (
    <Shell>
      <div className="grid w-full items-center gap-[clamp(1.25rem,5vmin,3rem)] portrait:grid-cols-1 landscape:grid-cols-[1fr_1.1fr]">
        <div className="glass relative mx-auto grid aspect-[4/3] w-full place-items-center rounded-[clamp(1.5rem,5vmin,3rem)] portrait:max-w-[min(100%,calc(30dvh*4/3))] landscape:max-w-[min(100%,calc(62dvh*4/3))]">
          <div className="flex items-end gap-[clamp(1rem,4vmin,2.5rem)] pb-[8%]">
            <Hand className="size-[clamp(3.5rem,13vmin,7rem)] -scale-x-100 text-brand" />
            <div className="grid size-[clamp(3.5rem,13vmin,7rem)] place-items-center rounded-full bg-brand-deep text-fluid-2xl font-bold text-primary-foreground">
              {MEASURE_SECONDS}s
            </div>
            <Hand className="size-[clamp(3.5rem,13vmin,7rem)] text-brand" />
          </div>
          <EcgLine className="absolute bottom-[6%] h-[14%] w-3/4" />
          <Holly className="absolute top-[6%] left-[5%] w-[16%] -rotate-12" />
          <Holly className="absolute top-[6%] right-[5%] w-[16%] rotate-12 -scale-x-100" />
        </div>
        <div className="min-w-0">
          <h2 className="text-fluid-2xl font-bold text-brand-deep">How the check works</h2>
          <ol className="mt-[clamp(0.75rem,3vmin,1.5rem)] space-y-[clamp(0.5rem,2vmin,1rem)]">
            {[
              "Place both index fingers on the ends of the robot's arms",
              `The robot measures for ${MEASURE_SECONDS} seconds. Please keep still`,
              "When you hear the beep, lift your fingers to see the result",
            ].map((t, i) => (
              <li
                key={t}
                className="flex items-center gap-[clamp(0.6rem,2vmin,1rem)] text-fluid-xl text-brand-deep"
              >
                <span className="grid size-[clamp(2rem,6vmin,2.75rem)] shrink-0 place-items-center rounded-full bg-brand text-fluid-base font-bold text-primary-foreground">
                  {i + 1}
                </span>
                {t}
              </li>
            ))}
          </ol>
          <TouchButton
            variant="danger"
            className="mt-[clamp(1rem,4vmin,2rem)] portrait:w-full portrait:sm:w-auto"
            onClick={startMeasure}
          >
            Start now · auto-start in {left} s
          </TouchButton>
          <p className="mt-2 text-fluid-sm text-muted-foreground">
            <Bot className="mr-1 inline size-[1.1em]" />
            {ARM_TEXT[arm]} (left {MEASURE_ARMS.left}° · right {MEASURE_ARMS.right}°)
          </p>
        </div>
      </div>
    </Shell>
  );
}
