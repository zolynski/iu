import crypto from "node:crypto";
import { stableStringify } from "./fs.js";

export function sha256(data: string | Uint8Array): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

/** Hash of a JSON value, independent of key order. */
export function hashValue(value: unknown): string {
  return sha256(stableStringify(value)).slice(0, 16);
}
