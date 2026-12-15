import { newId } from "./ids";
import type { CadDocument } from "./types";
import { updateEntity } from "./document";

export function groupMemberIds(
  doc: CadDocument,
  groupId: string,
): string[] {
  return doc.entityOrder.filter((id) => doc.entities[id]?.groupId === groupId);
}

/** Expand each id to its full flat group (or itself if ungrouped). */
export function expandSelectionToGroups(
  doc: CadDocument,
  ids: string[],
): string[] {
  const out = new Set<string>();
  for (const id of ids) {
    const e = doc.entities[id];
    if (!e) continue;
    if (e.groupId) {
      for (const mid of groupMemberIds(doc, e.groupId)) out.add(mid);
    } else {
      out.add(id);
    }
  }
  return [...out];
}

export function assignGroup(
  doc: CadDocument,
  ids: string[],
  groupId: string,
): CadDocument {
  let next = doc;
  for (const id of ids) {
    const e = next.entities[id];
    if (!e) continue;
    next = updateEntity(next, { ...e, groupId });
  }
  return next;
}

export function clearGroup(doc: CadDocument, ids: string[]): CadDocument {
  let next = doc;
  for (const id of ids) {
    const e = next.entities[id];
    if (!e || !e.groupId) continue;
    const cleared = { ...e };
    delete cleared.groupId;
    next = updateEntity(next, cleared);
  }
  return next;
}

export function newGroupId(): string {
  return newId("grp");
}
