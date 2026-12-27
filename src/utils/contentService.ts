import type { Item } from '../interfaces';

function isItem(value: unknown): value is Item {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  return typeof item.format === 'string'
    && (item.file === undefined || typeof item.file === 'string')
    && (item.src === undefined || typeof item.src === 'string')
    && (item.dimensions === undefined || typeof item.dimensions === 'string')
    && (item.keyWord === undefined || typeof item.keyWord === 'string');
}

export async function hasProtectedAccess(origin: string): Promise<boolean> {
  const result = await fetch(new URL('/api/access', origin), { credentials: 'include' });
  if (!result.ok) throw new Error('Unable to check access');

  const body: unknown = await result.json();
  if (!body || typeof body !== 'object' || !('hasAccess' in body)
    || typeof body.hasAccess !== 'boolean') throw new Error('Invalid access response');
  return body.hasAccess;
}

export async function grantProtectedAccess(origin: string, password: string): Promise<boolean> {
  const result = await fetch(new URL('/api/access', origin), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password })
  });
  if (result.status === 401) return false;
  if (result.status !== 204) throw new Error('Unable to grant access');
  return true;
}

export async function loadProtectedDetails(origin: string, projectId: string): Promise<Item[][] | null> {
  const result = await fetch(new URL(`/api/content/projects/${projectId}/project.json`, origin), {
    credentials: 'include'
  });
  if (result.status === 401) return null;
  if (!result.ok) throw new Error('Unable to load project');

  const body: unknown = await result.json();
  if (!body || typeof body !== 'object' || !('details' in body)
    || !Array.isArray(body.details) || body.details.length === 0
    || !body.details.every(row => Array.isArray(row) && row.every(isItem))) {
    throw new Error('Invalid project details');
  }
  return body.details;
}
