// Preloaded only in the two synthetic protocol servers during a golden run.
// Keep fixture timestamps/order/created-vs-updated equality deterministic without
// changing the Next.js process, browser timers, member tokens or production code.
import crypto from "node:crypto";
import { syncBuiltinESMExports } from "node:module";
let sequence = 0;
// Frozen event times otherwise tie on random UUIDs in notification ordering.
// Keep distinct valid UUIDs and test the original sort, never sort responses.
crypto.randomUUID = () => `f0000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`;
syncBuiltinESMExports();
const NativeDate = Date;
const instant = NativeDate.UTC(2026, 11, 6, 0, 0, 0);
globalThis.Date = class extends NativeDate {
  constructor(...args) { super(...(args.length ? args : [instant])); }
  static now() { return instant; }
};
