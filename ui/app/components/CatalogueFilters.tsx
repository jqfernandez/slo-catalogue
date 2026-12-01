import React, { useEffect, useState } from "react";
import { Flex } from "@dynatrace/strato-components/layouts";
import { Select, SearchInput, TextInput } from "@dynatrace/strato-components/forms";
import { Button } from "@dynatrace/strato-components/buttons";
import { showToast } from "@dynatrace/strato-components/notifications";
import { getGroups, saveGroups, type AppIdGroups } from "../catalogue/api";

interface Props {
  allAppIds: string[];
  selectedAppIds: string[];
  onSelectedAppIdsChange: (ids: string[]) => void;
  search: string;
  onSearchChange: (q: string) => void;
}

/**
 * App ID multi-select, name search, and shared "groups" (named sets of app IDs,
 * e.g. everything a team owns) stored in app state so everyone sees the same groups.
 */
export function CatalogueFilters(props: Props) {
  const { allAppIds, selectedAppIds, onSelectedAppIdsChange, search, onSearchChange } = props;
  const [groups, setGroups] = useState<AppIdGroups>({});
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState("");

  useEffect(() => {
    getGroups()
      .then(setGroups)
      .catch(() => showToast({ type: "warning", title: "Couldn't load saved app ID groups" }));
  }, []);

  const pickGroup = (name: string | null) => {
    setActiveGroup(name);
    if (name && groups[name]) onSelectedAppIdsChange(groups[name]);
  };

  const persist = async (next: AppIdGroups, okTitle: string) => {
    try {
      await saveGroups(next);
      setGroups(next);
      showToast({ type: "success", title: okTitle });
    } catch (e) {
      showToast({ type: "critical", title: "Couldn't save groups", message: String(e) });
    }
  };

  const saveGroup = async () => {
    const name = newGroupName.trim();
    if (!name || selectedAppIds.length === 0) return;
    await persist({ ...groups, [name]: selectedAppIds }, `Saved group "${name}"`);
    setActiveGroup(name);
    setNewGroupName("");
  };

  const deleteGroup = async () => {
    if (!activeGroup) return;
    const { [activeGroup]: _removed, ...rest } = groups;
    await persist(rest, `Deleted group "${activeGroup}"`);
    setActiveGroup(null);
  };

  return (
    <Flex gap={8} flexWrap="wrap" alignItems="end">
      <div style={{ minWidth: 220, flex: "1 1 220px" }}>
        <SearchInput value={search} onChange={onSearchChange} placeholder="Search SLO name or app ID" />
      </div>

      <div style={{ minWidth: 240, flex: "1 1 240px" }}>
        <Select<string, true>
          multiple
          clearable
          value={selectedAppIds}
          onChange={(v) => {
            setActiveGroup(null);
            onSelectedAppIdsChange(v ?? []);
          }}
          aria-label="Filter by app ID"
        >
          <Select.Trigger placeholder="All app IDs" />
          <Select.Content>
            <Select.Filter />
            {allAppIds.map((id) => (
              <Select.Option key={id} value={id}>
                {id}
              </Select.Option>
            ))}
          </Select.Content>
        </Select>
      </div>

      <div style={{ minWidth: 200, flex: "0 1 200px" }}>
        <Select<string>
          clearable
          value={activeGroup}
          onChange={(v) => pickGroup(v ?? null)}
          aria-label="App ID group"
        >
          <Select.Trigger placeholder="App ID group" />
          <Select.Content>
            {Object.keys(groups)
              .sort()
              .map((g) => (
                <Select.Option key={g} value={g}>
                  {g} ({groups[g].length})
                </Select.Option>
              ))}
          </Select.Content>
        </Select>
      </div>

      {activeGroup && (
        <Button variant="default" color="critical" onClick={deleteGroup}>
          Delete group
        </Button>
      )}

      {selectedAppIds.length > 0 && !activeGroup && (
        <Flex gap={4}>
          <TextInput
            value={newGroupName}
            onChange={(v) => setNewGroupName(v)}
            placeholder="Save selection as group…"
            aria-label="New group name"
          />
          <Button variant="emphasized" disabled={!newGroupName.trim()} onClick={saveGroup}>
            Save
          </Button>
        </Flex>
      )}
    </Flex>
  );
}
