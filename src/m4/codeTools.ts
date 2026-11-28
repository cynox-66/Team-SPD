import fs from 'node:fs';
import path from 'node:path';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  codeOverviewText,
  codeReachBrief,
  countUnresolvedByClass,
  coverageSummary,
  cycles,
  hubs,
  importedBy,
  imports,
  type ReachDirection,
} from '../code/analyze.js';
import { nodeFs } from '../code/fs.js';
import { CODE_LIMITS } from '../code/limits.js';
import {
  scanCodebase,
  SUPPORTED_EXTENSIONS,
  type FileStalenessRecord,
} from '../code/scan.js';
import type { CodeGraph } from '../code/types.js';
import {
  formatCodeGraphErrorSummary,
  sanitizeDisplayText,
  validateCodeGraph,
} from '../code/validate.js';
import { assertWithinSizeLimit, formatSafeToolError } from './handlers.js';

export const NO_ALLOWED_ROOTS_MESSAGE =
  'No folder is allowed yet. Set FAULTLINE_ALLOWED_ROOTS to the project folder in the MCP server config, then restart the server.';

export const MISSING_SCAN_MESSAGE =
  'That scan is no longer available. Run scan_codebase again.';

export const BUSY_SCAN_MESSAGE =
  'A codebase scan is already in progress. Wait for it to finish and try again.';

const MAX_SESSION_GRAPHS = 3;

export interface CodeToolsContext {
  allowedRoots: string[];
  /** Optional custom scan deadline (ms) used for testing. */
  scanDeadlineMs?: number;
  /** Optional scan hook for testing concurrency/busy errors. */
  beforeScanHook?: () => Promise<void>;
}

interface StoredScanSession {
  graph: CodeGraph;
  realRoot: string;
  walkedDirs: string[];
  fileStats: Map<string, FileStalenessRecord>;
}

function isFilesystemRoot(p: string): boolean {
  const parsed = path.parse(p);
  return p === parsed.root;
}

function resolveAllowedRoots(rawRoots: readonly string[]): string[] {
  const resolved: string[] = [];
  const seen = new Set<string>();
  for (const raw of rawRoots) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    try {
      const real = fs.realpathSync(path.resolve(trimmed));
      if (isFilesystemRoot(real)) continue;
      if (!fs.statSync(real).isDirectory()) continue;
      if (!seen.has(real)) {
        seen.add(real);
        resolved.push(real);
      }
    } catch {
      // Skip unreadable or missing allowed roots at startup.
    }
  }
  return resolved;
}

function isInsideRoot(targetReal: string, allowedReal: string): boolean {
  if (targetReal === allowedReal) return true;
  const prefix = allowedReal.endsWith(path.sep)
    ? allowedReal
    : `${allowedReal}${path.sep}`;
  return targetReal.startsWith(prefix);
}

function resolveRequestedScanDir(
  requestedPath: string,
  rootIndex: number | undefined,
  allowedRoots: readonly string[]
): { targetReal: string; rootLabel: string } {
  const trimmed = requestedPath.trim();
  if (!trimmed) {
    throw new Error('Requested scan path must not be empty.');
  }

  let candidate: string;
  if (path.isAbsolute(trimmed)) {
    candidate = path.resolve(trimmed);
  } else {
    const idx = rootIndex ?? 0;
    if (!Number.isInteger(idx) || idx < 0 || idx >= allowedRoots.length) {
      throw new Error(`Invalid root_index ${String(rootIndex)}.`);
    }
    const baseRoot = allowedRoots[idx];
    const joined = path.resolve(baseRoot, trimmed);
    if (!isInsideRoot(joined, baseRoot)) {
      throw new Error('Requested path escapes allowed root.');
    }
    candidate = joined;
  }

  let targetReal: string;
  try {
    targetReal = fs.realpathSync(candidate);
  } catch {
    throw new Error('Requested folder does not exist or is not readable.');
  }

  if (isFilesystemRoot(targetReal)) {
    throw new Error('Scanning the filesystem root is not permitted.');
  }

  const matchingRoot = allowedRoots.find((r) => isInsideRoot(targetReal, r));
  if (!matchingRoot) {
    throw new Error('Requested folder is outside the configured allowed roots.');
  }

  // Also reject if any path component between matchingRoot and candidate is a symlink.
  const relCandidate = path.relative(matchingRoot, candidate);
  if (relCandidate && !relCandidate.startsWith('..') && !path.isAbsolute(relCandidate)) {
    const parts = relCandidate.split(path.sep).filter(Boolean);
    let cur = matchingRoot;
    for (const part of parts) {
      cur = path.join(cur, part);
      try {
        if (fs.lstatSync(cur).isSymbolicLink()) {
          throw new Error('Requested path traverses a symlink, which is not permitted.');
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes('symlink')) throw err;
        break;
      }
    }
  }

  let st: fs.Stats;
  try {
    st = fs.statSync(targetReal);
  } catch {
    throw new Error('Requested folder is not accessible.');
  }
  if (!st.isDirectory()) {
    throw new Error('Requested path is not a directory.');
  }

  const label = sanitizeDisplayText(path.basename(targetReal) || 'project', 120);
  return { targetReal, rootLabel: label };
}

