import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { Tokens } from "./contract";

// AES-256-GCM. NUVIO_TOKEN_KEY = 32 bytes as 64 hex chars or base64. Never log plaintext.
const key = (raw = process.env.NUVIO_TOKEN_KEY): Buffer => {
  if (!raw) throw new Error("NUVIO_TOKEN_KEY not set");
  const b = /^[0-9a-f]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  if (b.length !== 32) throw new Error("NUVIO_TOKEN_KEY must be 32 bytes");
  return b;
};
export const vaultConfigured = () => { try { key(); return true; } catch { return false; } };
/** Why the vault is unusable, for the UI. Never includes the key itself. Null when fine. */
export function vaultProblem(): string | null {
  if (!process.env.NUVIO_TOKEN_KEY) return "NUVIO_TOKEN_KEY is not set for this deployment. Add it in Vercel for Production, then redeploy.";
  if (!vaultConfigured()) return "NUVIO_TOKEN_KEY is set but is not 64 hex characters (32 bytes). Replace it with the output of openssl rand -hex 32, then redeploy.";
  return null;
}

export function seal(t: Tokens, k = key()): { enc: string; iv: string; tag: string } {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([c.update(JSON.stringify(t), "utf8"), c.final()]);
  return { enc: enc.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64") };
}
export function open(s: { enc: string; iv: string; tag: string }, k = key()): Tokens {
  const d = createDecipheriv("aes-256-gcm", k, Buffer.from(s.iv, "base64"));
  d.setAuthTag(Buffer.from(s.tag, "base64"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(s.enc, "base64")), d.final()]).toString("utf8")) as Tokens;
}
