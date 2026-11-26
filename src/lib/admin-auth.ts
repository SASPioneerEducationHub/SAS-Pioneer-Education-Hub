import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "sas_admin_session";
const SESSION_LIFETIME_SECONDS = 60 * 60 * 8;

function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD?.trim() || "";
}

function signPayload(payload: string): string {
  return createHmac("sha256", getAdminPassword()).update(payload).digest("base64url");
}

export function createAdminSession(): string {
  const password = getAdminPassword();
  if (!password) {
    throw new Error("Missing ADMIN_PASSWORD.");
  }

  const payload = JSON.stringify({
    role: "admin",
    expiresAt: Date.now() + SESSION_LIFETIME_SECONDS * 1000,
  });
  const encodedPayload = Buffer.from(payload).toString("base64url");
  return `${encodedPayload}.${signPayload(encodedPayload)}`;
}

export function verifyAdminPassword(password: string): boolean {
  const configuredPassword = getAdminPassword();
  if (!configuredPassword) return false;

  const supplied = Buffer.from(password);
  const configured = Buffer.from(configuredPassword);
  if (supplied.length !== configured.length) return false;

  return timingSafeEqual(supplied, configured);
}

export function hasValidAdminSession(req: Request): boolean {
  const cookieHeader = req.headers.get("cookie") || "";
  const cookie = cookieHeader
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${ADMIN_SESSION_COOKIE}=`));

  if (!cookie) return false;

  const value = decodeURIComponent(cookie.slice(cookie.indexOf("=") + 1));
  const separator = value.lastIndexOf(".");
  if (separator < 1) return false;

  const payload = value.slice(0, separator);
  const signature = value.slice(separator + 1);
  const expectedSignature = signPayload(payload);

  const supplied = Buffer.from(signature);
  const expected = Buffer.from(expectedSignature);
  if (supplied.length !== expected.length) return false;
  if (!timingSafeEqual(supplied, expected)) return false;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { role?: string; expiresAt?: number };
    return decoded.role === "admin" && typeof decoded.expiresAt === "number"
      ? decoded.expiresAt > Date.now()
      : false;
  } catch {
    return false;
  }
}