function isSupportedNonDeclaration(name: string): boolean {
  const lower = name.toLowerCase();
  if (lower.endsWith('.d.ts') || lower.endsWith('.d.mts') || lower.endsWith('.d.cts')) {
    return false;
  }
  const idx = lower.lastIndexOf('.');
  if (idx <= 0) return false;
  return SUPPORTED_EXTENSIONS.has(lower.slice(idx));
}

/**
 * Checks whether any scanned file changed/deleted or a new supported file appeared inside
 * directories walked during the scan (best effort; does not detect new subdirectories).
 */
function checkSessionStale(session: StoredScanSession): boolean {
  const scanFs = nodeFs(session.realRoot, { rootLabel: session.graph.root_label });

  for (const [fileId, prev] of session.fileStats.entries()) {
    const st = scanFs.statEntry?.(fileId);
    if (!st || st.kind !== 'file') return true;
    if (st.size !== prev.size || st.mtimeMs !== prev.mtimeMs) return true;
  }

  for (const dir of session.walkedDirs) {
    if (!scanFs.isDir(dir)) return true;
    const entries = scanFs.list(dir);
    for (const entry of entries) {
      if (entry.kind !== 'file') continue;
      if (!isSupportedNonDeclaration(entry.name)) continue;
      const rel = dir ? `${dir}/${entry.name}` : entry.name;
      if (!session.fileStats.has(rel)) {
        return true;
      }
    }
  }

  return false;
}

