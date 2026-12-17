import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export type Attribution = { clientId: string; sessionId?: string };

function valid({ clientId, sessionId }: Attribution) {
  return typeof clientId === "string" && /^\d{1,15}\.\d{1,15}$/.test(clientId) &&
    (sessionId === undefined || (typeof sessionId === "string" && /^[1-9]\d{0,14}$/.test(sessionId)));
}

function key(secret: string) {
  return createHash("sha256").update("ath-checkout-v1:" + secret).digest();
}

// Keep the browser identifiers out of Stripe URLs and analytics click parameters.
export function sealReference(data: Attribution, secret: string, now = Date.now()) {
  if (!valid(data)) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(secret), iv);
  const plaintext = JSON.stringify([data.clientId, data.sessionId, now]);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return "ath1_" + Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

export function readReference(reference: string | null, secret: string, checkoutCreated: number): Attribution | null {
  if (!reference || !/^ath1_[\w-]{40,195}$/.test(reference)) return null;
  try {
    const bytes = Buffer.from(reference.slice(5), "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(secret), bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const [clientId, sessionId, issued] = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString());
    // Compare with session creation, not settlement. Bank payments can take days.
    const age = checkoutCreated * 1000 - issued;
    const data = { clientId, sessionId: sessionId ?? undefined };
    return valid(data) && age >= -60000 && age <= 30 * 60000 ? data : null;
  } catch {
    return null;
  }
}
