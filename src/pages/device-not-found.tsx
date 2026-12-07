import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { RotateCcw, WifiOff } from "lucide-react";
import type { ReactNode } from "react";

import { TouchButton } from "@/components/vascguard/parts";
import { useSession } from "@/components/vascguard/session";
import { Shell } from "@/components/vascguard/shell";

export const Route = createFileRoute("/device-not-found")({
  head: () => ({ meta: [{ title: "VascGuard AI — Sensors not found" }] }),
  component: DeviceNotFoundPage,
});

function DeviceNotFoundPage(): ReactNode {
  const { sensor } = useSession();
  const navigate = useNavigate();
  return (
    <Shell>
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-[clamp(0.75rem,2.5vmin,1.25rem)] text-center">
        <div className="grid size-[clamp(5rem,18vmin,8rem)] place-items-center rounded-full bg-pulse/10">
          <WifiOff className="size-1/2 text-pulse" />
        </div>
        <h2 className="text-fluid-2xl font-bold text-brand-deep">Sensors not found</h2>
        <p className="text-fluid-xl text-muted-foreground">
          Please check the sensors at the ends of the robot's arms, then try again.
        </p>
        <div className="mt-[clamp(0.5rem,2vmin,1rem)] flex flex-wrap justify-center gap-[clamp(0.75rem,2.5vmin,1rem)]">
          <TouchButton
            onClick={() => {
              void navigate({ to: "/connecting", replace: true });
            }}
          >
            <RotateCcw className="size-[1.2em]" /> Connect again
          </TouchButton>
          <TouchButton
            variant="ghost"
            onClick={() => {
              sensor.startDemo();
              void navigate({ to: "/guide" });
            }}
          >
            Demo mode
          </TouchButton>
        </div>
      </div>
    </Shell>
  );
}
