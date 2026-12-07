export interface Reading {
  hrLeft: number;
  hrRight: number;
  tempLeft: number;
  tempRight: number;
}

export type RiskLevel = "low" | "medium" | "high";

export type Outcome = { kind: "retry" } | { kind: "result"; level: RiskLevel; score: number };

// Minimum pulse (BPM) for a valid reading, per the screen flow.
export const MIN_VALID_BPM = 50;

export function averageReadings(samples: ReadonlyArray<Reading>): Reading | null {
  if (samples.length === 0) {
    return null;
  }
  const sum = samples.reduce(
    (acc, s) => ({
      hrLeft: acc.hrLeft + s.hrLeft,
      hrRight: acc.hrRight + s.hrRight,
      tempLeft: acc.tempLeft + s.tempLeft,
      tempRight: acc.tempRight + s.tempRight,
    }),
    { hrLeft: 0, hrRight: 0, tempLeft: 0, tempRight: 0 },
  );
  const n = samples.length;
  return {
    hrLeft: sum.hrLeft / n,
    hrRight: sum.hrRight / n,
    tempLeft: sum.tempLeft / n,
    tempRight: sum.tempRight / n,
  };
}

// Both hands are driven by the same heart, so their pulse rates must match. A bigger gap than this
// between the two sensors means a bad reading (finger moved / pressed unevenly), not a finding.
export const MAX_BPM_MISMATCH = 10;

// Left/right fingertip temperature difference (°C) and what it means. Reference [7] (systematic
// review of infrared thermography in PAD) reports ~0.7–1 °C between the affected and the
// unaffected limb: below 0.7 °C → low, 0.7–1.0 °C → medium, above 1.0 °C → high.
export const TEMP_DIFF_MEDIUM_C = 0.7;
export const TEMP_DIFF_HIGH_C = 1.0;

// Temperature difference (°C) → score (0–100), straight lines between these points, so the
// level boundaries land on 30 (0.7 °C) and 60 (1.0 °C); 2 °C or more is 100.
const SCORE_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [TEMP_DIFF_MEDIUM_C, 30],
  [TEMP_DIFF_HIGH_C, 60],
  [2, 100],
];

// Not yet used: needs the raw pulse waveform, which the DFRobot module doesn't give.
//   [9] left/right area-under-systolic-peak ratio outside 0.95–1.05 → suspected stenosis
//   [6] systolic rise time > 200 ms → suspected PAD (sensitivity 70%, specificity 71%)

export type RetryReason = "weak" | "mismatch";

// Why a reading can't be used, or null if it can.
export function retryReason(r: Reading): RetryReason | null {
  if (r.hrLeft < MIN_VALID_BPM || r.hrRight < MIN_VALID_BPM) {
    return "weak";
  }
  if (Math.abs(r.hrLeft - r.hrRight) > MAX_BPM_MISMATCH) {
    return "mismatch";
  }
  return null;
}

export function tempDiffScore(tempDiff: number): number {
  let prev: readonly [number, number] = [0, 0];
  for (const point of SCORE_POINTS) {
    if (tempDiff <= point[0]) {
      const span = point[0] - prev[0];
      const t = span > 0 ? (tempDiff - prev[0]) / span : 0;
      return Math.round(prev[1] + t * (point[1] - prev[1]));
    }
    prev = point;
  }
  return 100;
}

// A bad reading (see retryReason) asks for a retry. Otherwise the risk comes from the left/right
// fingertip temperature difference (see TEMP_DIFF_*); pulse rate is only a quality check.
export function analyze(r: Reading): Outcome {
  if (retryReason(r) !== null) {
    return { kind: "retry" };
  }
  const score = tempDiffScore(Math.abs(r.tempLeft - r.tempRight));
  let level: RiskLevel = "low";
  if (score >= 60) {
    level = "high";
  } else if (score >= 30) {
    level = "medium";
  }
  return { kind: "result", level, score };
}
