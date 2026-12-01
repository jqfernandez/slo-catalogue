import React, { useMemo, useState } from "react";
import { Page, AppHeader, Flex } from "@dynatrace/strato-components/layouts";
import { Button } from "@dynatrace/strato-components/buttons";
import { EmptyState, ProgressCircle } from "@dynatrace/strato-components/content";
import { Text } from "@dynatrace/strato-components/typography";
import { CatalogueFilters } from "./components/CatalogueFilters";
import { SloTile } from "./components/SloTile";
import { SloDetails } from "./components/SloDetails";
import { filterEntries, useCatalogue } from "./catalogue/useCatalogue";

export function App() {
  const { entries, allAppIds, loading, error, reload, replace } = useCatalogue();
  const [appIds, setAppIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const visible = useMemo(() => filterEntries(entries, appIds, search), [entries, appIds, search]);
  const selected = useMemo(() => entries.find((e) => e.id === selectedId), [entries, selectedId]);

  return (
    <Page>
      <Page.Header>
        <AppHeader>
          <AppHeader.NavItems>
            <AppHeader.AppNavLink href="#" />
          </AppHeader.NavItems>
        </AppHeader>
      </Page.Header>

      <Page.Main>
        <Flex flexDirection="column" gap={16} style={{ padding: 16 }}>
          <CatalogueFilters
            allAppIds={allAppIds}
            selectedAppIds={appIds}
            onSelectedAppIdsChange={setAppIds}
            search={search}
            onSearchChange={setSearch}
          />

          <Flex justifyContent="space-between" alignItems="center">
            <Text>
              {loading ? "Loading SLOs…" : `${visible.length} of ${entries.length} SLOs`}
            </Text>
            <Button onClick={reload} disabled={loading}>
              Refresh
            </Button>
          </Flex>

          {error ? (
            <EmptyState>
              <EmptyState.Title>Couldn't load SLOs</EmptyState.Title>
              <EmptyState.Details>{error}</EmptyState.Details>
              <EmptyState.Actions>
                <Button onClick={reload}>Try again</Button>
              </EmptyState.Actions>
            </EmptyState>
          ) : loading && entries.length === 0 ? (
            <Flex justifyContent="center" style={{ padding: 32 }}>
              <ProgressCircle aria-label="Loading SLOs" />
            </Flex>
          ) : visible.length === 0 ? (
            <EmptyState>
              <EmptyState.Title>No SLOs match</EmptyState.Title>
              <EmptyState.Details>Try clearing the app ID filter or search.</EmptyState.Details>
            </EmptyState>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                gap: 16,
              }}
            >
              {visible.map((e) => (
                <SloTile
                  key={e.id}
                  entry={e}
                  selected={e.id === selectedId}
                  onSelect={(id) => setSelectedId((cur) => (cur === id ? null : id))}
                />
              ))}
            </div>
          )}
        </Flex>
      </Page.Main>

      <Page.DetailView
        dismissed={!selected}
        onDismissChange={(dismissed) => dismissed && setSelectedId(null)}
        preferredWidth={420}
        resizable
      >
        {selected && (
          <SloDetails
            entry={selected}
            onSaved={(slo) => replace(slo)}
            onClose={() => setSelectedId(null)}
          />
        )}
      </Page.DetailView>
    </Page>
  );
}
