import type { LucideIcon } from "lucide-react";
import {
  ChevronDown,
  ChevronUp,
  Command,
  Eye,
  EyeOff,
  Layers,
  Lock,
  PanelLeftClose,
  Plus,
  Printer,
  Redo2,
  Save,
  Share2,
  SkipForward,
  SquareDashed,
  Trash2,
  Undo2,
  UnfoldVertical,
  Unlock,
} from "lucide-react";
import type { CadMessages } from "../../i18n/messages";
import type { ToolId } from "../../domain/types";
import {
  TOOL_CATALOG,
  type SubToolId,
  type ToolDef,
} from "../../tools/catalog";

/** Help reference groups (catalog groups plus split 3D + chrome extras). */
export type HelpRefGroupId =
  | "navigate"
  | "draw"
  | "modify"
  | "boolean"
  | "constraint"
  | "solid"
  | "boolean3d"
  | "view"
  | "layers"
  | "appbar";

export type HelpRefKind = "tool" | "subtool" | "ui";

export type HelpRefEntry = {
  id: string;
  group: HelpRefGroupId;
  kind: HelpRefKind;
  icon: LucideIcon;
  toolId?: ToolId;
  subtoolId?: SubToolId;
  labelKey?: string;
  descriptionKey?: string;
  shortcut?: string;
};

export type HelpTreeSection = {
  id: "document" | "layers" | "history" | "bodies";
  titleKey: string;
  bodyKey: string;
};

export type HelpTreeAction = {
  id: "reorder" | "delete" | "rollback" | "suppress";
  icon: LucideIcon;
  extraIcon?: LucideIcon;
  titleKey: string;
  bodyKey: string;
};

/** 3D boolean tools live in catalog group `solid` but Help lists them separately. */
export const SOLID_BOOLEAN_TOOL_IDS: ReadonlySet<ToolId> = new Set([
  "cut",
  "fuse",
  "common",
  "fuseAll",
]);

const TOOL_SHORTCUTS: Partial<Record<ToolId, string>> = {
  select: "V",
  pan: "H",
  line: "L",
  rect: "R",
  circle: "C",
  arc: "A",
  polyline: "P",
  spline: "S",
  text: "N",
  dimension: "D",
  move: "M",
  mirror: "I",
  offset: "O",
  trim: "T",
  extend: "X",
};

export const HELP_GROUP_LABEL_KEYS: Record<HelpRefGroupId | "all", string> = {
  all: "helpGroupAll",
  navigate: "helpGroupNavigate",
  draw: "helpGroupDraw",
  modify: "helpGroupModify",
  boolean: "helpGroupBoolean",
  constraint: "helpGroupConstraint",
  solid: "helpGroupSolid",
  boolean3d: "helpGroupBoolean3d",
  view: "helpGroupView",
  layers: "helpGroupLayers",
  appbar: "helpGroupAppBar",
};

export const HELP_REF_GROUP_ORDER: Array<HelpRefGroupId | "all"> = [
  "all",
  "navigate",
  "draw",
  "modify",
  "boolean",
  "constraint",
  "solid",
  "boolean3d",
  "view",
  "layers",
  "appbar",
];

export const HELP_TREE_SECTIONS: HelpTreeSection[] = [
  {
    id: "document",
    titleKey: "helpTreeDocumentTitle",
    bodyKey: "helpTreeDocumentBody",
  },
  {
    id: "layers",
    titleKey: "helpTreeLayersTitle",
    bodyKey: "helpTreeLayersBody",
  },
  {
    id: "history",
    titleKey: "helpTreeHistoryTitle",
    bodyKey: "helpTreeHistoryBody",
  },
  {
    id: "bodies",
    titleKey: "helpTreeBodiesTitle",
    bodyKey: "helpTreeBodiesBody",
  },
];

