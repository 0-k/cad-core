/* tslint:disable */
/* eslint-disable */

/**
 * Boolean two polygon rings. `op`: union | difference | intersect | xor
 */
export function boolean_polygons(op: string, subject: Float64Array | number[], clip: Float64Array | number[]): any;

/**
 * Offset a closed polygon ring. Positive = expand, negative = shrink.
 */
export function offset_polygon(flat: Float64Array | number[], distance: number): any;

/**
 * Parallel offset of an open polyline (flat xy). Positive = left of direction.
 */
export function offset_polyline(flat: Float64Array | number[], distance: number): any;

export function start(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly boolean_polygons: (a: number, b: number, c: number, d: number, e: number, f: number) => [number, number, number];
    readonly offset_polygon: (a: number, b: number, c: number) => [number, number, number];
    readonly offset_polyline: (a: number, b: number, c: number) => [number, number, number];
    readonly start: () => void;
    readonly __wbindgen_malloc: (a: number, b: number) => number;
    readonly __wbindgen_realloc: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_free: (a: number, b: number, c: number) => void;
    readonly __wbindgen_externrefs: WebAssembly.Table;
    readonly __externref_table_dealloc: (a: number) => void;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
