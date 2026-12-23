import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import {
  deleteCookie,
  getCookie,
  getRequest,
  getRequestHeader,
  getRequestIP,
  setCookie,
} from "@tanstack/react-start/server";
import { query, queryOne } from "./db.server";

const COOKIE = "gg_session";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: "student" | "admin";
  status: "pending" | "active" | "suspended";
  must_change_password: boolean;
}

export class AuthError extends Error {
  constructor(message = "NAO_AUTORIZADO") {
    super(message);
    this.name = "AuthError";
  }
}

export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export const hashPassword = (password: string) => bcrypt.hash(password, 12);
export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash);
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("hex");

export function isProduction(): boolean {
  return process.env["NODE_ENV"] === "production";
}

export function clientIp(): string {
  try {
    return getRequestIP({ xForwardedFor: true }) ?? "";
  } catch {
    return "";
  }
}

export function appUrl(): string {
  const env = process.env["APP_URL"];
  if (env) return env.replace(/\/+$/, "");
  const origin = getRequestHeader("origin");
  if (origin && origin !== "null") return origin;
  const host = getRequestHeader("x-forwarded-host") ?? getRequestHeader("host");
  const proto = getRequestHeader("x-forwarded-proto") ?? "https";
  if (host) return `${host.startsWith("localhost") ? "http" : proto}://${host}`;
  return new URL(getRequest().url).origin;
}

function cookieOptions(maxAge: number) {
  // A prévia roda dentro de um iframe, que descarta cookies SameSite=Lax.
  return {
    httpOnly: true,
    secure: true,
    sameSite: isProduction() ? ("lax" as const) : ("none" as const),
    path: "/",
    maxAge,
  };
}

export async function createSession(user: { id: string; role: string }): Promise<void> {
  const token = randomToken();
  const days = user.role === "admin" ? 1 : 30;
  await query(
    `INSERT INTO sessions (user_id, token_hash, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, now() + ($5 || ' days')::interval)`,
    [user.id, sha256(token), clientIp(), (getRequestHeader("user-agent") ?? "").slice(0, 300), String(days)],
  );
  await query("UPDATE users SET last_login_at = now() WHERE id = $1", [user.id]);
  await query("DELETE FROM sessions WHERE expires_at < now()");
  setCookie(COOKIE, token, cookieOptions(days * 86400));
}

export async function destroySession(): Promise<void> {
  const token = getCookie(COOKIE);
  if (token) await query("DELETE FROM sessions WHERE token_hash = $1", [sha256(token)]);
  deleteCookie(COOKIE, { path: "/" });
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = getCookie(COOKIE);
  if (!token) return null;
  return queryOne<SessionUser>(
    `SELECT u.id, u.name, u.email, u.phone, u.role, u.status, u.must_change_password
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [sha256(token)],
  );
}

export async function requireUser(): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) throw new AuthError();
  return user;
}

/** Aluno com pagamento confirmado (ou administrador). */
export async function requireMember(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin" && user.status !== "active") throw new AuthError("ACESSO_NAO_LIBERADO");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin" || user.status !== "active") throw new AuthError();
  return user;
}

/** Bloqueio contra força bruta: 8 falhas em 15 minutos por e-mail ou por IP. */
export async function isLoginBlocked(email: string): Promise<boolean> {
  const ip = clientIp();
  const row = await queryOne<{ n: number }>(
    `SELECT count(*)::int AS n FROM login_attempts
      WHERE success = false AND created_at > now() - interval '15 minutes'
        AND (email = $1 OR (ip_address = $2 AND $2 <> ''))`,
    [email, ip],
  );
  return (row?.n ?? 0) >= 8;
}

export async function recordLogin(email: string, success: boolean): Promise<void> {
  await query("INSERT INTO login_attempts (email, ip_address, success) VALUES ($1, $2, $3)", [
    email,
    clientIp(),
    success,
  ]);
}

export async function audit(
  adminId: string,
  action: string,
  targetType: string | null,
  targetId: string | null,
  details: Record<string, unknown> = {},
): Promise<void> {
  await query(
    `INSERT INTO admin_audit_logs (admin_user_id, action, target_type, target_id, details, ip_address)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
    [adminId, action, targetType, targetId, JSON.stringify(details), clientIp()],
  );
}
