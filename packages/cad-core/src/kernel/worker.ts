/// <reference lib="webworker" />
import type { CadEntity } from "../domain/types";
import { tsKernel } from "./adapter";
import {
  booleanPolygonsTs,
  type BooleanOp,
  type BooleanRingsResult,
} from "./booleanFallback";
import { offsetPolygonTs } from "./offsetFallback";

export type KernelRequest =
  | {
      id: string;
      op: "offset";
      entity: CadEntity;
      distanceMm: number;
    }
  | {
      id: string;
      op: "offsetRing";
      flat: number[];
      distanceMm: number;
    }
  | {
      id: string;
      op: "hitTest";
      point: { x: number; y: number };
      entity: CadEntity;
      toleranceMm: number;
    }
  | {
      id: string;
      op: "boolean";
      booleanOp: BooleanOp;
      subject: number[];
      clip: number[];
    };

export type KernelResponse =
  | { id: string; ok: true; result: unknown }
  | { id: string; ok: false; error: string };

type WasmApi = {
  boolean_polygons: (
    op: string,
    subject: number[],
    clip: number[],
  ) => BooleanRingsResult;
  offset_polygon: (flat: number[], distance: number) => BooleanRingsResult;
};

let wasmApi: WasmApi | null = null;
let wasmTried = false;

async function ensureWasm(): Promise<WasmApi | null> {
  if (wasmApi) return wasmApi;
  if (wasmTried) return null;
  wasmTried = true;
  try {
    const mod = await import("./pkg/cad_kernel.js");
    await mod.default();
    wasmApi = {
      boolean_polygons: (op, subject, clip) =>
        mod.boolean_polygons(op, subject, clip) as BooleanRingsResult,
      offset_polygon: (flat, distance) =>
        mod.offset_polygon(flat, distance) as BooleanRingsResult,
    };
    return wasmApi;
  } catch (err) {
    console.warn("[cad-kernel] WASM unavailable, using TS fallback", err);
    return null;
  }
}

async function runBoolean(
  op: BooleanOp,
  subject: number[],
  clip: number[],
): Promise<BooleanRingsResult> {
  const api = await ensureWasm();
  if (api) {
    try {
      const result = api.boolean_polygons(op, subject, clip);
      if (result?.rings) return result;
    } catch (err) {
      console.warn("[cad-kernel] WASM boolean failed, falling back", err);
    }
  }
  return booleanPolygonsTs(op, subject, clip);
}

async function runOffsetRing(
  flat: number[],
  distanceMm: number,
): Promise<BooleanRingsResult> {
  const api = await ensureWasm();
  if (api) {
    try {
      const result = api.offset_polygon(flat, distanceMm);
      if (result?.rings?.length) return result;
    } catch (err) {
      console.warn("[cad-kernel] WASM offset failed, falling back", err);
    }
  }
  return offsetPolygonTs(flat, distanceMm);
}

self.onmessage = (ev: MessageEvent<KernelRequest>) => {
  const msg = ev.data;
  void (async () => {
    try {
      if (msg.op === "offset") {
        const result = tsKernel.offsetEntity(msg.entity, msg.distanceMm);
        const res: KernelResponse = { id: msg.id, ok: true, result };
        self.postMessage(res);
        return;
      }
      if (msg.op === "offsetRing") {
        const result = await runOffsetRing(msg.flat, msg.distanceMm);
        const res: KernelResponse = { id: msg.id, ok: true, result };
        self.postMessage(res);
        return;
      }
      if (msg.op === "hitTest") {
        const result = tsKernel.hitTest(msg.point, msg.entity, msg.toleranceMm);
        const res: KernelResponse = { id: msg.id, ok: true, result };
        self.postMessage(res);
        return;
      }
      if (msg.op === "boolean") {
        const result = await runBoolean(msg.booleanOp, msg.subject, msg.clip);
        const res: KernelResponse = { id: msg.id, ok: true, result };
        self.postMessage(res);
        return;
      }
      const res: KernelResponse = {
        id: (msg as { id: string }).id,
        ok: false,
        error: "Unknown op",
      };
      self.postMessage(res);
    } catch (e) {
      const res: KernelResponse = {
        id: msg.id,
        ok: false,
        error: e instanceof Error ? e.message : "Worker error",
      };
      self.postMessage(res);
    }
  })();
};
