import { useExtensions } from "./useExtensions";
import type { FeaturePanelTab } from "../extensions/types";

export function useFeaturePanelTabs(): FeaturePanelTab[] {
  const extensions = useExtensions();
  return extensions.flatMap((ext) => ext.featurePanelTabs ?? []);
}
