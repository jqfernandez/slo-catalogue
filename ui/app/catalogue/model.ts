import type { Criteria, Slo, SloConfig } from "@dynatrace-sdk/client-service-level-objectives";

/**
 * Catalogue conventions. Dynatrace SLOs have no native "app ID" or
 * "latency target" fields, so both live as key:value tags on the SLO itself,
 * which keeps them visible in the SLO app, the API and Grail.
 */
export const APP_ID_TAG = "appid";
export const LATENCY_TAG = "latency-target-ms";

export interface CatalogueEntry {
  id: string;
  name: string;
  description?: string;
  appIds: string[];
  criteria: Criteria[];
  /** First criterion: what the tile shows. */
  targetPct?: number;
  window?: string;
  latencyTargetMs?: number;
  /** Tags other than the catalogue conventions above. */
  otherTags: string[];
  sliSummary: string;
  raw: Slo;
}

/** Splits `key:value` on the first unescaped colon; `key\:x` stays a plain tag. */
export function parseTag(tag: string): { key: string; value?: string } {
  for (let i = 0; i < tag.length; i++) {
    if (tag[i] === "\\") {
      i++;
      continue;
    }
    if (tag[i] === ":") {
      return { key: unescape(tag.slice(0, i)), value: unescape(tag.slice(i + 1)) };
    }
  }
  return { key: unescape(tag) };
}

const unescape = (s: string) => s.replace(/\\:/g, ":").trim();
const escape = (s: string) => s.replace(/:/g, "\\:");

export function makeTag(key: string, value: string): string {
  return `${escape(key)}:${escape(value)}`;
}

const UNIT_NAMES: Record<string, string> = {
  s: "second",
  m: "minute",
  h: "hour",
  d: "day",
  w: "week",
  M: "month",
  y: "year",
};

/** `now-30d` → "30 days"; anything else is shown as written. */
export function formatWindow(c: Pick<Criteria, "timeframeFrom" | "timeframeTo">): string {
  const to = c.timeframeTo ?? "now";
  const m = /^now-(\d+)([smhdwMy])$/.exec(c.timeframeFrom.trim());
  if (m && to === "now") {
    const n = Number(m[1]);
    const unit = UNIT_NAMES[m[2]];
    return `${n} ${unit}${n === 1 ? "" : "s"}`;
  }
  return to === "now" ? `${c.timeframeFrom} → now` : `${c.timeframeFrom} → ${to}`;
}

export function toEntry(slo: Slo): CatalogueEntry {
  const appIds: string[] = [];
  const otherTags: string[] = [];
  let latencyTargetMs: number | undefined;

  for (const tag of slo.tags ?? []) {
    const { key, value } = parseTag(tag);
    const k = key.toLowerCase();
    if (k === APP_ID_TAG && value) {
      appIds.push(value);
    } else if (k === LATENCY_TAG && value !== undefined && value !== "" && Number.isFinite(Number(value))) {
      latencyTargetMs = Number(value);
    } else {
      otherTags.push(tag);
    }
  }

  const primary = slo.criteria[0];
  return {
    id: slo.id,
    name: slo.name,
    description: slo.description,
    appIds,
    criteria: slo.criteria,
    targetPct: primary?.target,
    window: primary ? formatWindow(primary) : undefined,
    latencyTargetMs,
    otherTags,
    sliSummary: slo.sliReference
      ? `Template ${slo.sliReference.templateId}`
      : slo.customSli?.indicator ?? "—",
    raw: slo,
  };
}

/** Body for PUT: only SloConfig fields (id/version must not be sent back). */
export function toConfig(slo: Slo): SloConfig {
  const { name, description, sliReference, customSli, criteria, tags, externalId } = slo;
  return { name, description, sliReference, customSli, criteria, tags, externalId };
}

/** Replaces (or removes, when `ms` is undefined) the latency tag. */
export function withLatencyTag(tags: string[] | undefined, ms: number | undefined): string[] {
  const kept = (tags ?? []).filter((t) => parseTag(t).key.toLowerCase() !== LATENCY_TAG);
  return ms === undefined ? kept : [...kept, makeTag(LATENCY_TAG, String(ms))];
}

/** Returns an error message, or undefined if the targets are valid. */
export function validateTargets(criteria: Criteria[]): string | undefined {
  for (const c of criteria) {
    if (!Number.isFinite(c.target) || c.target <= 0 || c.target > 100) {
      return "Target must be between 0 and 100.";
    }
    if (c.warning !== undefined && c.warning <= c.target) {
      return `Target ${c.target}% must be below the warning threshold (${c.warning}%) for ${formatWindow(c)}.`;
    }
  }
  return undefined;
}
