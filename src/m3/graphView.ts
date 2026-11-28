import cytoscape, { type Core, type ElementDefinition } from 'cytoscape';
import type { EngineResult } from '../types.js';
import type { GraphModel } from './graphModel.js';

export interface GraphViewCallbacks {
  onSelectService: (componentId: string | null) => void;
  onSelectEdge: (edgeId: string | null) => void;
}

export class DependencyGraphView {
  private cy: Core | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private readonly container: HTMLElement;
  private readonly callbacks: GraphViewCallbacks;
  private lastGraphKey = '';

  constructor(container: HTMLElement, callbacks: GraphViewCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (!this.cy) return;
        this.cy.resize();
        this.cy.fit(undefined, 28);
      });
      this.resizeObserver.observe(this.container);
    }
  }

  render(
    graph: GraphModel | null,
    result: EngineResult | null,
    selectedServiceId: string | null,
    selectedEdgeId: string | null
  ): void {
    if (!graph || !result) {
      this.destroy();
      return;
    }

    const graphKey = JSON.stringify({
      root: result.change.component_id,
      type: result.change.change_type,
      rules: result.rules,
      nodes: graph.nodes.map((n) => [n.id, n.riskLabel, n.hops]),
      edges: graph.edges.map((e) => [e.id, e.isLimiting, e.isCycleReturn]),
    });

    if (!this.cy || graphKey !== this.lastGraphKey) {
      this.lastGraphKey = graphKey;
      this.mountGraph(graph, result);
    }

    this.applyHighlight(result, selectedServiceId, selectedEdgeId);
  }

  private mountGraph(graph: GraphModel, result: EngineResult): void {
    this.destroy();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const transitionMs = prefersReducedMotion ? 0 : 150;

    const elements: ElementDefinition[] = [
      ...graph.nodes.map((n) => ({
        data: {
          id: n.id,
          label: n.label,
          riskLabel: n.riskLabel,
          hops: n.hops,
        },
        position: { x: n.x, y: n.y },
        classes: [
          `risk-${n.riskLabel.toLowerCase()}`,
          n.hops === 1 ? 'hop-direct' : n.hops > 1 ? 'hop-indirect' : 'hop-root',
        ].join(' '),
      })),
      ...graph.edges.map((e) => ({
        data: {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.id,
          contractType: e.contractType,
          strength: e.strength,
          evidence: e.evidence,
        },
        classes: [
          e.isDirectFirstHop ? 'edge-direct' : 'edge-indirect',
          e.isLimiting ? 'edge-limiting' : '',
          e.isCycleReturn ? 'edge-cycle' : '',
        ]
          .filter(Boolean)
          .join(' '),
      })),
    ];

    this.cy = cytoscape({
      container: this.container,
      elements,
      layout: {
        name: 'preset',
        fit: true,
        padding: 36,
      },
      minZoom: 0.25,
      maxZoom: 2.5,
      style: [
        {
          selector: 'node',
          style: {
            'shape': 'round-rectangle',
            'width': 152,
            'height': 48,
            'label': 'data(label)',
            'text-wrap': 'wrap',
            'text-max-width': '138px',
            'text-valign': 'center',
            'text-halign': 'center',
            'font-family': 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            'font-size': 11,
            'font-weight': 600,
            'line-height': 1.25,
            'border-width': 1.5,
            'padding': '6px',
            'transition-property': 'opacity, border-width',
            'transition-duration': transitionMs,
          },
        },
        {
          selector: 'node.risk-root',
          style: {
            'background-color': '#0f172a',
            'border-color': '#0f172a',
            'border-width': 2.5,
            'color': '#ffffff',
          },
        },
        {
          selector: 'node.risk-high',
          style: {
            'background-color': '#fef2f2',
            'border-color': '#dc2626',
            'color': '#7f1d1d',
          },
        },
        {
          selector: 'node.risk-degraded',
          style: {
            'background-color': '#fffbeb',
            'border-color': '#d97706',
            'color': '#78350f',
          },
        },
        {
          selector: 'node.risk-uncertain',
          style: {
            'background-color': '#eef2ff',
            'border-color': '#4f46e5',
            'border-style': 'dashed',
            'color': '#312e81',
          },
        },
        {
          selector: 'node.hop-direct',
          style: {
            'border-width': 2.5,
          },
        },
        {
          selector: 'edge',
          style: {
            'curve-style': 'bezier',
            'target-arrow-shape': 'triangle',
            'arrow-scale': 0.9,
            'line-color': '#94a3b8',
            'target-arrow-color': '#94a3b8',
            'width': 1.8,
            'label': 'data(label)',
            'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
            'font-size': 9.5,
            'color': '#475569',
            'text-background-color': '#ffffff',
            'text-background-opacity': 0.9,
            'text-background-padding': '2px',
            'text-rotation': 'none',
            'transition-property': 'opacity, width, line-color',
            'transition-duration': transitionMs,
          },
        },
        {
          selector: 'edge.edge-direct',
          style: {
            'width': 3,
            'line-color': '#334155',
            'target-arrow-color': '#334155',
          },
        },
        {
          selector: 'edge.edge-limiting',
          style: {
            'line-color': '#475569',
            'target-arrow-color': '#475569',
          },
        },
        {
          selector: 'edge.edge-cycle',
          style: {
            'line-style': 'dashed',
            'line-color': '#94a3b8',
            'target-arrow-color': '#94a3b8',
            'curve-style': 'unbundled-bezier',
            'control-point-distances': [50],
            'control-point-weights': [0.5],
          },
        },
        {
          selector: '.dimmed',
          style: {
            'opacity': 0.22,
          },
        },
        {
          selector: 'node.highlighted',
          style: {
            'border-width': 3,
            'opacity': 1,
          },
        },
        {
          selector: 'node.selected-target',
          style: {
            'border-width': 3.5,
            'outline-width': 3,
            'outline-color': '#2563eb',
            'outline-offset': 2,
            'opacity': 1,
          },
        },
        {
          selector: 'edge.highlighted',
          style: {
            'line-color': '#2563eb',
            'target-arrow-color': '#2563eb',
            'width': 3.2,
            'color': '#1d4ed8',
            'opacity': 1,
          },
        },
        {
          selector: 'edge.selected-edge',
          style: {
            'line-color': '#0f172a',
            'target-arrow-color': '#0f172a',
            'width': 3.6,
            'color': '#0f172a',
            'opacity': 1,
          },
        },
      ],
    });

    this.cy.on('tap', 'node', (evt) => {
      const id = evt.target.id();
      if (id === result.change.component_id && !result.rules.root_listed_in_affected) {
        this.callbacks.onSelectService(null);
      } else {
        this.callbacks.onSelectService(id);
      }
    });

    this.cy.on('tap', 'edge', (evt) => {
      this.callbacks.onSelectEdge(evt.target.id());
    });

    this.cy.on('tap', (evt) => {
      if (evt.target === this.cy) {
        this.callbacks.onSelectService(null);
      }
    });
  }

  private applyHighlight(
    result: EngineResult,
    selectedServiceId: string | null,
    selectedEdgeId: string | null
  ): void {
    if (!this.cy) return;

    this.cy.elements().removeClass('dimmed highlighted selected-target selected-edge');

    if (selectedEdgeId) {
      const edge = this.cy.getElementById(selectedEdgeId);
      if (edge.length > 0) {
        this.cy.elements().addClass('dimmed');
        edge.removeClass('dimmed').addClass('selected-edge');
        edge.connectedNodes().removeClass('dimmed').addClass('highlighted');
      }
      return;
    }

    if (selectedServiceId) {
      const item = result.affected.find((a) => a.component_id === selectedServiceId);
      if (!item) return;

      this.cy.elements().addClass('dimmed');

      const rootNode = this.cy.getElementById(result.change.component_id);
      rootNode.removeClass('dimmed').addClass('highlighted');

      const targetNode = this.cy.getElementById(selectedServiceId);
      targetNode.removeClass('dimmed').addClass('selected-target');

      for (const edgeId of item.path_edges) {
        const edge = this.cy.getElementById(edgeId);
        if (edge.length > 0) {
          edge.removeClass('dimmed').addClass('highlighted');
          edge.connectedNodes().removeClass('dimmed').addClass('highlighted');
        }
      }
    }
  }

  zoomIn(): void {
    if (!this.cy) return;
    this.cy.zoom({
      level: Math.min(this.cy.maxZoom(), this.cy.zoom() * 1.25),
      renderedPosition: {
        x: this.container.clientWidth / 2,
        y: this.container.clientHeight / 2,
      },
    });
  }

  zoomOut(): void {
    if (!this.cy) return;
    this.cy.zoom({
      level: Math.max(this.cy.minZoom(), this.cy.zoom() / 1.25),
      renderedPosition: {
        x: this.container.clientWidth / 2,
        y: this.container.clientHeight / 2,
      },
    });
  }

  fit(): void {
    if (!this.cy) return;
    this.cy.fit(undefined, 36);
  }

  destroy(): void {
    if (this.cy) {
      this.cy.destroy();
      this.cy = null;
    }
    this.lastGraphKey = '';
  }
}