export const HELP_TREE_ACTIONS: HelpTreeAction[] = [
  {
    id: "reorder",
    icon: ChevronUp,
    extraIcon: ChevronDown,
    titleKey: "helpActionReorder",
    bodyKey: "helpActionReorderHint",
  },
  {
    id: "delete",
    icon: Trash2,
    titleKey: "helpActionDelete",
    bodyKey: "helpActionDeleteHint",
  },
  {
    id: "rollback",
    icon: SkipForward,
    titleKey: "helpActionRollback",
    bodyKey: "helpActionRollbackHint",
  },
  {
    id: "suppress",
    icon: UnfoldVertical,
    titleKey: "helpActionSuppress",
    bodyKey: "helpActionSuppressHint",
  },
];

const VIEW_TOOL_IDS: ReadonlySet<ToolId> = new Set([
  "sectionSlice",
  "explodedView",
]);

function helpGroupForTool(tool: ToolDef): HelpRefGroupId {
  if (VIEW_TOOL_IDS.has(tool.id)) return "view";
  if (tool.group === "solid") {
    return SOLID_BOOLEAN_TOOL_IDS.has(tool.id) ? "boolean3d" : "solid";
  }
  return tool.group as HelpRefGroupId;
}

function toolEntries(): HelpRefEntry[] {
  const entries: HelpRefEntry[] = [];
  for (const tool of TOOL_CATALOG) {
    const group = helpGroupForTool(tool);
    entries.push({
      id: tool.id,
      group,
      kind: "tool",
      icon: tool.icon,
      toolId: tool.id,
      shortcut: TOOL_SHORTCUTS[tool.id],
    });
    for (const sub of tool.subtools ?? []) {
      entries.push({
        id: sub.id,
        group,
        kind: "subtool",
        icon: sub.icon,
        toolId: tool.id,
        subtoolId: sub.id,
      });
    }
  }
  return entries;
}

const LAYER_ENTRIES: HelpRefEntry[] = [
  {
    id: "add-layer",
    group: "layers",
    kind: "ui",
    icon: Plus,
    labelKey: "addLayer",
    descriptionKey: "helpAddLayerHint",
  },
  {
    id: "layer-visibility",
    group: "layers",
    kind: "ui",
    icon: Eye,
    labelKey: "layerVisibility",
    descriptionKey: "helpLayerVisMenuHint",
  },
  {
    id: "layer-vis-show",
    group: "layers",
    kind: "ui",
    icon: Eye,
    labelKey: "layerVisShow",
    descriptionKey: "layerVisShow",
  },
  {
    id: "layer-vis-hide-content",
    group: "layers",
    kind: "ui",
    icon: EyeOff,
    labelKey: "layerVisHideLayerAndContent",
    descriptionKey: "layerVisHideLayerAndContentHint",
  },
  {
    id: "layer-vis-hide-plane",
    group: "layers",
    kind: "ui",
    icon: SquareDashed,
    labelKey: "layerVisHideLayerOnly",
    descriptionKey: "layerVisHideLayerOnlyHint",
  },
  {
    id: "layer-vis-isolate",
    group: "layers",
    kind: "ui",
    icon: Eye,
    labelKey: "layerVisShowOnlyThis",
    descriptionKey: "layerVisShowOnlyThis",
  },
  {
    id: "layer-vis-show-all",
    group: "layers",
    kind: "ui",
    icon: Layers,
    labelKey: "layerVisShowAll",
    descriptionKey: "layerVisShowAll",
  },
  {
    id: "lock-layer",
    group: "layers",
    kind: "ui",
    icon: Lock,
    labelKey: "helpLockLayer",
    descriptionKey: "helpLockLayerHint",
  },
  {
    id: "unlock-layer",
    group: "layers",
    kind: "ui",
    icon: Unlock,
    labelKey: "helpUnlockLayer",
    descriptionKey: "helpUnlockLayerHint",
  },
  {
    id: "hide-layers-rail",
    group: "layers",
    kind: "ui",
    icon: PanelLeftClose,
    labelKey: "hideLayers",
    descriptionKey: "hideLayers",
  },
];

