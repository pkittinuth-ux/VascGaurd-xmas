import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";

import type { RiskLevel } from "@/lib/risk";

// Labels, advice and colour for each risk level, shared by /result and the printed receipt.
export const RISK_INFO: Record<
  RiskLevel,
  { th: string; en: string; advice: string; tone: string; Icon: typeof CheckCircle2 }
> = {
  low: {
    th: "Low risk of artery disease",
    en: "LOW RISK",
    advice: "Great! Your blood vessels look healthy.",
    tone: "bg-success",
    Icon: CheckCircle2,
  },
  medium: {
    th: "Medium risk of artery disease",
    en: "MEDIUM RISK",
    advice: "Please check again to confirm the result.",
    tone: "bg-warning",
    Icon: AlertTriangle,
  },
  high: {
    th: "High risk of artery disease",
    en: "HIGH RISK",
    advice: "Please see a doctor for a full check-up.",
    tone: "bg-pulse",
    Icon: ShieldAlert,
  },
};

// Risk score as "32/100 (32%)"; the score is already on a 0–100 scale.
export function formatScore(score: number): string {
  const percent = Math.round((score / 100) * 100);
  return `${score}/100 (${percent}%)`;
}
