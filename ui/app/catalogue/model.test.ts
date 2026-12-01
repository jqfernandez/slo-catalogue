import { describe, expect, it } from "vitest";
import type { Slo } from "@dynatrace-sdk/client-service-level-objectives";
import {
  formatWindow,
  makeTag,
  parseTag,
  toConfig,
  toEntry,
  validateTargets,
  withLatencyTag,
} from "./model";

const slo = (over: Partial<Slo> = {}): Slo => ({
  id: "slo-1",
  version: "v1",
  name: "Checkout availability",
  customSli: { indicator: "timeseries sli=avg(x)" },
  criteria: [{ timeframeFrom: "now-30d", target: 99.5, warning: 99.8 }],
  tags: ["appid:checkout", "latency-target-ms:300", "team:payments"],
  ...over,
});

describe("parseTag / makeTag", () => {
  it("splits key and value on the first colon", () => {
    expect(parseTag("appid:checkout")).toEqual({ key: "appid", value: "checkout" });
    expect(parseTag("url:https://x")).toEqual({ key: "url", value: "https://x" });
  });

  it("treats a tag without a colon as key only", () => {
    expect(parseTag("critical")).toEqual({ key: "critical" });
  });

  it("honours escaped colons", () => {
    expect(parseTag("a\\:b")).toEqual({ key: "a:b" });
    expect(parseTag("k:v\\:1")).toEqual({ key: "k", value: "v:1" });
  });

  it("round-trips through makeTag", () => {
    expect(parseTag(makeTag("a:b", "c:d"))).toEqual({ key: "a:b", value: "c:d" });
  });
});

describe("formatWindow", () => {
  it("formats rolling windows", () => {
    expect(formatWindow({ timeframeFrom: "now-30d" })).toBe("30 days");
    expect(formatWindow({ timeframeFrom: "now-1w", timeframeTo: "now" })).toBe("1 week");
    expect(formatWindow({ timeframeFrom: "now-1M" })).toBe("1 month");
  });

  it("falls back to the raw expression", () => {
    expect(formatWindow({ timeframeFrom: "now-1M@M" })).toBe("now-1M@M → now");
    expect(formatWindow({ timeframeFrom: "2026-01-01", timeframeTo: "2026-02-01" })).toBe(
      "2026-01-01 → 2026-02-01",
    );
  });
});

describe("toEntry", () => {
  it("extracts app IDs, latency, target and window", () => {
    const e = toEntry(slo());
    expect(e.appIds).toEqual(["checkout"]);
    expect(e.latencyTargetMs).toBe(300);
    expect(e.targetPct).toBe(99.5);
    expect(e.window).toBe("30 days");
    expect(e.otherTags).toEqual(["team:payments"]);
  });

  it("supports several app IDs and case-insensitive keys", () => {
    const e = toEntry(slo({ tags: ["AppId:a", "appid:b"] }));
    expect(e.appIds).toEqual(["a", "b"]);
  });

  it("ignores a non-numeric latency tag", () => {
    const e = toEntry(slo({ tags: ["latency-target-ms:fast"] }));
    expect(e.latencyTargetMs).toBeUndefined();
    expect(e.otherTags).toEqual(["latency-target-ms:fast"]);
  });

  it("handles SLOs without tags or criteria", () => {
    const e = toEntry(slo({ tags: undefined, criteria: [] }));
    expect(e.appIds).toEqual([]);
    expect(e.targetPct).toBeUndefined();
    expect(e.window).toBeUndefined();
  });
});

describe("toConfig", () => {
  it("drops id and version for the PUT body", () => {
    const body = toConfig(slo()) as unknown as Record<string, unknown>;
    expect(body.id).toBeUndefined();
    expect(body.version).toBeUndefined();
    expect(body.name).toBe("Checkout availability");
  });
});

describe("withLatencyTag", () => {
  it("replaces an existing latency tag", () => {
    expect(withLatencyTag(["appid:a", "latency-target-ms:300"], 250)).toEqual([
      "appid:a",
      "latency-target-ms:250",
    ]);
  });

  it("removes it when undefined", () => {
    expect(withLatencyTag(["appid:a", "latency-target-ms:300"], undefined)).toEqual(["appid:a"]);
  });

  it("adds it when missing", () => {
    expect(withLatencyTag(undefined, 100)).toEqual(["latency-target-ms:100"]);
  });
});

describe("validateTargets", () => {
  it("accepts a target below the warning threshold", () => {
    expect(validateTargets([{ timeframeFrom: "now-7d", target: 99, warning: 99.5 }])).toBeUndefined();
  });

  it("rejects targets out of range", () => {
    expect(validateTargets([{ timeframeFrom: "now-7d", target: 0 }])).toMatch(/between/);
    expect(validateTargets([{ timeframeFrom: "now-7d", target: 100.1 }])).toMatch(/between/);
  });

  it("rejects a target at or above the warning threshold", () => {
    expect(validateTargets([{ timeframeFrom: "now-7d", target: 99.5, warning: 99.5 }])).toMatch(/warning/);
  });
});
