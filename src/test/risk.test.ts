import { describe, expect, it } from "vitest";

import { analyze, retryReason, tempDiffScore } from "@/lib/risk";

describe("analyze", () => {
  it("asks for a retry when pulse is below 50 BPM", () => {
    expect(analyze({ hrLeft: 45, hrRight: 72, tempLeft: 32, tempRight: 32 })).toEqual({
      kind: "retry",
    });
    expect(retryReason({ hrLeft: 45, hrRight: 72, tempLeft: 32, tempRight: 32 })).toBe("weak");
  });

  it("asks for a retry when the two hands' pulse rates don't match (same heart)", () => {
    const r = { hrLeft: 70, hrRight: 85, tempLeft: 32, tempRight: 32 };
    expect(analyze(r)).toEqual({ kind: "retry" });
    expect(retryReason(r)).toBe("mismatch");
  });

  it("does not use the pulse-rate difference for the risk", () => {
    expect(analyze({ hrLeft: 70, hrRight: 79, tempLeft: 32.4, tempRight: 32.4 })).toEqual({
      kind: "result",
      level: "low",
      score: 0,
    });
  });

  it("is low risk below 0.7 °C difference", () => {
    expect(analyze({ hrLeft: 72, hrRight: 73, tempLeft: 32.4, tempRight: 32.0 })).toMatchObject({
      level: "low",
    });
  });

  it("is medium risk from 0.7 to 1.0 °C difference [7]", () => {
    expect(analyze({ hrLeft: 72, hrRight: 73, tempLeft: 32.8, tempRight: 32.0 })).toMatchObject({
      level: "medium",
    });
  });

  it("is high risk above 1.0 °C difference [7]", () => {
    expect(analyze({ hrLeft: 72, hrRight: 74, tempLeft: 33, tempRight: 31.5 })).toMatchObject({
      level: "high",
    });
  });
});

describe("tempDiffScore", () => {
  it("puts the level boundaries at 30 (0.7 °C) and 60 (1.0 °C)", () => {
    expect(tempDiffScore(0)).toBe(0);
    expect(tempDiffScore(0.35)).toBe(15);
    expect(tempDiffScore(0.7)).toBe(30);
    expect(tempDiffScore(1.0)).toBe(60);
    expect(tempDiffScore(1.5)).toBe(80);
    expect(tempDiffScore(2)).toBe(100);
    expect(tempDiffScore(5)).toBe(100);
  });
});
