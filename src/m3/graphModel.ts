import type {
  AffectedService,
  ComponentRow,
  DependencyRow,
  EngineResult,
  RiskLabel,
  Snapshot,
} from '../types.js';

export interface GraphNodeData {
  id: string;
  label: string;
  name: string;
  role: 'root' | 'affected';
  riskLabel: RiskLabel | 'Root';
  hops: number;
  owner: string;
  criticality: string;
  limitingEdge: string | null;
  x: number;
  y: number;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  contractType: string;
  strength: string;
  evidence: string;
  isDirectFirstHop: boolean;
  isLimiting: boolean;
  isCycleReturn: boolean;
}

export interface GraphModel {
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  hasCycleEdges: boolean;
}

const RISK_SORT_ORDER: Record<RiskLabel, number> = {
  High: 0,
  Degraded: 1,
  Uncertain: 2,
};

/**
 * Pure visualization model builder for the Dependency Map.
 * Reads ONLY the EngineResult and Snapshot metadata — never recalculates risk labels
 * or performs graph traversal. Deterministic hop-column positioning guarantees
 * cycles never cause layout loops.
 */
export function buildGraphModel(snapshot: Snapshot, result: EngineResult): GraphModel {
  const componentMap = new Map<string, ComponentRow>(
    snapshot.components.map((c) => [c.component_id, c])
  );
  const edgeMap = new Map<string, DependencyRow>(
    snapshot.dependencies.map((d) => [d.edge_id, d])
  );

  const rootId = result.change.component_id;
  const rootComp = componentMap.get(rootId);

  const affectedById = new Map<string, AffectedService>(
    result.affected.map((item) => [item.component_id, item])
  );

  // Group nodes by hop layer (Hop 0 = changed root; Hop 1..N = engine-computed hops).
  const layers = new Map<number, Array<{ id: string; item: AffectedService | null }>>();
  layers.set(0, [{ id: rootId, item: affectedById.get(rootId) ?? null }]);

  for (const item of result.affected) {
    if (item.component_id === rootId) continue;
    const list = layers.get(item.hops) ?? [];
    list.push({ id: item.component_id, item });
    layers.set(item.hops, list);
  }

  const colSpacing = 240;
  const rowSpacing = 92;
  const nodes: GraphNodeData[] = [];
  const displayedNodeIds = new Set<string>();
  const hopByNode = new Map<string, number>();

  const sortedHops = [...layers.keys()].sort((a, b) => a - b);
  for (const hop of sortedHops) {
    const entries = layers.get(hop)!;
    entries.sort((a, b) => {
      if (a.item && b.item) {
        const riskDiff = RISK_SORT_ORDER[a.item.label] - RISK_SORT_ORDER[b.item.label];
        if (riskDiff !== 0) return riskDiff;
      }
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });

    const totalHeight = (entries.length - 1) * rowSpacing;
    entries.forEach((entry, idx) => {
      const comp = componentMap.get(entry.id);
      const isRoot = entry.id === rootId;
      displayedNodeIds.add(entry.id);
      hopByNode.set(entry.id, hop);

      nodes.push({
        id: entry.id,
        label: comp ? `${entry.id}\n${comp.name}` : entry.id,
        name: comp?.name ?? entry.id,
        role: isRoot ? 'root' : 'affected',
        riskLabel: isRoot ? 'Root' : (entry.item?.label ?? 'Uncertain'),
        hops: hop,
        owner: comp?.owner ?? '',
        criticality: comp?.criticality ?? '',
        limitingEdge: entry.item?.limiting_edge ?? null,
        x: hop * colSpacing,
        y: idx * rowSpacing - totalHeight / 2,
      });
    });
  }

  // Collect all limiting edges and path edges directly from EngineResult.
  const limitingEdgeIds = new Set<string>();
  const pathEdgeIds = new Set<string>();
  for (const item of result.affected) {
    if (item.limiting_edge) limitingEdgeIds.add(item.limiting_edge);
    for (const eid of item.path_edges) {
      pathEdgeIds.add(eid);
    }
  }

  const edges: GraphEdgeData[] = [];
  const includedEdgeIds = new Set<string>();

  for (const eid of [...pathEdgeIds].sort()) {
    const dep = edgeMap.get(eid);
    if (!dep) continue;
    if (!displayedNodeIds.has(dep.provider_id) || !displayedNodeIds.has(dep.consumer_id)) {
      continue;
    }
    includedEdgeIds.add(eid);
    edges.push({
      id: dep.edge_id,
      source: dep.provider_id,
      target: dep.consumer_id,
      contractType: dep.contract_type,
      strength: dep.strength,
      evidence: dep.evidence,
      isDirectFirstHop: dep.provider_id === rootId,
      isLimiting: limitingEdgeIds.has(dep.edge_id),
      isCycleReturn: false,
    });
  }

  // Also include cycle-closing edges between already-displayed nodes (where target hop <= source hop)
  // so real cycles like S042 <-> S047 are visibly annotated without altering layout or labels.
  let hasCycleEdges = false;
  for (const dep of snapshot.dependencies) {
    if (includedEdgeIds.has(dep.edge_id)) continue;
    if (!displayedNodeIds.has(dep.provider_id) || !displayedNodeIds.has(dep.consumer_id)) {
      continue;
    }
    const srcHop = hopByNode.get(dep.provider_id) ?? 0;
    const tgtHop = hopByNode.get(dep.consumer_id) ?? 0;
    if (tgtHop <= srcHop && dep.provider_id !== rootId) {
      hasCycleEdges = true;
      includedEdgeIds.add(dep.edge_id);
      edges.push({
        id: dep.edge_id,
        source: dep.provider_id,
        target: dep.consumer_id,
        contractType: dep.contract_type,
        strength: dep.strength,
        evidence: dep.evidence,
        isDirectFirstHop: false,
        isLimiting: false,
        isCycleReturn: true,
      });
    }
  }

  // Ensure root component is always included even when affected is empty.
  if (nodes.length === 0 && rootComp) {
    nodes.push({
      id: rootComp.component_id,
      label: `${rootComp.component_id}\n${rootComp.name}`,
      name: rootComp.name,
      role: 'root',
      riskLabel: 'Root',
      hops: 0,
      owner: rootComp.owner,
      criticality: rootComp.criticality,
      limitingEdge: null,
      x: 0,
      y: 0,
    });
  }

  return { nodes, edges, hasCycleEdges };
}
