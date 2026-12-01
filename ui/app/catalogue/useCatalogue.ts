import { useCallback, useEffect, useMemo, useState } from "react";
import type { Slo } from "@dynatrace-sdk/client-service-level-objectives";
import { fetchAllSlos } from "./api";
import { toEntry, type CatalogueEntry } from "./model";

export const UNASSIGNED = "(no app ID)";

export function useCatalogue() {
  const [slos, setSlos] = useState<Slo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const load = useCallback((signal?: AbortSignal) => {
    setLoading(true);
    setError(undefined);
    fetchAllSlos(signal)
      .then(setSlos)
      .catch((e: unknown) => {
        if (!signal?.aborted) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }, []);

  useEffect(() => {
    const ac = new AbortController();
    load(ac.signal);
    return () => ac.abort();
  }, [load]);

  const entries = useMemo(() => slos.map(toEntry), [slos]);

  const allAppIds = useMemo(() => {
    const ids = new Set<string>();
    let unassigned = false;
    for (const e of entries) {
      if (e.appIds.length === 0) unassigned = true;
      e.appIds.forEach((id) => ids.add(id));
    }
    const sorted = [...ids].sort((a, b) => a.localeCompare(b));
    return unassigned ? [...sorted, UNASSIGNED] : sorted;
  }, [entries]);

  /** Swap one SLO in place after a save, without refetching everything. */
  const replace = useCallback((slo: Slo) => {
    setSlos((prev) => prev.map((s) => (s.id === slo.id ? slo : s)));
  }, []);

  return { entries, allAppIds, loading, error, reload: () => load(), replace };
}

export function filterEntries(entries: CatalogueEntry[], appIds: string[], search: string): CatalogueEntry[] {
  const q = search.trim().toLowerCase();
  const wanted = new Set(appIds);
  return entries.filter((e) => {
    if (wanted.size > 0) {
      const match = e.appIds.length === 0 ? wanted.has(UNASSIGNED) : e.appIds.some((id) => wanted.has(id));
      if (!match) return false;
    }
    return q === "" || e.name.toLowerCase().includes(q) || e.appIds.some((id) => id.toLowerCase().includes(q));
  });
}
