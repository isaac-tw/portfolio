import {
  clearSessionCookie, createSession, hasSession, isAllowedOrigin,
  isConfigured, preflight, response, sessionCookie, verifyPassword
} from '../../auth.ts';
import { type AuthContext } from '../../auth.ts';

export const onRequestOptions = ({ request, env }: AuthContext): Response => preflight(request, env);

export async function onRequestGet({ request, env }: AuthContext): Promise<Response> {
  if (!isConfigured(env)) return new Response(null, { status: 503 });
  if (!isAllowedOrigin(request, env)) return new Response(null, { status: 403 });
  return response(JSON.stringify({ hasAccess: await hasSession(request, env) }), 200, env, {
    'Content-Type': 'application/json'
  });
}

export async function onRequestPost({ request, env }: AuthContext): Promise<Response> {
  if (!isConfigured(env)) return new Response(null, { status: 503 });
  if (!isAllowedOrigin(request, env)) return new Response(null, { status: 403 });
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') {
    return response(null, 415, env);
  }
  if (Number(request.headers.get('Content-Length') ?? 0) > 1024) {
    return response(null, 413, env);
  }

  let password: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return response(null, 400, env);
    const chunks: Uint8Array[] = [];
    let size = 0;
    let part = await reader.read();
    while (!part.done) {
      size += part.value.byteLength;
      if (size > 1024) {
        await reader.cancel();
        return response(null, 413, env);
      }
      chunks.push(part.value);
      part = await reader.read();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const body: unknown = JSON.parse(new TextDecoder().decode(bytes));
    password = body && typeof body === 'object' && 'password' in body
      ? body.password
      : undefined;
  } catch {
    return response(null, 400, env);
  }

  if (!await verifyPassword(password, env)) {
    return response(null, 401, env);
  }

  return response(null, 204, env, {
    'Set-Cookie': sessionCookie(await createSession(env))
  });
}

export function onRequestDelete({ request, env }: AuthContext): Response {
  if (!isConfigured(env)) return new Response(null, { status: 503 });
  if (!isAllowedOrigin(request, env)) return new Response(null, { status: 403 });
  return response(null, 204, env, { 'Set-Cookie': clearSessionCookie() });
}
