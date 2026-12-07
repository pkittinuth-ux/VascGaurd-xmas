import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";

import { retryReason } from "@/lib/risk";
import { TouchButton } from "@/components/vascguard/parts";
import { useSession } from "@/components/vascguard/session";
import { Shell } from "@/components/vascguard/shell";

export const Route = createFileRoute("/retry")({
  head: () => ({ meta: [{ title: "VascGuard AI — Please try again" }] }),
  component: RetryPage,
});

function RetryPage(): ReactNode {
  const { avg } = useSession();
  const navigate = useNavigate();
  return (
    <Shell>
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-[clamp(0.75rem,2.5vmin,1.25rem)] text-center">
        <div className="grid size-[clamp(5rem,18vmin,8rem)] place-items-center rounded-full bg-warning/20">
          <AlertTriangle className="size-1/2 text-warning" />
        </div>
        <h2 className="text-fluid-2xl font-bold text-brand-deep">Please check again</h2>
        {avg !== null && retryReason(avg) === "mismatch" ? (
          <p className="text-fluid-xl text-muted-foreground">
            The left and right pulses don't match ({Math.round(avg.hrLeft)} /{" "}
            {Math.round(avg.hrRight)} bpm) Keep both fingers still and press gently and evenly.
          </p>
        ) : (
          <p className="text-fluid-xl text-muted-foreground">
            The pulse signal is too weak.
            {avg === null ? "" : ` (${Math.round(Math.min(avg.hrLeft, avg.hrRight))} bpm)`} Rest
            your fingers flat on the sensors.
          </p>
        )}
        <TouchButton
          variant="danger"
          className="mt-[clamp(0.5rem,2vmin,1rem)]"
          onClick={() => {
            void navigate({ to: "/guide" });
          }}
        >
          <RotateCcw className="size-[1.2em]" /> Try again
        </TouchButton>
      </div>
    </Shell>
  );
}
