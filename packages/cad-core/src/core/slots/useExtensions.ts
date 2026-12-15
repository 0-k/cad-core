import { useSyncExternalStore } from "react";
import {
  getExtensions,
  subscribeExtensions,
} from "../extensions/registry";
import type { CadExtension } from "../extensions/types";

export function useExtensions(): readonly CadExtension[] {
  return useSyncExternalStore(
    subscribeExtensions,
    getExtensions,
    getExtensions,
  );
}
