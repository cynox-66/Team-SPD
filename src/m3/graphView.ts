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
        this.centreScroller();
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
            'font-size': 12,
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
            'background-color': '#f4f5ef',
            'border-color': '#f4f5ef',
            'border-width': 2.5,
            'color': '#0a0a0a',
          },
        },
        {
          selector: 'node.risk-high',
          style: {
            'background-color': '#3a1518',
            'border-color': '#f87171',
            'color': '#fca5a5',
          },
        },
        {
          selector: 'node.risk-degraded',
          style: {
            'background-color': '#3a2a0a',
            'border-color': '#fbbf24',
            'color': '#fcd34d',
          },
        },
        {
          selector: 'node.risk-uncertain',
          style: {
            'background-color': '#231d4a',
            'border-color': '#818cf8',
            'border-style': 'dashed',
            'color': '#c4b5fd',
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
            'line-color': '#8a8d80',
            'target-arrow-color': '#8a8d80',
            'width': 1.8,
            'label': 'data(label)',
            'font-family': 'ui-monospace, SFMono-Regular, Menlo, monospace',
            'font-size': 9.5,
            'color': '#dcded3',
            'text-background-color': '#141414',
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
            'line-color': '#c8cabf',
            'target-arrow-color': '#c8cabf',
          },
        },
        {
          selector: 'edge.edge-limiting',
          style: {
            'line-color': '#b0b3a6',
            'target-arrow-color': '#b0b3a6',
          },
        },
        {
          selector: 'edge.edge-cycle',
          style: {
            'line-style': 'dashed',
            'line-color': '#8a8d80',
            'target-arrow-color': '#8a8d80',
            'curve-style': 'unbundled-bezier',
            'control-point-distances': [50],
            'control-point-weights': [0.5],
          },
        },
        {
          selector: '.dimmed',
          style: {
            'opacity': 0.72,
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
            'outline-color': '#d5ff40',
            'outline-offset': 2,
            'opacity': 1,
          },
        },
        {
          selector: 'edge.highlighted',
          style: {
            'line-color': '#d5ff40',
            'target-arrow-color': '#d5ff40',
            'width': 3.2,
            'color': '#e4ff7a',
            'opacity': 1,
          },
        },
        {
          selector: 'edge.selected-edge',
          style: {
            'line-color': '#f4f5ef',
            'target-arrow-color': '#f4f5ef',
            'width': 3.6,
            'color': '#f4f5ef',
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

  /* Narrow screens scroll the canvas sideways: start centred so nodes are visible. */
  private centreScroller(): void {
    const stage = this.container.parentElement;
    if (stage && stage.scrollWidth > stage.clientWidth + 1) {
      stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
    }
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
