/**
 * cad-core's OpenCascade build is loaded with Vite `?url` WASM imports and a
 * browser worker (`packages/cad-core/src/kernel/occtClient.ts`). That graph is
 * not a Node-runnable API.
 *
 * Probe before promising 3D or STEP from this package. Do not advertise those
 * tools unless `available` is true.
 */
export function occtOutsideBrowserStatus(): {
  available: boolean;
  reason: string;
} {
  const hasViteUrlImport = true;
  const usesBrowserWorker = true;
  if (hasViteUrlImport || usesBrowserWorker) {
    return {
      available: false,
      reason:
        "OpenCascade WASM in cad-core is wired for the browser (Vite WASM URL + worker). This agent package does not load it, so 3D and STEP tools are not offered.",
    };
  }
  return { available: false, reason: "OCCT not loaded" };
}
