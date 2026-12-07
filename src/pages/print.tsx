import { createFileRoute, Navigate, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Printer } from "lucide-react";
import { useEffect } from "react";
import type { ReactNode } from "react";

import logoUrl from "@/assets/vascguard-logo.png";
import type { Reading } from "@/lib/risk";
import { TouchButton } from "@/components/vascguard/parts";
import { formatScore, RISK_INFO } from "@/components/vascguard/risk-info";
import { useSession } from "@/components/vascguard/session";
import type { MeasurementRecord, ResultOutcome } from "@/components/vascguard/session";
import { MEASURE_SECONDS, Shell } from "@/components/vascguard/shell";

export const Route = createFileRoute("/print")({
  head: () => ({ meta: [{ title: "VascGuard AI — Print result" }] }),
  component: PrintPage,
});

// Receipt-style screening report: previewed on screen, and the only thing that prints.
function PrintPage(): ReactNode {
  const { outcome, avg, record } = useSession();
  const navigate = useNavigate();

  // Ctrl + P (⌘ P on Mac) does the same as the Print button on this page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        printReceipt();
      }
    };
    window.addEventListener("keydown", onKey);
    return (): void => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Opened directly or after a refresh: there is no result to print.
  if (outcome === null || avg === null || record === null) {
    return <Navigate to="/" replace />;
  }

  return (
    <Shell>
      <div className="flex flex-col items-center gap-[clamp(1rem,3vmin,1.5rem)] print:block">
        <div className="flex flex-wrap justify-center gap-[clamp(0.6rem,2.4vmin,1rem)] print:hidden">
          <TouchButton variant="danger" onClick={printReceipt}>
            <Printer className="size-[1.2em]" /> Print
            <kbd className="rounded-md border border-white/40 bg-white/15 px-1.5 py-0.5 font-sans text-[0.7em] font-medium">
              Ctrl + P
            </kbd>
          </TouchButton>
          <TouchButton
            variant="ghost"
            onClick={() => {
              void navigate({ to: "/result" });
            }}
          >
            <ArrowLeft className="size-[1.2em]" /> Back
          </TouchButton>
        </div>
        <Receipt outcome={outcome} avg={avg} record={record} />
      </div>
    </Shell>
  );
}

function printReceipt(): void {
  window.print();
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function refNumber(at: Date): string {
  return `VG-${at.getFullYear()}${pad(at.getMonth() + 1)}${pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}`;
}

function Row({ label, value }: { label: string; value: string }): ReactNode {
  return (
    <div className="flex justify-between gap-3">
      <span>{label}</span>
      <span className="text-right font-semibold">{value}</span>
    </div>
  );
}

function Rule(): ReactNode {
  return <hr className="my-2.5 border-0 border-t border-dashed border-black/60" />;
}

function Receipt({
  outcome,
  avg,
  record,
}: {
  outcome: ResultOutcome;
  avg: Reading;
  record: MeasurementRecord;
}): ReactNode {
  const info = RISK_INFO[outcome.level];
  const when = record.at.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  const rows: Array<[string, string, string, string]> = [
    [
      "Pulse (bpm)",
      String(Math.round(avg.hrLeft)),
      String(Math.round(avg.hrRight)),
      Math.abs(avg.hrLeft - avg.hrRight).toFixed(1),
    ],
    [
      "Temperature (°C)",
      avg.tempLeft.toFixed(1),
      avg.tempRight.toFixed(1),
      Math.abs(avg.tempLeft - avg.tempRight).toFixed(2),
    ],
  ];

  return (
    <article className="receipt w-full max-w-[22rem] rounded-sm bg-white px-5 py-6 text-[13px] leading-snug text-black shadow-[0_20px_50px_-20px_rgb(0_0_0/0.35)] print:mx-auto print:w-[72mm] print:max-w-none print:p-0 print:shadow-none">
      <header className="text-center">
        <img
          src={logoUrl}
          alt="VascGuard AI"
          width={369}
          height={240}
          className="mx-auto h-16 w-auto"
        />
        <div className="mt-2 text-[15px] font-bold">Peripheral Artery Disease Screening</div>
        <div className="text-[11px] tracking-wide">Merry Christmas from VascGuard AI</div>
      </header>

      <Rule />
      <div className="space-y-0.5 tabular-nums">
        <Row label="Ref." value={refNumber(record.at)} />
        <Row label="Date" value={when} />
        <Row label="Source" value={record.demo ? "Demo mode" : "Fingertip sensors"} />
        <Row label="Duration" value={`${MEASURE_SECONDS} seconds`} />
      </div>

      <Rule />
      <div className="text-center">
        <div className="text-[11px] tracking-[0.2em]">RESULT</div>
        <div className="mx-auto mt-1.5 inline-block border-2 border-black px-3 py-1 text-[18px] font-bold">
          {info.en}
        </div>
        <div className="mt-1 font-semibold">{info.th}</div>
        <div className="mt-0.5">
          Risk score <span className="font-bold tabular-nums">{formatScore(outcome.score)}</span>
        </div>
      </div>

      <Rule />
      <div className="text-[11px] tracking-[0.2em]">MEASUREMENTS</div>
      <table className="mt-1 w-full tabular-nums">
        <thead>
          <tr className="text-[11px]">
            <th className="py-0.5 text-left font-normal"></th>
            <th className="py-0.5 text-right font-normal">Left</th>
            <th className="py-0.5 text-right font-normal">Right</th>
            <th className="py-0.5 text-right font-normal">Diff Δ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, l, r, d]) => (
            <tr key={label}>
              <td className="py-0.5">{label}</td>
              <td className="py-0.5 text-right font-semibold">{l}</td>
              <td className="py-0.5 text-right font-semibold">{r}</td>
              <td className="py-0.5 text-right font-semibold">{d}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <Rule />
      <div className="text-[11px] tracking-[0.2em]">ADVICE</div>
      <p className="mt-1 font-semibold">{info.advice}</p>

      <Rule />
      <footer className="text-center text-[11px]">
        <p className="font-semibold">This is a screening result, not a medical diagnosis.</p>
        <p className="mt-2">VascGuard AI · Robotic Edition</p>
      </footer>
    </article>
  );
}
