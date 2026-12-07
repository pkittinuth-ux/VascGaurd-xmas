import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plug } from "lucide-react";
import { useEffect } from "react";
import type { ReactNode } from "react";

import { useSession } from "@/components/vascguard/session";
import { Shell } from "@/components/vascguard/shell";

export const Route = createFileRoute("/connecting")({
  head: () => ({ meta: [{ title: "VascGuard AI — Connecting" }] }),
  component: ConnectingPage,
});

// Opening this page connects to the MQTT broker and waits for the board's first reading;
// it then moves on by itself.
function ConnectingPage(): ReactNode {
  const { sensor, topic } = useSession();
  const { connect } = sensor;
  const navigate = useNavigate();

  useEffect(() => {
    let left = false;
    const run = async (): Promise<void> => {
      const ok = await connect(topic);
      if (!left) {
        await navigate({ to: ok ? "/guide" : "/device-not-found", replace: true });
      }
    };
    void run();
    return (): void => {
      left = true;
    };
  }, [connect, topic, navigate]);

  return (
    <Shell>
      <div className="mx-auto flex flex-col items-center gap-[clamp(1rem,3vmin,1.5rem)] text-center">
        <div className="relative grid size-[clamp(6rem,22vmin,10rem)] place-items-center">
          <span className="absolute inset-0 animate-ripple rounded-full border-4 border-brand" />
          <Plug className="size-[40%] text-brand" />
        </div>
        <h2 className="text-fluid-2xl font-bold text-brand-deep">Connecting to the sensors...</h2>
        <p className="text-fluid-xl text-muted-foreground">Please wait a moment</p>
      </div>
    </Shell>
  );
}
