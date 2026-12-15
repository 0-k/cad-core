import type { CadEntity, Vec2 } from "../domain/types";
import type { BooleanOp, BooleanRingsResult } from "./booleanFallback";
import type { KernelRequest, KernelResponse } from "./worker";

type Pending = {
  resolve: (v: unknown) => void;
  reject: (e: Error) => void;
};

let worker: Worker | null = null;
const pending = new Map<string, Pending>();
let seq = 0;

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (ev: MessageEvent<KernelResponse>) => {
      const msg = ev.data;
      const p = pending.get(msg.id);
      if (!p) return;
      pending.delete(msg.id);
      if (msg.ok) p.resolve(msg.result);
      else p.reject(new Error(msg.error));
    };
  }
  return worker;
}

function call(req: KernelRequest): Promise<unknown> {
  return new Promise((resolve, reject) => {
    pending.set(req.id, { resolve, reject });
    getWorker().postMessage(req);
  });
}

/** Async kernel ops via Worker (WASM when available, TS fallback). */
export const workerKernel = {
  offsetEntity(entity: CadEntity, distanceMm: number) {
    const id = `k_${++seq}`;
    return call({ id, op: "offset", entity, distanceMm }) as Promise<
      CadEntity | null
    >;
  },
  offsetRing(flat: number[], distanceMm: number) {
    const id = `k_${++seq}`;
    return call({
      id,
      op: "offsetRing",
      flat,
      distanceMm,
    }) as Promise<BooleanRingsResult>;
  },
  hitTest(point: Vec2, entity: CadEntity, toleranceMm: number) {
    const id = `k_${++seq}`;
    return call({
      id,
      op: "hitTest",
      point,
      entity,
      toleranceMm,
    }) as Promise<boolean>;
  },
  booleanPolygons(op: BooleanOp, subject: number[], clip: number[]) {
    const id = `k_${++seq}`;
    return call({
      id,
      op: "boolean",
      booleanOp: op,
      subject,
      clip,
    }) as Promise<BooleanRingsResult>;
  },
};
