import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Plug, Snowflake, Stethoscope } from "lucide-react";
import type { ReactNode } from "react";

import { Holly, Ornaments } from "@/components/vascguard/christmas";
import { HeartIllustration, TouchButton } from "@/components/vascguard/parts";
import { useSession } from "@/components/vascguard/session";
import { Shell } from "@/components/vascguard/shell";

export const Route = createFileRoute("/intro")({
  head: () => ({ meta: [{ title: "VascGuard AI — Welcome" }] }),
  component: IntroPage,
});

function IntroPage(): ReactNode {
  const { topic, setTopic } = useSession();
  const navigate = useNavigate();
  return (
    <Shell>
      <div className="grid w-full items-center gap-[clamp(1.25rem,5vmin,3rem)] portrait:grid-cols-1 landscape:grid-cols-[1.2fr_1fr]">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-2 rounded-full bg-brand/10 px-[clamp(0.75rem,2.5vmin,1rem)] py-1 text-fluid-sm font-medium text-brand">
            <Snowflake className="size-[1.1em]" /> AI Vascular Screening
          </span>
          <h1 className="mt-[clamp(0.5rem,2vmin,1rem)] text-fluid-3xl leading-tight font-bold text-brand-deep">
            Screening robot for
            <br />
            <span className="text-brand">peripheral artery</span> risk
          </h1>
          <p className="mt-[clamp(0.5rem,2.4vmin,1.25rem)] max-w-xl text-fluid-xl text-muted-foreground">
            A gentle, needle-free check that compares the pulse and temperature of both fingertips
          </p>
          <div className="mt-[clamp(0.75rem,3vmin,1.5rem)] flex flex-wrap gap-[clamp(0.4rem,1.5vmin,0.75rem)] text-fluid-base text-brand-deep">
            {["Fast", "Accurate", "Painless", "Results in 30 seconds"].map((t) => (
              <span key={t} className="glass rounded-full px-[clamp(0.75rem,2.5vmin,1rem)] py-1">
                {t}
              </span>
            ))}
          </div>
          <div className="mt-[clamp(1rem,4vmin,2rem)] flex items-center gap-4">
            <TouchButton
              variant="danger"
              className="portrait:w-full portrait:sm:w-auto"
              onClick={() => {
                void navigate({ to: "/connecting" });
              }}
            >
              <Stethoscope className="size-[1.3em]" /> Start
            </TouchButton>
          </div>
          <label className="mt-[clamp(0.75rem,3vmin,1.5rem)] flex flex-wrap items-center gap-2 text-fluid-sm text-muted-foreground">
            <Plug className="size-[1.1em]" /> MQTT topic:
            <input
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
              }}
              className="glass w-[min(100%,18rem)] min-w-0 rounded-lg px-3 py-1 font-mono text-xs text-brand-deep"
              aria-label="Sensor MQTT topic"
            />
          </label>
        </div>
        <div className="glass relative mx-auto grid aspect-square w-full place-items-center overflow-hidden rounded-[clamp(1.5rem,5vmin,3rem)] portrait:order-first portrait:max-w-[min(100%,32dvh)] landscape:max-w-[min(100%,68dvh)]">
          <Ornaments />
          <HeartIllustration />
          <Holly className="absolute bottom-[5%] left-[5%] w-[22%]" />
          <Holly className="absolute right-[5%] bottom-[5%] w-[22%] -scale-x-100" />
        </div>
      </div>
    </Shell>
  );
}
