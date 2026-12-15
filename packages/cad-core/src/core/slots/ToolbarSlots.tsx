import { Fragment } from "react";
import type { ToolbarPlacement } from "../extensions/types";
import { useExtensions } from "./useExtensions";

export function ToolbarSlot({ placement }: { placement: ToolbarPlacement }) {
  const extensions = useExtensions();
  const slots = extensions.flatMap((ext) =>
    (ext.toolbar ?? []).filter((slot) => slot.placement === placement),
  );
  return (
    <>
      {slots.map((slot) => (
        <Fragment key={slot.id}>{slot.render()}</Fragment>
      ))}
    </>
  );
}
