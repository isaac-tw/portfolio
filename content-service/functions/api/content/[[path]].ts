import { hasSession, isAllowedOrigin, isConfigured, preflight, response } from '../../../auth.ts';
import { type AuthEnv } from '../../../auth.ts';

interface ContentEnv extends AuthEnv {
  PROTECTED_CONTENT?: {
    get(key: string): Promise<{
      body: ReadableStream;
      httpMetadata?: { contentType?: string };
    } | null>;
  };
}

interface ContentContext {
  request: Request;
  env: ContentEnv;
  params: { path?: string[] };
}

export const onRequestOptions = ({ request, env }: ContentContext): Response => preflight(request, env);

export async function onRequestGet({ request, env, params }: ContentContext): Promise<Response> {
  const bucket = env.PROTECTED_CONTENT;
  if (!isConfigured(env) || !bucket) return new Response(null, { status: 503 });
  // Image elements usually omit Origin; the signed cookie still gates every read.
  if (request.headers.has('Origin') && !isAllowedOrigin(request, env)) {
    return new Response(null, { status: 403 });
  }
  if (!await hasSession(request, env)) return response(null, 401, env);

  const path = params.path;
  if (!Array.isArray(path) || path.length === 0 || path.some(segment =>
    !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(segment)
  )) return response(null, 400, env);

  const object = await bucket.get(path.join('/'));
  if (!object) return response(null, 404, env);

  return response(object.body, 200, env, {
    'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff'
  });
}