const APP_BAR_ENTRIES: HelpRefEntry[] = [
  {
    id: "save",
    group: "appbar",
    kind: "ui",
    icon: Save,
    labelKey: "save",
    descriptionKey: "helpSaveHint",
  },
  {
    id: "share",
    group: "appbar",
    kind: "ui",
    icon: Share2,
    labelKey: "share",
    descriptionKey: "helpShareHint",
  },
  {
    id: "print",
    group: "appbar",
    kind: "ui",
    icon: Printer,
    labelKey: "print",
    descriptionKey: "helpPrintHint",
  },
  {
    id: "undo",
    group: "appbar",
    kind: "ui",
    icon: Undo2,
    labelKey: "undo",
    descriptionKey: "helpUndoHint",
    shortcut: "Ctrl+Z",
  },
  {
    id: "redo",
    group: "appbar",
    kind: "ui",
    icon: Redo2,
    labelKey: "redo",
    descriptionKey: "helpRedoHint",
    shortcut: "Ctrl+Y",
  },
  {
    id: "command-palette",
    group: "appbar",
    kind: "ui",
    icon: Command,
    labelKey: "commandPalette",
    descriptionKey: "helpPaletteHint",
    shortcut: "Ctrl+K",
  },
];

export const HELP_REF_ENTRIES: HelpRefEntry[] = [
  ...toolEntries(),
  ...LAYER_ENTRIES,
  ...APP_BAR_ENTRIES,
];

export function helpEntryLabel(
  entry: HelpRefEntry,
  msg: CadMessages,
): string {
  if (entry.kind === "tool" && entry.toolId) {
    return msg.tools[entry.toolId]?.label ?? entry.toolId;
  }
  if (entry.kind === "subtool" && entry.subtoolId) {
    return msg.subtools[entry.subtoolId]?.label ?? entry.subtoolId;
  }
  if (entry.labelKey) return msg.ui[entry.labelKey] ?? entry.labelKey;
  return entry.id;
}

export function helpEntryDescription(
  entry: HelpRefEntry,
  msg: CadMessages,
): string {
  if (entry.kind === "tool" && entry.toolId) {
    return msg.tools[entry.toolId]?.tooltip ?? "";
  }
  if (entry.kind === "subtool" && entry.subtoolId) {
    return msg.subtools[entry.subtoolId]?.tooltip ?? "";
  }
  if (entry.descriptionKey) {
    return msg.ui[entry.descriptionKey] ?? "";
  }
  return "";
}

export function helpEntryGroupLabel(
  group: HelpRefGroupId | "all",
  msg: CadMessages,
): string {
  const key = HELP_GROUP_LABEL_KEYS[group];
  return msg.ui[key] ?? group;
}

export function filterHelpEntries(
  entries: HelpRefEntry[],
  opts: {
    group: HelpRefGroupId | "all";
    query: string;
    msg: CadMessages;
  },
): HelpRefEntry[] {
  const q = opts.query.trim().toLowerCase();
  return entries.filter((entry) => {
    if (opts.group !== "all" && entry.group !== opts.group) return false;
    if (!q) return true;
    const hay = [
      entry.id,
      entry.shortcut ?? "",
      helpEntryLabel(entry, opts.msg),
      helpEntryDescription(entry, opts.msg),
      helpEntryGroupLabel(entry.group, opts.msg),
    ]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

/** Overview chapters in filter-chip order, omitting empty groups. */
export function groupHelpEntries(
  entries: HelpRefEntry[],
): Array<{ group: HelpRefGroupId; entries: HelpRefEntry[] }> {
  return HELP_REF_GROUP_ORDER.filter(
    (id): id is HelpRefGroupId => id !== "all",
  )
    .map((group) => ({
      group,
      entries: entries.filter((entry) => entry.group === group),
    }))
    .filter((chapter) => chapter.entries.length > 0);
}

/** Catalog group ids that Help still treats as first-class (minus split solid). */
