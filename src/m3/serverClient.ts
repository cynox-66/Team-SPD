import { CODE_LIMITS } from '../code/limits.js';
import type { CodeGraph } from '../code/types.js';
import { validateCodeGraph } from '../code/validate.js';

export interface ServerCapabilities {
  served: true;
  local_roots: Array<{ id: string; label: string }>;
  github: boolean;
  limits: Record<string, number>;
  version: string;
  /** True only for the public hosted deployment: same-origin scanner, no page token, no local folders. */
  hosted?: boolean;
}

export type CapabilitiesResult =
  | ServerCapabilities
  | { served: false };

export interface ValidatedServerEnvelope {
  graph: CodeGraph;
  notices: string[];
  incomplete: boolean;
}

export type ServerScanOutcome =
  | ({ ok: true } & ValidatedServerEnvelope)
  | { ok: false; message: string };

const PAGE_TOKEN = (() => {
  if (typeof document === 'undefined') return '';
  const meta = document.querySelector('meta[name="faultline-token"]');
  return meta?.getAttribute('content')?.trim() ?? '';
})();

let hostedMode = false;

export function isHostedMode(): boolean {
  return hostedMode;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}

/**
 * Validates the server response envelope strictly: exact 3 keys (`graph`, `notices`, `incomplete`),
 * strict notice bounds, and full `validateCodeGraph` check on `graph`.
 */
export function validateServerScanEnvelope(
  raw: unknown
): { ok: true; envelope: ValidatedServerEnvelope } | { ok: false; message: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, message: 'unexpected server response' };
  }
  const keys = Object.keys(raw);
  if (
    keys.length !== 3 ||
    !Object.prototype.hasOwnProperty.call(raw, 'graph') ||
    !Object.prototype.hasOwnProperty.call(raw, 'notices') ||
    !Object.prototype.hasOwnProperty.call(raw, 'incomplete')
  ) {
    return { ok: false, message: 'unexpected server response' };
  }

  if (typeof raw.incomplete !== 'boolean' || !Array.isArray(raw.notices)) {
    return { ok: false, message: 'unexpected server response' };
  }

  if (raw.notices.length > 20) {
    return { ok: false, message: 'unexpected server response' };
  }
  const notices: string[] = [];
  for (const item of raw.notices) {
    if (
      typeof item !== 'string' ||
      item.length > CODE_LIMITS.maxStringLength ||
      /[\x00-\x1f\x7f]/.test(item)
    ) {
      return { ok: false, message: 'unexpected server response' };
    }
    notices.push(item);
  }

  const graphCheck = validateCodeGraph(raw.graph);
  if (!graphCheck.ok) {
    return { ok: false, message: 'unexpected server response' };
  }

  return {
    ok: true,
    envelope: {
      graph: graphCheck.graph,
      notices,
      incomplete: raw.incomplete,
    },
  };
}

export function validateCapabilitiesPayload(raw: unknown): CapabilitiesResult {
  if (!isPlainObject(raw) || raw.served !== true) {
    return { served: false };
  }
  if (!Array.isArray(raw.local_roots) || typeof raw.github !== 'boolean') {
    return { served: false };
  }
  const roots: Array<{ id: string; label: string }> = [];
  for (const r of raw.local_roots) {
    if (!isPlainObject(r) || typeof r.id !== 'string' || typeof r.label !== 'string') {
      return { served: false };
    }
    roots.push({ id: r.id, label: r.label });
  }
  if (raw.hosted !== undefined && typeof raw.hosted !== 'boolean') {
    return { served: false };
  }
  if (raw.hosted === true && roots.length > 0) {
    return { served: false };
  }
  return {
    served: true,
    local_roots: roots,
    github: raw.github,
    limits: isPlainObject(raw.limits) ? (raw.limits as Record<string, number>) : {},
    version: typeof raw.version === 'string' ? raw.version : '0.1.0',
    ...(raw.hosted === true ? { hosted: true } : {}),
  };
}

export async function detectServerCapabilities(): Promise<CapabilitiesResult> {
  if (typeof window !== 'undefined' && window.location?.protocol === 'file:') {
    return { served: false };
  }
  if (typeof fetch !== 'function') {
    return { served: false };
  }
  try {
    const res = await fetch('/api/capabilities', {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return { served: false };
    const parsed: unknown = await res.json();
    const result = validateCapabilitiesPayload(parsed);
    // Without a page token only the public hosted deployment counts as "served".
    // A local companion page always carries a token, so a tokenless page stays static otherwise.
    if (result.served && !PAGE_TOKEN && result.hosted !== true) {
      return { served: false };
    }
    hostedMode = result.served && result.hosted === true;
    return result;
  } catch {
    return { served: false };
  }
}

async function postScanEndpoint(
  endpoint: string,
  payload: Record<string, unknown>,
  signal?: AbortSignal
): Promise<ServerScanOutcome> {
  if (!PAGE_TOKEN && !hostedMode) {
    return { ok: false, message: 'Needs the local companion server: run npm run serve.' };
  }

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      cache: 'no-store',
      signal,
      headers: {
        'Content-Type': 'application/json',
        ...(hostedMode ? {} : { 'x-faultline-token': PAGE_TOKEN }),
      },
      body: JSON.stringify(payload),
    });
  } catch (err: unknown) {
    if ((err as { name?: string })?.name === 'AbortError') {
      return { ok: false, message: 'Scan cancelled.' };
    }
    return {
      ok: false,
      message: hostedMode
        ? 'Could not reach the scanner. Check your connection and try again.'
        : 'Could not reach the local companion server.',
    };
  }

  let bodyJson: unknown;
  try {
    bodyJson = await res.json();
  } catch {
    return { ok: false, message: 'unexpected server response' };
  }

  if (!res.ok) {
    if (
      isPlainObject(bodyJson) &&
      isPlainObject(bodyJson.error) &&
      typeof bodyJson.error.message === 'string' &&
      bodyJson.error.message.trim().length > 0
    ) {
      return { ok: false, message: bodyJson.error.message };
    }
    return { ok: false, message: `Server returned status ${res.status}.` };
  }

  const checked = validateServerScanEnvelope(bodyJson);
  if (!checked.ok) {
    return { ok: false, message: checked.message };
  }
  return { ok: true, ...checked.envelope };
}

export async function requestLocalScan(
  rootId: string,
  subpath: string,
  signal?: AbortSignal
): Promise<ServerScanOutcome> {
  const payload: Record<string, unknown> = { root_id: rootId };
  const trimmed = subpath.trim();
  if (trimmed) payload.subpath = trimmed;
  return postScanEndpoint('/api/scan/local', payload, signal);
}

export async function requestGitHubScan(
  url: string,
  signal?: AbortSignal
): Promise<ServerScanOutcome> {
  return postScanEndpoint('/api/scan/github', { url: url.trim() }, signal);
}

export async function requestCancelScan(): Promise<void> {
  // Hosted: aborting the in-flight request is the cancel (the server stops the scan on disconnect).
  if (hostedMode || !PAGE_TOKEN || typeof fetch !== 'function') return;
  try {
    await fetch('/api/scan/cancel', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'x-faultline-token': PAGE_TOKEN,
      },
      body: '{}',
    });
  } catch {
    // Ignore cancel network races.
  }
}
