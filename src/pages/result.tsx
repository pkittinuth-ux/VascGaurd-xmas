import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { ReceiptText, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { TouchButton } from "@/components/vascguard/parts";
import { formatScore, RISK_INFO } from "@/components/vascguard/risk-info";
import { useSession } from "@/components/vascguard/session";
import { Shell, useGoHome } from "@/components/vascguard/shell";

export const Route = createFileRoute("/result")({
  head: () => ({ meta: [{ title: "VascGuard AI — Result" }] }),
  component: ResultPage,
});

function ResultPage(): ReactNode {
  const { outcome, avg } = useSession();
  const navigate = useNavigate();
  const goHome = useGoHome();

  // Opened directly or after a refresh: there is no result to show.
  if (outcome === null || avg === null) {
    return <Navigate to="/" replace />;
  }

  const info = RISK_INFO[outcome.level];
  return (
    <Shell>
      <div className="grid w-full gap-[clamp(0.75rem,3vmin,2rem)] portrait:grid-cols-1 landscape:grid-cols-[1fr_1.3fr]">
        <div
          className={cn(
            "flex flex-col items-center justify-center rounded-[clamp(1.5rem,4.5vmin,2.5rem)] p-[clamp(1rem,4vmin,2rem)] text-center text-primary-foreground",
            info.tone,
          )}
        >
          <div className="text-fluid-sm tracking-[0.3em] opacity-80">AI ANALYSIS</div>
          <info.Icon className="my-[clamp(0.5rem,2vmin,1rem)] size-[clamp(3rem,13vmin,6rem)]" />
          <div className="text-fluid-3xl font-bold">{info.en}</div>
          <div className="mt-1 text-fluid-xl">{info.th}</div>
          <div className="mt-[clamp(0.5rem,2vmin,1rem)] rounded-full bg-background/25 px-[clamp(0.75rem,2.5vmin,1.25rem)] py-1 text-fluid-lg">
            Risk score {formatScore(outcome.score)}
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-[clamp(0.6rem,2.4vmin,1.25rem)]">
          <div className="glass rounded-3xl p-[clamp(0.9rem,3vmin,1.5rem)]">
            <div className="text-fluid-sm text-muted-foreground">Advice</div>
            <div className="mt-1 text-fluid-xl font-semibold text-brand-deep">{info.advice}</div>
          </div>
          <div className="grid grid-cols-2 gap-[clamp(0.5rem,2vmin,1rem)]">
            {[
              [
                "Pulse left / right",
                `${Math.round(avg.hrLeft)} / ${Math.round(avg.hrRight)}`,
                "bpm",
              ],
              [
                "Temperature left / right",
                `${avg.tempLeft.toFixed(1)} / ${avg.tempRight.toFixed(1)}`,
                "°C",
              ],
              ["Pulse difference", Math.abs(avg.hrLeft - avg.hrRight).toFixed(1), "bpm"],
              ["Temperature difference", Math.abs(avg.tempLeft - avg.tempRight).toFixed(2), "°C"],
            ].map(([k, v, u]) => (
              <div key={k} className="glass min-w-0 rounded-2xl p-[clamp(0.6rem,2vmin,1rem)]">
                <div className="text-fluid-sm text-muted-foreground">{k}</div>
                <div className="text-fluid-2xl font-bold tabular-nums text-brand-deep">
                  {v} <span className="text-fluid-sm font-medium">{u}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-[clamp(0.6rem,2.4vmin,1rem)]">
            <TouchButton
              className="flex-1 sm:flex-none"
              onClick={() => {
                void navigate({ to: "/guide" });
              }}
            >
              <RotateCcw className="size-[1.2em]" /> Check again
            </TouchButton>
            <TouchButton
              variant="danger"
              className="flex-1 sm:flex-none"
              onClick={() => {
                void navigate({ to: "/print" });
              }}
            >
              <ReceiptText className="size-[1.2em]" /> Print result
            </TouchButton>
            <TouchButton variant="ghost" className="flex-1 sm:flex-none" onClick={goHome}>
              Done
            </TouchButton>
          </div>
          <p className="text-fluid-xs text-muted-foreground">
            This is a screening result, not a medical diagnosis.
          </p>
        </div>
      </div>
    </Shell>
  );
}
