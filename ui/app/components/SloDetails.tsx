import React, { useEffect, useMemo, useState } from "react";
import type { Slo } from "@dynatrace-sdk/client-service-level-objectives";
import { Flex, Divider } from "@dynatrace/strato-components/layouts";
import { Heading, Paragraph, Text, Code } from "@dynatrace/strato-components/typography";
import { Chip, ProgressCircle } from "@dynatrace/strato-components/content";
import { Button } from "@dynatrace/strato-components/buttons";
import { FormField, Label, NumberInput, TextArea } from "@dynatrace/strato-components/forms";
import { showToast } from "@dynatrace/strato-components/notifications";
import { formatWindow, validateTargets, type CatalogueEntry } from "../catalogue/model";
import { getNote, isConflict, isForbidden, saveNote, saveSloEdit, type SloNote } from "../catalogue/api";

interface Props {
  entry: CatalogueEntry;
  onSaved: (slo: Slo) => void;
  onClose: () => void;
}

export function SloDetails({ entry, onSaved, onClose }: Props) {
  // Draft edits, reset whenever a different SLO (or a freshly saved version) is shown.
  const [targets, setTargets] = useState<(number | null)[]>([]);
  const [latency, setLatency] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTargets(entry.criteria.map((c) => c.target));
    setLatency(entry.latencyTargetMs ?? null);
  }, [entry]);

  const changedTargets = useMemo(() => {
    const out: Record<number, number> = {};
    targets.forEach((t, i) => {
      if (t !== null && t !== entry.criteria[i]?.target) out[i] = t;
    });
    return out;
  }, [targets, entry]);

  const latencyChanged = (latency ?? undefined) !== entry.latencyTargetMs;
  const dirty = Object.keys(changedTargets).length > 0 || latencyChanged;

  const validationError = useMemo(() => {
    if (targets.some((t) => t === null)) return "Every window needs a target.";
    if (latency !== null && (!Number.isInteger(latency) || latency <= 0)) {
      return "Latency target must be a whole number of milliseconds above 0.";
    }
    return validateTargets(entry.criteria.map((c, i) => ({ ...c, target: targets[i] ?? c.target })));
  }, [targets, latency, entry]);

  const save = async () => {
    setSaving(true);
    try {
      const saved = await saveSloEdit(entry.id, {
        targets: changedTargets,
        latencyTargetMs: latencyChanged ? latency : undefined,
      });
      onSaved(saved);
      showToast({ type: "success", title: "SLO updated", message: entry.name });
    } catch (e) {
      showToast({
        type: "critical",
        title: isConflict(e)
          ? "Someone else changed this SLO — reload and try again"
          : isForbidden(e)
            ? "You don't have permission to edit this SLO"
            : "Couldn't save SLO",
        message: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setTargets(entry.criteria.map((c) => c.target));
    setLatency(entry.latencyTargetMs ?? null);
  };

  return (
    <Flex flexDirection="column" gap={16} style={{ padding: 16 }}>
      <Flex justifyContent="space-between" alignItems="start" gap={8}>
        <Heading level={4} style={{ margin: 0, overflowWrap: "anywhere" }}>
          {entry.name}
        </Heading>
        <Button onClick={onClose} aria-label="Close details">
          Close
        </Button>
      </Flex>

      <Flex gap={4} flexWrap="wrap">
        {entry.appIds.length > 0 ? (
          entry.appIds.map((id) => (
            <Chip key={id} color="primary">
              {id}
            </Chip>
          ))
        ) : (
          <Chip color="warning">no app ID tag</Chip>
        )}
        {entry.otherTags.map((t) => (
          <Chip key={t}>{t}</Chip>
        ))}
      </Flex>

      {entry.description && <Paragraph>{entry.description}</Paragraph>}

      <Field label="SLI">
        <Code style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{entry.sliSummary}</Code>
      </Field>
      <Field label="SLO ID">
        <Code>{entry.id}</Code>
      </Field>

      <Divider />
      <Heading level={5} style={{ margin: 0 }}>
        Objectives
      </Heading>

      {entry.criteria.map((c, i) => (
        <FormField key={i}>
          <Label>
            Target % — {formatWindow(c)}
            {c.warning !== undefined ? ` (warning ${c.warning}%)` : ""}
          </Label>
          <NumberInput
            value={targets[i] ?? null}
            onChange={(v) => setTargets((prev) => prev.map((t, j) => (j === i ? v : t)))}
            min={0}
            max={100}
            step={0.01}
          />
        </FormField>
      ))}

      <FormField>
        <Label>Latency target (ms)</Label>
        <NumberInput value={latency} onChange={setLatency} min={1} step={1} placeholder="Not set" />
      </FormField>

      {validationError && dirty && <Text style={{ color: "var(--dt-colors-text-critical-default, #c4233b)" }}>{validationError}</Text>}

      <Flex gap={8}>
        <Button variant="emphasized" color="primary" onClick={save} disabled={!dirty || !!validationError || saving}>
          {saving ? "Saving…" : "Save changes"}
        </Button>
        <Button onClick={reset} disabled={!dirty || saving}>
          Reset
        </Button>
      </Flex>

      <Divider />
      <Notes sloId={entry.id} />
    </Flex>
  );
}

function Notes({ sloId }: { sloId: string }) {
  const [note, setNote] = useState<SloNote>();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setNote(undefined);
    getNote(sloId)
      .then((n) => {
        if (cancelled) return;
        setNote(n);
        setDraft(n.text);
      })
      .catch(() => !cancelled && setNote({ text: "" }));
    return () => {
      cancelled = true;
    };
  }, [sloId]);

  const save = async () => {
    setSaving(true);
    try {
      await saveNote(sloId, draft);
      setNote(await getNote(sloId));
      showToast({ type: "success", title: "Note saved" });
    } catch (e) {
      showToast({ type: "critical", title: "Couldn't save note", message: String(e) });
    } finally {
      setSaving(false);
    }
  };

  if (!note) return <ProgressCircle size="small" aria-label="Loading notes" />;

  return (
    <Flex flexDirection="column" gap={8}>
      <FormField>
        <Label>Notes (shared with everyone using this app)</Label>
        <TextArea value={draft} onChange={(v) => setDraft(v)} rows={6} resize="vertical" placeholder="Context, owners, runbook links…" />
      </FormField>
      {note.lastModifiedTime && (
        <Text style={{ fontSize: 12, opacity: 0.7 }}>
          Last edited {new Date(note.lastModifiedTime).toLocaleString()}
          {note.lastModifiedBy ? ` by ${note.lastModifiedBy}` : ""}
        </Text>
      )}
      <div>
        <Button onClick={save} disabled={saving || draft === note.text}>
          {saving ? "Saving…" : "Save note"}
        </Button>
      </div>
    </Flex>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Flex flexDirection="column" gap={4}>
      <Text style={{ fontSize: 12, opacity: 0.7 }}>{label}</Text>
      {children}
    </Flex>
  );
}
