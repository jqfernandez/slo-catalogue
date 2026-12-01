import { describe, expect, it } from "vitest";
import type { Slo } from "@dynatrace-sdk/client-service-level-objectives";
import { toEntry } from "./model";
import { filterEntries, UNASSIGNED } from "./useCatalogue";

const mk = (id: string, name: string, tags: string[]): Slo => ({
  id,
  version: "1",
  name,
  customSli: { indicator: "x" },
  criteria: [{ timeframeFrom: "now-7d", target: 99 }],
  tags,
});

const entries = [
  mk("1", "Checkout latency", ["appid:checkout"]),
  mk("2", "Billing errors", ["appid:billing"]),
  mk("3", "Shared gateway", ["appid:checkout", "appid:billing"]),
  mk("4", "Orphan", []),
].map(toEntry);

const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe("filterEntries", () => {
  it("returns everything with no filters", () => {
    expect(ids(filterEntries(entries, [], ""))).toEqual(["1", "2", "3", "4"]);
  });

  it("filters by one app ID", () => {
    expect(ids(filterEntries(entries, ["billing"], ""))).toEqual(["2", "3"]);
  });

  it("filters by a group of app IDs (any match)", () => {
    expect(ids(filterEntries(entries, ["billing", "checkout"], ""))).toEqual(["1", "2", "3"]);
  });

  it("can select SLOs without an app ID", () => {
    expect(ids(filterEntries(entries, [UNASSIGNED], ""))).toEqual(["4"]);
  });

  it("combines app ID filter with case-insensitive search", () => {
    expect(ids(filterEntries(entries, ["checkout"], "GATEWAY"))).toEqual(["3"]);
  });

  it("search also matches app IDs", () => {
    expect(ids(filterEntries(entries, [], "bill"))).toEqual(["2", "3"]);
  });
});
