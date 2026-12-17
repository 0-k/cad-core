import { Eye, EyeOff, Layers, SquareDashed } from "lucide-react";
import { layerVisibilityState } from "../domain/layers";
import type { CadLayer } from "../domain/types";
import { useMessages } from "../i18n";
import { useCadStore } from "../store/cadStore";
import {
  ChromeMenu,
  ChromeMenuItem,
  ChromeMenuSep,
} from "./ChromeMenu";

export function LayerVisibilityMenu({ layer }: { layer: CadLayer }) {
  const applyLayerVisibility = useCadStore((s) => s.applyLayerVisibility);
  const layers = useCadStore((s) => s.doc.layers);
  const msg = useMessages();
  const state = layerVisibilityState(layer);
  const isolated =
    layer.visible && layers.filter((l) => l.visible).length === 1;
  const allShown = layers.every((l) => l.visible);

  const icon =
    state === "hidden" ? (
      <EyeOff size={12} />
    ) : state === "planeHidden" ? (
      <SquareDashed size={12} />
    ) : (
      <Eye size={12} />
    );

  return (
    <ChromeMenu
      id={`layer-vis-${layer.id}`}
      label={msg.ui.layerVisibility}
      icon={icon}
      active={state !== "shown"}
      placement="down"
      tone="panel"
      hideTitle
    >
      <ChromeMenuItem
        icon={<Eye size={14} />}
        label={msg.ui.layerVisShow}
        active={state === "shown"}
        onSelect={() => applyLayerVisibility(layer.id, "show")}
      />
      <ChromeMenuItem
        icon={<EyeOff size={14} />}
        label={msg.ui.layerVisHideLayerAndContent}
        active={state === "hidden"}
        title={msg.ui.layerVisHideLayerAndContentHint}
        onSelect={() => applyLayerVisibility(layer.id, "hideLayerAndContent")}
      />
      <ChromeMenuItem
        icon={<SquareDashed size={14} />}
        label={msg.ui.layerVisHideLayerOnly}
        active={state === "planeHidden"}
        title={msg.ui.layerVisHideLayerOnlyHint}
        onSelect={() => applyLayerVisibility(layer.id, "hideLayerOnly")}
      />
      <ChromeMenuSep />
      <ChromeMenuItem
        icon={<Eye size={14} />}
        label={msg.ui.layerVisShowOnlyThis}
        active={isolated}
        onSelect={() => applyLayerVisibility(layer.id, "showOnlyThis")}
      />
      <ChromeMenuItem
        icon={<Layers size={14} />}
        label={msg.ui.layerVisShowAll}
        active={allShown}
        onSelect={() => applyLayerVisibility(layer.id, "showAll")}
      />
    </ChromeMenu>
  );
}
