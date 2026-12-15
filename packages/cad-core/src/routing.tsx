import { useCallback, useEffect, useState } from "react";
import App from "./App";
import { RouteGate, setCoreConfig } from "./core";
import { parseDocumentJson } from "./io/json";
import { useCadStore } from "./store/cadStore";

setCoreConfig({
  onNewProject: () => {
    useCadStore.getState().newDocument();
  },
  onOpenProjectJson: (text) => {
    useCadStore.getState().replaceDoc(parseDocumentJson(text));
  },
});

function readPath(): string {
  const p = window.location.pathname.replace(/\/+$/, "") || "/";
  return p;
}

export function RootRouter() {
  const [path, setPath] = useState(readPath);

  useEffect(() => {
    const onPop = () => setPath(readPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const goApp = useCallback(() => {
    if (readPath() !== "/app") {
      window.history.pushState({}, "", "/app");
    }
    setPath("/app");
  }, []);

  return <RouteGate path={path} app={<App />} onEnterApp={goApp} />;
}
