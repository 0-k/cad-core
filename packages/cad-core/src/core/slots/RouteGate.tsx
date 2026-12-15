import type { ReactNode } from "react";
import { NeutralLaunch } from "./NeutralLaunch";
import { useExtensions } from "./useExtensions";

export function RouteGate({
  path,
  app,
  onEnterApp,
}: {
  path: string;
  app: ReactNode;
  onEnterApp: () => void;
}) {
  const extensions = useExtensions();
  for (const ext of extensions) {
    for (const route of ext.routes ?? []) {
      if (route.match(path)) {
        const Page = route.render;
        return <Page />;
      }
    }
  }
  if (path === "/app") return app;
  for (const ext of extensions) {
    if (ext.Landing) {
      const Landing = ext.Landing;
      return <Landing onEnterApp={onEnterApp} />;
    }
  }
  return <NeutralLaunch onEnterApp={onEnterApp} />;
}
