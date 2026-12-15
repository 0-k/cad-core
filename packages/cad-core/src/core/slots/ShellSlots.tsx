import type { ReactNode } from "react";
import { useExtensions } from "./useExtensions";

export function ShellEffectsSlot() {
  const extensions = useExtensions();
  return (
    <>
      {extensions.map((ext) =>
        ext.ShellEffects ? <ext.ShellEffects key={ext.id} /> : null,
      )}
    </>
  );
}

export function ShellExtrasSlot() {
  const extensions = useExtensions();
  return (
    <>
      {extensions.map((ext) =>
        ext.ShellExtras ? <ext.ShellExtras key={ext.id} /> : null,
      )}
    </>
  );
}

export function RightRailSlot({ children }: { children: ReactNode }) {
  const extensions = useExtensions();
  let node: ReactNode = children;
  for (const ext of extensions) {
    if (!ext.RightRail) continue;
    const Rail = ext.RightRail;
    node = <Rail>{node}</Rail>;
  }
  return node;
}

export function StatusBarSlot() {
  const extensions = useExtensions();
  return (
    <>
      {extensions.map((ext) =>
        ext.StatusBarExtra ? <ext.StatusBarExtra key={ext.id} /> : null,
      )}
    </>
  );
}

export function ViewportChromeSlot() {
  const extensions = useExtensions();
  return (
    <>
      {extensions.map((ext) =>
        ext.ViewportChrome ? <ext.ViewportChrome key={ext.id} /> : null,
      )}
    </>
  );
}
