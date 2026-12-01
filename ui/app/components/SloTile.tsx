import React from "react";
import { Surface, Flex } from "@dynatrace/strato-components/layouts";
import { Heading, Text } from "@dynatrace/strato-components/typography";
import { Chip } from "@dynatrace/strato-components/content";
import type { CatalogueEntry } from "../catalogue/model";

interface Props {
  entry: CatalogueEntry;
  selected: boolean;
  onSelect: (id: string) => void;
}

export function SloTile({ entry, selected, onSelect }: Props) {
  return (
    <Surface
      as="button"
      type="button"
      elevation="raised"
      selected={selected}
      aria-pressed={selected}
      onClick={() => onSelect(entry.id)}
      style={{ textAlign: "left", width: "100%", cursor: "pointer", padding: 16 }}
    >
      <Flex flexDirection="column" gap={12}>
        <Heading level={5} style={{ margin: 0, overflowWrap: "anywhere" }}>
          {entry.name}
        </Heading>

        <Flex gap={4} flexWrap="wrap">
          {entry.appIds.length > 0 ? (
            entry.appIds.map((id) => (
              <Chip key={id} color="primary">
                {id}
              </Chip>
            ))
          ) : (
            <Chip color="warning">no app ID</Chip>
          )}
        </Flex>

        <Flex gap={16} justifyContent="space-between">
          <Stat label="Target" value={entry.targetPct !== undefined ? `${entry.targetPct}%` : "—"} />
          <Stat label="Window" value={entry.window ?? "—"} />
          <Stat label="Latency" value={entry.latencyTargetMs !== undefined ? `${entry.latencyTargetMs} ms` : "—"} />
        </Flex>
      </Flex>
    </Surface>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <Flex flexDirection="column" gap={2}>
      <Text style={{ fontSize: 12, opacity: 0.7 }}>{label}</Text>
      <Text style={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{value}</Text>
    </Flex>
  );
}
