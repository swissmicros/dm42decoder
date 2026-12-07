// SPDX-License-Identifier: GPL-2.0-or-later
// Copyright © 2026 SwissMicros GmbH
//
// The types of dm42-embed.js (the DM42n embed) for a host page written in
// TypeScript: dist/embed/dm42-embed.d.ts, next to the module. The reference
// is docs/embed.md (this file is web/embed/types.d.ts in the source). test/web/embed-types.test.ts checks at compile time that
// these match the module's own types (web/embed/dm42-embed.ts, handle.ts).

/** One stack level as the calculator shows it. */
export interface Dm42StackEntry {
  /** "X", "Y", "Z", "T", then "5", "6", … under NSTK, then "LASTx". */
  level: string;
  /** "real", "complex", "string", "matrix", "list" or "other". */
  type: string;
  /** As the display shows it in the current display mode. */
  text: string;
}

export type Dm42ImportResult = { ok: true; labels: string[] } | { ok: false; error: string };

/** The handle mountDM42 resolves with. */
export interface Dm42Embed {
  /** Resolves on the calculator's first frame; rejects `the calculator stopped` or `destroyed`. */
  ready: Promise<void>;
  /** Adds the programs of a .raw file; `labels` are the global labels added. */
  importRaw(bytes: Uint8Array | ArrayBuffer): Promise<Dm42ImportResult>;
  /** Adds the programs of a listing (Free42's paste syntax). */
  importText(listing: string): Promise<Dm42ImportResult>;
  /** The .raw bytes of the program holding global label `label` (bare, without quotes). */
  exportRaw(label: string): Promise<Uint8Array>;
  /** That program's listing as Free42's Copy gives it. */
  exportText(label: string): Promise<string>;
  /** Each program in memory order as its bare global labels ([] for none). */
  programs(): Promise<string[][]>;
  /** Runs HP-42S lines as a temporary program. */
  run(src: string): Promise<{ ok: boolean; error?: string }>;
  /** X first, then Y, Z, T (and deeper levels), then LASTx. */
  stack(): Promise<Dm42StackEntry[]>;
  /** Called after each call above and each key the visitor lets go; returns the remover. */
  onChange(cb: () => void): () => void;
  /**
   * Saves the state now and resolves once it is stored (with persist: in IndexedDB), instead of the autosave
   * half a second after the last change. Call it before destroy() when another page takes the state over.
   * Rejects `calculator busy` while a program runs or a menu or prompt waits.
   */
  flush(): Promise<void>;
  /** Clear all and restart; resolves when the calculator has booted again. */
  reset(): Promise<void>;
  /** Stops the calculator and empties the element. */
  destroy(): void;
}

export interface MountOptions {
  /** dm42.wasm's download: bytes so far, and the Content-Length (a hint; null without). */
  onProgress?: (got: number, total: number | null) => void;
  /** Keep the calculator's state in this origin's IndexedDB (default true; see docs/embed.md). */
  persist?: boolean;
  /** The PC keyboard types on the calculator while its face has the focus (default true). */
  keyboard?: boolean;
  /** The colours of the focus ring and status line (default "auto"). */
  theme?: "auto" | "light" | "dark";
}

/** Mounts the DM42n in `el` (a shadow root); rejects `element already holds a calculator` or `could not load the calculator: …`. */
export function mountDM42(el: HTMLElement, opts?: MountOptions): Promise<Dm42Embed>;
