import { serviceLevelObjectivesClient, type Slo } from "@dynatrace-sdk/client-service-level-objectives";
import { stateClient } from "@dynatrace-sdk/client-state";
import { toConfig, withLatencyTag } from "./model";

/** All SLOs, following page keys. Filtering happens client-side so the app ID list is complete. */
export async function fetchAllSlos(signal?: AbortSignal): Promise<Slo[]> {
  const out: Slo[] = [];
  let pageKey: string | undefined;
  do {
    const page = await serviceLevelObjectivesClient.getSlos(
      pageKey ? { pageKey, abortSignal: signal } : { pageSize: 500, sort: "name", abortSignal: signal },
    );
    out.push(...page.slos);
    pageKey = page.nextPageKey ?? undefined;
  } while (pageKey);
  return out;
}

export interface SloEdit {
  /** New target per criterion index; omitted indexes stay unchanged. */
  targets?: Record<number, number>;
  /** `null` removes the latency tag. */
  latencyTargetMs?: number | null;
}

/**
 * Re-reads the SLO so the write carries its latest version (optimistic locking),
 * applies only the edited fields and returns the saved SLO.
 */
export async function saveSloEdit(id: string, edit: SloEdit): Promise<Slo> {
  const current = await serviceLevelObjectivesClient.getSloById({ id });
  const body = toConfig(current);

  if (edit.targets) {
    body.criteria = body.criteria.map((c, i) =>
      edit.targets![i] !== undefined ? { ...c, target: edit.targets![i] } : c,
    );
  }
  if (edit.latencyTargetMs !== undefined) {
    body.tags = withLatencyTag(body.tags, edit.latencyTargetMs ?? undefined);
  }

  await serviceLevelObjectivesClient.updateSlo({ id, optimisticLockingVersion: current.version, body });
  return serviceLevelObjectivesClient.getSloById({ id });
}

export const isConflict = (e: unknown) => !!(e as { isConflict?: boolean })?.isConflict;
export const isForbidden = (e: unknown) => !!(e as { isForbidden?: boolean })?.isForbidden;

// ---- Notes (shared across all users of the app, stored in app state) -------

const noteKey = (sloId: string) => `slo-note:${sloId}`;

export interface SloNote {
  text: string;
  lastModifiedBy?: string;
  lastModifiedTime?: Date;
}

export async function getNote(sloId: string): Promise<SloNote> {
  try {
    const s = await stateClient.getAppState({ key: noteKey(sloId) });
    return {
      text: s.value,
      lastModifiedBy: s.modificationInfo?.lastModifiedBy,
      lastModifiedTime: s.modificationInfo?.lastModifiedTime,
    };
  } catch (e) {
    if ((e as { isNotFound?: boolean })?.isNotFound) return { text: "" };
    throw e;
  }
}

export async function saveNote(sloId: string, text: string): Promise<void> {
  if (text.trim() === "") {
    try {
      await stateClient.deleteAppState({ key: noteKey(sloId) });
    } catch (e) {
      if (!(e as { isNotFound?: boolean })?.isNotFound) throw e;
    }
    return;
  }
  await stateClient.setAppState({ key: noteKey(sloId), body: { value: text } });
}

// ---- Saved app ID groups (shared) -----------------------------------------

const GROUPS_KEY = "appid-groups";
export type AppIdGroups = Record<string, string[]>;

export async function getGroups(): Promise<AppIdGroups> {
  try {
    const s = await stateClient.getAppState({ key: GROUPS_KEY });
    return JSON.parse(s.value) as AppIdGroups;
  } catch (e) {
    if ((e as { isNotFound?: boolean })?.isNotFound) return {};
    throw e;
  }
}

export async function saveGroups(groups: AppIdGroups): Promise<void> {
  await stateClient.setAppState({ key: GROUPS_KEY, body: { value: JSON.stringify(groups) } });
}
