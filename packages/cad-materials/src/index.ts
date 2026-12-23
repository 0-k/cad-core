import { createElement, lazy, Suspense } from "react";
import { registerExtension } from "@materialssystems/cad-core/core/extensions/registry";
import type { CadExtension } from "@materialssystems/cad-core/core/extensions/types";
import { registerExtraMessages } from "@materialssystems/cad-core/i18n/messages";

export * from "./materials";
export {
  assignmentOf,
  intensityOf,
  withAssignment,
  type Assignment,
} from "./assignment";

// Loaded on first use: importing the panel creates the store, and hosts must
// be able to register their own store slices before that happens.
const MaterialsPanel = lazy(() =>
  import("./MaterialsPanel").then((m) => ({ default: m.MaterialsPanel })),
);

export const materialsExtension: CadExtension = {
  id: "materials",
  featurePanelTabs: [
    {
      id: "materials",
      labelKey: "materials",
      render: () =>
        createElement(Suspense, { fallback: null }, createElement(MaterialsPanel)),
    },
  ],
};

/** Adds a Materials tab to the feature panel. Call before mounting the app. */
export function registerMaterials(): void {
  registerExtraMessages({
    en: { materials: "Materials" },
    de: { materials: "Material" },
    sv: { materials: "Material" },
    fi: { materials: "Materiaalit" },
    fr: { materials: "Matériaux" },
  });
  registerExtension(materialsExtension);
}
