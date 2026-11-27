import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";

const cookie = "bitbal_admin";
const lifetime = 8 * 60 * 60;
const attemptWindow = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; expires: number }>();

export function adminConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD);
}

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

function signature(password: string, payload: string) {
  return createHmac("sha256", password).update(`bitbal-admin:${payload}`).digest("hex");
}

export async function hasAdminSession() {
  const password = process.env.ADMIN_PASSWORD;
  const token = (await cookies()).get(cookie)?.value;
  if (!password || !token) return false;
  const [expires, nonce, mac, extra] = token.split(".");
  if (extra !== undefined || !/^\d{10}$/.test(expires) || !/^[a-f0-9]{32}$/.test(nonce ?? "") || !/^[a-f0-9]{64}$/.test(mac ?? "")) return false;
  if (Number(expires) <= Math.floor(Date.now() / 1000)) return false;
  return timingSafeEqual(Buffer.from(mac, "hex"), Buffer.from(signature(password, `${expires}.${nonce}`), "hex"));
}

export async function createAdminSession(candidate: string) {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) return "ADMIN_PASSWORD을 설정해 주세요.";

  const address = process.env.VERCEL ? (await headers()).get("x-vercel-forwarded-for")?.split(",")[0].trim() : null;
  const key = address || "local";
  const now = Date.now();
  for (const [ip, attempt] of attempts) if (attempt.expires <= now) attempts.delete(ip);
  const attempt = attempts.get(key);
  if (attempt && attempt.count >= 8) return "로그인 시도가 너무 많습니다. 잠시 뒤 다시 시도해 주세요.";
  if (!timingSafeEqual(digest(candidate), digest(password))) {
    if (attempt) attempt.count++;
    else if (attempts.size < 10000) attempts.set(key, { count: 1, expires: now + attemptWindow });
    return "비밀번호를 확인해 주세요.";
  }

  attempts.delete(key);
  const payload = `${Math.floor(now / 1000) + lifetime}.${randomBytes(16).toString("hex")}`;
  (await cookies()).set(cookie, `${payload}.${signature(password, payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: lifetime,
  });
  return "";
}

export async function endAdminSession() {
  (await cookies()).set(cookie, "", { path: "/admin", maxAge: 0 });
}
