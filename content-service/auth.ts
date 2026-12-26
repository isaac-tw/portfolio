const encoder = new TextEncoder();
const SESSION_SECONDS = 8 * 60 * 60;
const COOKIE_NAME = '__Host-portfolio_access';

export interface AuthEnv {
  PUBLIC_ORIGIN?: string;
  AUTH_PASSWORD_SALT?: string;
  AUTH_PASSWORD_HASH?: string;
  AUTH_SESSION_KEY?: string;
}

export interface AuthContext {
  request: Request;
  env: AuthEnv;
}

type ConfiguredEnv = Required<AuthEnv>;

export function isConfigured(env: AuthEnv): env is ConfiguredEnv {
  return /^https:\/\/[^/]+$/.test(env.PUBLIC_ORIGIN ?? '')
    && /^[a-f0-9]{32,}$/.test(env.AUTH_PASSWORD_SALT ?? '')
    && /^[a-f0-9]{64}$/.test(env.AUTH_PASSWORD_HASH ?? '')
    && (env.AUTH_SESSION_KEY?.length ?? 0) >= 32;
}

export function isAllowedOrigin(request: Request, env: AuthEnv): boolean {
  return request.headers.get('Origin') === env.PUBLIC_ORIGIN;
}

export function response(body: BodyInit | null, status: number, env: ConfiguredEnv, extraHeaders: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: {
      'Access-Control-Allow-Origin': env.PUBLIC_ORIGIN,
      'Access-Control-Allow-Credentials': 'true',
      'Cache-Control': 'no-store',
      'Vary': 'Origin',
      ...extraHeaders
    }
  });
}

export function preflight(request: Request, env: AuthEnv): Response {
  if (!isConfigured(env) || !isAllowedOrigin(request, env)) {
    return new Response(null, { status: 403 });
  }

  return response(null, 204, env, {
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
}

export async function verifyPassword(password: unknown, env: AuthEnv): Promise<boolean> {
  if (!isConfigured(env) || typeof password !== 'string' || password.length > 256) {
    return false;
  }

  const digest = new Uint8Array(await crypto.subtle.digest(
    'SHA-256', encoder.encode(`${env.AUTH_PASSWORD_SALT}:${password}`)
  ));
  const expected = Uint8Array.from(env.AUTH_PASSWORD_HASH.match(/../g) ?? [], byte => parseInt(byte, 16));
  let difference = 0;
  for (let index = 0; index < digest.length; index += 1) {
    difference |= digest[index] ^ expected[index];
  }
  return difference === 0;
}

async function sessionKey(env: ConfiguredEnv): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw', encoder.encode(`${env.AUTH_SESSION_KEY}:${env.AUTH_PASSWORD_HASH}`),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']
  );
}

function encodeSignature(bytes: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeSignature(value: string): ArrayBuffer {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return buffer;
}

export async function createSession(env: ConfiguredEnv, now = Date.now()): Promise<string> {
  const payload = `v1.${Math.floor(now / 1000) + SESSION_SECONDS}.${crypto.randomUUID()}`;
  const signature = await crypto.subtle.sign('HMAC', await sessionKey(env), encoder.encode(payload));
  return `${payload}.${encodeSignature(signature)}`;
}

export async function hasSession(request: Request, env: AuthEnv, now = Date.now()): Promise<boolean> {
  if (!isConfigured(env)) return false;
  const cookie = request.headers.get('Cookie')?.split(/;\s*/)
    .find(part => part.startsWith(`${COOKIE_NAME}=`));
  const token = cookie?.slice(COOKIE_NAME.length + 1);
  const match = /^v1\.(\d{10})\.([0-9a-f-]{36})\.([A-Za-z0-9_-]{43})$/.exec(token ?? '');
  if (!match) return false;

  const expires = Number(match[1]);
  if (expires <= Math.floor(now / 1000) || expires > Math.floor(now / 1000) + SESSION_SECONDS) {
    return false;
  }

  try {
    return crypto.subtle.verify(
      'HMAC', await sessionKey(env), decodeSignature(match[3]),
      encoder.encode(`v1.${match[1]}.${match[2]}`)
    );
  } catch {
    return false;
  }
}

export function sessionCookie(token: string): string {
  return `${COOKIE_NAME}=${token}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
}

export function clearSessionCookie(): string {
  return `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}