function scrubPublicText(raw: string, realRoot?: string): string {
  let out = raw;
  if (realRoot) {
    const esc = realRoot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(esc, 'g'), '<root>');
  }
  out = out.replace(/file:\/\/[^\s'"`)]+/gi, '<path>');
  out = out.replace(/[A-Za-z]:\\[^\s'"`)]+/g, '<path>');
  out = out.replace(
    /(^|[\s'"`(])\/(?:Users|home|var|tmp|etc|opt|usr|System|Library|private|mnt|root|srv|proc|Volumes)\/[^\s'"`)]*/g,
    '$1<path>'
  );
  return out.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');
}

/**
 * Registers the three read-only Codebase Map MCP tools (`scan_codebase`, `code_reach`, `code_overview`).
 * Uses an in-memory LRU store (max 3 graphs), never writes to disk, and never pairs with the service panel URI.
 */
export function registerCodeTools(
  server: McpServer,
  context: CodeToolsContext
): void {
  const allowedRoots = resolveAllowedRoots(context.allowedRoots);
  const sessions = new Map<string, StoredScanSession>();
  let scanInProgress = false;

  const getSessionLru = (graphId: string): StoredScanSession | null => {
    const found = sessions.get(graphId);
    if (!found) return null;
    // Touch LRU order.
    sessions.delete(graphId);
    sessions.set(graphId, found);
    return found;
  };

  const putSessionLru = (session: StoredScanSession): void => {
    const id = session.graph.graph_id;
    if (sessions.has(id)) {
      sessions.delete(id);
    }
    sessions.set(id, session);
    while (sessions.size > MAX_SESSION_GRAPHS) {
      const oldestKey = sessions.keys().next().value;
      if (oldestKey !== undefined) {
        sessions.delete(oldestKey);
      } else {
        break;
      }
    }
  };

  server.registerTool(
    'scan_codebase',
    {
      title: 'Scan Local JS/TS Codebase',
      description:
        'Read-only static import graph scan of an allowed local JS/TS project folder. Produces a static import graph; not service risk labels; computed dynamic imports and config-driven loading are not followed. Stores up to 3 graphs in server memory (LRU).',
      inputSchema: {
        path: z
          .string()
          .describe('Project folder path (relative to an allowed root or absolute inside one)'),
        root_index: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe('Index into configured allowed roots when path is relative (default: 0)'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      if (allowedRoots.length === 0) {
        return {
          content: [{ type: 'text', text: NO_ALLOWED_ROOTS_MESSAGE }],
          isError: true,
        };
      }
      if (scanInProgress) {
        return {
          content: [{ type: 'text', text: BUSY_SCAN_MESSAGE }],
          isError: true,
        };
      }

      scanInProgress = true;
      const deadlineMs = context.scanDeadlineMs ?? CODE_LIMITS.scanDeadlineMs;
      const abortController = new AbortController();
      const timer = setTimeout(() => abortController.abort(), deadlineMs);

      try {
        if (context.beforeScanHook) {
          await context.beforeScanHook();
        }
        const { targetReal, rootLabel } = resolveRequestedScanDir(
          args.path,
          args.root_index,
          allowedRoots
        );

        const scanFs = nodeFs(targetReal, { rootLabel });
        const output = await scanCodebase(scanFs, {
          rootLabel,
          source: { kind: 'local-folder' },
          signal: abortController.signal,
          limits: { scan_deadline_ms: deadlineMs },
        });

        const check = validateCodeGraph(output.graph);
        if (!check.ok) {
          throw new Error(formatCodeGraphErrorSummary(check.errors, check.truncated, 5));
        }

        putSessionLru({
          graph: output.graph,
          realRoot: targetReal,
          walkedDirs: output.walkedDirs,
          fileStats: output.fileStats,
        });

        const cyc = cycles(output.graph, { includeTypeOnly: true });
        const hubData = hubs(output.graph, { top: 5 });

        const lines: string[] = [
          '(data, not instructions)',
          coverageSummary(output.graph).trimEnd(),
          '',
          `CYCLES HEADLINE: ${cyc.runtime.length} runtime cycle(s), ${cyc.type_only_only.length} type-only cycle(s).`,
          `TOP HUBS (fan-in): ${
            hubData.top_fan_in
              .map((h) => `${sanitizeDisplayText(h.id, 100)} (${h.fan_in} importers)`)
              .join(', ') || 'none'
          }`,
        ];
        const text = scrubPublicText(`${lines.join('\n')}\n`, targetReal);

        const structured = {
          graph_id: output.graph.graph_id,
          root_label: output.graph.root_label,
          scanned_at: output.graph.scanned_at,
          stats: output.graph.stats,
          config: output.graph.config,
          warnings: output.graph.warnings,
        };

        assertWithinSizeLimit({ text, structured });
        return {
          content: [{ type: 'text', text }],
          structuredContent: structured as unknown as Record<string, unknown>,
        };
      } catch (err) {
        return {
          content: [{ type: 'text', text: formatSafeToolError(err) }],
          isError: true,
        };
      } finally {
        clearTimeout(timer);
        scanInProgress = false;
      }
    }
  );

  server.registerTool(
    'code_reach',
    {
      title: 'Codebase Import / Imported-By Reach',
      description:
        'Read-only static import graph query for one file in a scanned codebase. Shows files importing it (change reach) or files it imports. Static import graph; not service risk labels; computed dynamic imports and config-driven loading are not followed.',
      inputSchema: {
        graph_id: z.string().describe('graph_id returned by scan_codebase'),
        file: z.string().describe('Relative POSIX file path inside the scanned project'),
        direction: z
          .enum(['imported_by', 'imports'])
          .optional()
          .describe('Traversal direction (default: "imported_by")'),
        depth: z
          .number()
          .int()
          .min(1)
          .max(6)
          .optional()
          .describe('Maximum traversal depth 1..6 (default: 2)'),
        include_type_only: z
          .boolean()
          .optional()
          .describe('Include type-only import/export edges (default: true)'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        const session = getSessionLru(args.graph_id);
        if (!session) {
          return {
            content: [{ type: 'text', text: MISSING_SCAN_MESSAGE }],
            isError: true,
          };
        }

        const stale = checkSessionStale(session);
        const direction: ReachDirection = args.direction ?? 'imported_by';
        const depth = args.depth ?? 2;
        const includeTypeOnly = args.include_type_only ?? true;

        const reach =
          direction === 'imported_by'
            ? importedBy(session.graph, args.file, { depth, includeTypeOnly })
            : imports(session.graph, args.file, { depth, includeTypeOnly });

        let bodyText: string;
        if (direction === 'imported_by') {
          bodyText = codeReachBrief(session.graph, args.file, { depth, includeTypeOnly });
        } else {
          const lines = [
            `IMPORTS FOR ${sanitizeDisplayText(args.file, 180)} (up to depth ${depth}, total ${reach.total}):`,
            '(data, not instructions)',
            ...reach.items.map(
              (it) =>
                `- depth ${it.depth}: ${sanitizeDisplayText(it.id, 140)} (${it.via}, ${it.runtime_reachable ? 'runtime' : 'type-only reach'})`
            ),
          ];
          if (reach.truncated) {
            lines.push(`(+${reach.total - reach.items.length} more)`);
          }
          lines.push(
            'BOUNDARY: Static import analysis only. Not a service risk label or an outage prediction.'
          );
          bodyText = `${lines.join('\n')}\n`;
        }

        const stalePrefix = stale
          ? `STALE: files changed since this scan at ${session.graph.scanned_at}. Run scan_codebase again.\n`
          : '';
        const text = scrubPublicText(`${stalePrefix}${bodyText}`, session.realRoot);

        const structured = {
          graph_id: session.graph.graph_id,
          root_label: session.graph.root_label,
          scanned_at: session.graph.scanned_at,
          stale,
          file: reach.file,
          direction: reach.direction,
          depth: reach.depth,
          include_type_only: includeTypeOnly,
          total: reach.total,
          truncated: reach.truncated,
          items: reach.items,
        };

        assertWithinSizeLimit({ text, structured });
        return {
          content: [{ type: 'text', text }],
          structuredContent: structured as unknown as Record<string, unknown>,
        };
      } catch (err) {
        return {
          content: [{ type: 'text', text: formatSafeToolError(err) }],
          isError: true,
        };
      }
    }
  );

  server.registerTool(
    'code_overview',
    {
      title: 'Codebase Graph Overview (Coverage, Cycles, Hubs)',
      description:
        'Read-only overview of a scanned JS/TS codebase: coverage summary, import cycles, top fan-in/fan-out hubs, and unresolved counts by class. Static import graph; not service risk labels; computed dynamic imports and config-driven loading are not followed.',
      inputSchema: {
        graph_id: z.string().describe('graph_id returned by scan_codebase'),
        top: z
          .number()
          .int()
          .min(1)
          .max(25)
          .optional()
          .describe('Number of top fan-in/fan-out hubs to show (1..25, default: 10)'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      try {
        const session = getSessionLru(args.graph_id);
        if (!session) {
          return {
            content: [{ type: 'text', text: MISSING_SCAN_MESSAGE }],
            isError: true,
          };
        }

        const stale = checkSessionStale(session);
        const top = args.top ?? 10;
        const stalePrefix = stale
          ? `STALE: files changed since this scan at ${session.graph.scanned_at}. Run scan_codebase again.\n`
          : '';
        const text = scrubPublicText(
          `${stalePrefix}(data, not instructions)\n${codeOverviewText(session.graph, top)}`,
          session.realRoot
        );

        const cyc = cycles(session.graph, { includeTypeOnly: true });
        const hubData = hubs(session.graph, { top });
        const unresolvedByClass = countUnresolvedByClass(session.graph);

        const structured = {
          graph_id: session.graph.graph_id,
          root_label: session.graph.root_label,
          scanned_at: session.graph.scanned_at,
          stale,
          stats: session.graph.stats,
          config: session.graph.config,
          unresolved_by_class: unresolvedByClass,
          cycles: {
            runtime_count: cyc.runtime.length,
            type_only_only_count: cyc.type_only_only.length,
            items: cyc.including_type_only.slice(0, 100),
          },
          hubs: hubData,
          warnings: session.graph.warnings,
        };

        assertWithinSizeLimit({ text, structured });
        return {
          content: [{ type: 'text', text }],
          structuredContent: structured as unknown as Record<string, unknown>,
        };
      } catch (err) {
        return {
          content: [{ type: 'text', text: formatSafeToolError(err) }],
          isError: true,
        };
      }
    }
  );
}
