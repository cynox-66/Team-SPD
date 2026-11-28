import './styles.css';
import snapshotData from '../../snapshot.json' with { type: 'json' };
import ch009FixtureBrief from '../../fixtures/ch009.brief.txt?raw';
import type { ContractType, Snapshot } from '../types.js';
import { EMPTY_CONSUMERS_WARNING } from '../m2/index.js';
import { generateBrief } from '../m3b/brief.js';
import { WorkbenchController, type RiskFilter, type WorkbenchState } from './controller.js';
import { clearAndAppend, el } from './dom.js';
import { DependencyGraphView } from './graphView.js';

const CHANGE_TYPE_OPTIONS = [
  'Unavailable',
  'API incompatible',
  'Data incompatible',
  'Event incompatible',
  'Auth incompatible',
  'Schema incompatible',
] as const;

const CONTRACT_TYPES: ContractType[] = ['API', 'Data', 'Event', 'Auth'];

const snapshot = snapshotData as Snapshot;

const controller = new WorkbenchController({
  snapshot,
  initialChangeId: 'CH009',
  briefGenerator: generateBrief,
  ch009FixtureBrief,
});

const appRoot = document.getElementById('app');
if (!appRoot) {
  throw new Error('Missing #app mount root');
}

// Persistent layout containers so Cytoscape canvas and focus survive updates cleanly.
const headerMetaSlot = el('div', { className: 'snapshot-meta' });
const controlBar = el('section', {
  className: 'control-bar',
  attrs: { 'aria-label': 'Change selector' },
});
const errorSlot = el('div', { attrs: { 'aria-live': 'assertive' } });
const overviewStrip = el('section', {
  className: 'overview-strip',
  attrs: { 'aria-label': 'Impact overview' },
});
const servicesFilterSlot = el('div', { className: 'filter-bar' });
const servicesListSlot = el('div', { className: 'pane-body' });
const graphCanvasEl = el('div', {
  className: 'graph-canvas',
  id: 'dependency-graph',
  attrs: { role: 'img', 'aria-label': 'Interactive dependency impact map' },
});
const graphCycleBadge = el('span', { className: 'meta-pill' });
const evidenceBodySlot = el('div', { className: 'pane-body' });
const rulesPanelSlot = el('div', { className: 'secondary-panel' });
const briefPanelSlot = el('div', { className: 'secondary-panel' });

const graphView = new DependencyGraphView(graphCanvasEl, {
  onSelectService: (id) => controller.selectService(id),
  onSelectEdge: (edgeId) => controller.selectEdge(edgeId),
});

// Build static application shell once.
const header = el('header', { className: 'app-header' }, [
  el('div', { className: 'brand-group' }, [
    el('h1', { className: 'brand-title' }, ['Faultline']),
    el('span', { className: 'brand-subtitle' }, [
      'Read-only change planning workspace · PS-04',
    ]),
  ]),
  headerMetaSlot,
]);

const graphToolbar = el('div', { className: 'graph-toolbar' }, [
  graphCycleBadge,
  el(
    'button',
    {
      className: 'btn btn-sm',
      attrs: { type: 'button', 'aria-label': 'Zoom in' },
      on: { click: () => graphView.zoomIn() },
    },
    ['Zoom +']
  ),
  el(
    'button',
    {
      className: 'btn btn-sm',
      attrs: { type: 'button', 'aria-label': 'Zoom out' },
      on: { click: () => graphView.zoomOut() },
    },
    ['Zoom −']
  ),
  el(
    'button',
    {
      className: 'btn btn-sm',
      attrs: { type: 'button', 'aria-label': 'Fit graph to view' },
      on: { click: () => graphView.fit() },
    },
    ['Fit']
  ),
  el(
    'button',
    {
      className: 'btn btn-sm',
      attrs: { type: 'button', 'aria-label': 'Clear selection' },
      on: { click: () => controller.selectService(null) },
    },
    ['Clear']
  ),
]);

const graphLegend = el('div', { className: 'graph-legend' }, [
  el('span', { className: 'legend-item' }, [
    el('span', { className: 'legend-swatch swatch-root' }),
    'Changed root (Hop 0)',
  ]),
  el('span', { className: 'legend-item' }, [
    el('span', { className: 'legend-swatch swatch-high' }),
    'High',
  ]),
  el('span', { className: 'legend-item' }, [
    el('span', { className: 'legend-swatch swatch-degraded' }),
    'Degraded',
  ]),
  el('span', { className: 'legend-item' }, [
    el('span', { className: 'legend-swatch swatch-uncertain' }),
    'Uncertain',
  ]),
  el('span', { className: 'legend-item' }, ['Direction: provider → consumer']),
  el('span', { className: 'legend-item' }, ['Thick border = direct hop 1']),
]);

const mainWorkbench = el('main', { className: 'workbench-grid' }, [
  el('section', { className: 'pane', attrs: { 'aria-label': 'Affected services' } }, [
    el('div', { className: 'pane-header' }, [el('h2', {}, ['Affected services'])]),
    servicesFilterSlot,
    servicesListSlot,
  ]),
  el('section', { className: 'pane graph-pane', attrs: { 'aria-label': 'Dependency map' } }, [
    el('div', { className: 'pane-header' }, [
      el('h2', {}, ['Dependency map']),
      graphToolbar,
    ]),
    el('div', { className: 'graph-stage' }, [graphCanvasEl]),
    graphLegend,
  ]),
  el('section', {
    className: 'pane pane-evidence',
    attrs: { 'aria-label': 'Evidence inspector' },
  }, [
    el('div', { className: 'pane-header' }, [el('h2', {}, ['Evidence inspector'])]),
    evidenceBodySlot,
  ]),
]);

const secondarySection = el('section', {
  className: 'secondary-grid',
  attrs: { 'aria-label': 'Rules and coding-agent brief' },
}, [rulesPanelSlot, briefPanelSlot]);

const footer = el('footer', { className: 'app-footer' }, [
  el('span', {}, [
    'Rule R6 boundary: Outputs are simulated risk exposure from the supplied dependency table, not real outage predictions.',
  ]),
  el('span', {}, [
    'Dataset-only analysis (no source code, files, or tests inspected). Evidence text is rendered strictly as plain text.',
  ]),
]);

appRoot.append(header, controlBar, errorSlot, overviewStrip, mainWorkbench, secondarySection, footer);

// Helper lookups from snapshot.
const componentMap = new Map(snapshot.components.map((c) => [c.component_id, c]));
const edgeMap = new Map(snapshot.dependencies.map((d) => [d.edge_id, d]));

function riskPill(label: 'High' | 'Degraded' | 'Uncertain'): HTMLElement {
  return el('span', { className: `risk-pill risk-pill-${label.toLowerCase()}` }, [label]);
}

async function copyText(text: string, button: HTMLButtonElement): Promise<void> {
  let copied = false;

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    try {
      area.select();
      copied = document.execCommand('copy') === true;
    } catch {
      copied = false;
    } finally {
      if (area.parentNode) {
        area.parentNode.removeChild(area);
      }
    }
  }

  button.textContent = copied ? 'Copied' : 'Copy failed';
  setTimeout(() => {
    button.textContent = 'Copy brief';
  }, 1500);
}

function renderHeaderMeta(state: WorkbenchState): void {
  const pills = [
    el('span', { className: 'meta-pill mono' }, [snapshot.snapshot_id]),
    el('span', { className: 'meta-pill tabular' }, [
      `${snapshot.components.length} services · ${snapshot.dependencies.length} edges · ${snapshot.changes.length} practice changes`,
    ]),
  ];
  if (state.rulesModified) {
    pills.push(
      el('span', { className: 'meta-pill meta-pill-warn' }, ['Modified assumptions active'])
    );
  }
  clearAndAppend(headerMetaSlot, pills);
}

function renderControlBar(state: WorkbenchState): void {
  const modeToggle = el('div', { className: 'segmented', attrs: { role: 'group', 'aria-label': 'Input mode' } }, [
    el(
      'button',
      {
        attrs: { type: 'button', 'aria-pressed': String(state.mode === 'practice') },
        on: { click: () => controller.setMode('practice') },
      },
      [`Practice changes (${snapshot.changes.length})`]
    ),
    el(
      'button',
      {
        attrs: { type: 'button', 'aria-pressed': String(state.mode === 'custom') },
        on: { click: () => controller.setMode('custom') },
      },
      ['Custom unseen change']
    ),
  ]);

  if (state.mode === 'practice') {
    const selectEl = el('select', {
      id: 'practice-change-select',
      on: {
        change: (ev) => {
          const val = (ev.target as HTMLSelectElement).value;
          controller.selectPracticeChange(val);
        },
      },
    });

    for (const ch of snapshot.changes) {
      const comp = componentMap.get(ch.component_id);
      const label = `${ch.change_id} — ${ch.component_id} ${comp?.name ?? ''} · ${ch.change_type}`;
      const opt = el('option', { attrs: { value: ch.change_id } }, [label]);
      if (ch.change_id === state.selectedChangeId) opt.selected = true;
      selectEl.appendChild(opt);
    }

    const activeChange = snapshot.changes.find((c) => c.change_id === state.selectedChangeId);
    const activeComp = activeChange ? componentMap.get(activeChange.component_id) : undefined;

    const metaNodes = activeChange
      ? [
          el('div', { className: 'change-meta-line' }, [
            el('span', {}, ['Service: ', el('strong', { className: 'mono' }, [activeChange.component_id]), ' ', activeComp?.name ?? '']),
            el('span', {}, ['Type: ', el('strong', {}, [activeChange.change_type])]),
            activeChange.urgency ? el('span', {}, ['Urgency: ', el('strong', {}, [activeChange.urgency])]) : null,
            activeComp?.owner ? el('span', {}, ['Owner: ', activeComp.owner]) : null,
            activeChange.description ? el('span', {}, ['Note: ', activeChange.description]) : null,
          ]),
        ]
      : [];

    clearAndAppend(controlBar, [
      el('div', { className: 'control-row' }, [
        modeToggle,
        el('div', { className: 'field field-grow' }, [
          el('label', { attrs: { for: 'practice-change-select' } }, ['Select practice change']),
          selectEl,
        ]),
      ]),
      ...metaNodes,
    ]);
    return;
  }

  // Custom unseen change form
  const datalist = el('datalist', { id: 'service-id-options' });
  for (const comp of snapshot.components) {
    datalist.appendChild(
      el('option', { attrs: { value: comp.component_id } }, [`${comp.component_id} — ${comp.name}`])
    );
  }

  const serviceInput = el('input', {
    id: 'custom-service-input',
    attrs: {
      type: 'text',
      list: 'service-id-options',
      placeholder: 'e.g. S004',
      value: state.customComponentId,
      autocomplete: 'off',
    },
  });

  const typeSelect = el('select', { id: 'custom-type-select' });
  for (const ct of CHANGE_TYPE_OPTIONS) {
    const opt = el('option', { attrs: { value: ct } }, [ct]);
    if (ct === state.customChangeType) opt.selected = true;
    typeSelect.appendChild(opt);
  }

  const submitForm = (ev: Event) => {
    ev.preventDefault();
    controller.runCustomChange(serviceInput.value, typeSelect.value);
  };

  const form = el(
    'form',
    { className: 'control-row', on: { submit: submitForm } },
    [
      modeToggle,
      el('div', { className: 'field' }, [
        el('label', { attrs: { for: 'custom-service-input' } }, ['Service ID']),
        serviceInput,
        datalist,
      ]),
      el('div', { className: 'field' }, [
        el('label', { attrs: { for: 'custom-type-select' } }, ['Change type']),
        typeSelect,
      ]),
      el(
        'button',
        { className: 'btn btn-primary', attrs: { type: 'submit' } },
        ['Analyse change']
      ),
    ]
  );

  clearAndAppend(controlBar, [form]);
}

function renderError(state: WorkbenchState): void {
  if (!state.error) {
    clearAndAppend(errorSlot, []);
    return;
  }
  clearAndAppend(errorSlot, [
    el('div', { className: 'error-banner', attrs: { role: 'alert' } }, [
      'Input error: ',
      state.error,
      '. Choose a valid component ID from the 60 supplied services (S001–S060) and a supported change type.',
    ]),
  ]);
}

function renderOverview(state: WorkbenchState): void {
  const res = state.result;
  if (!res) {
    clearAndAppend(overviewStrip, [
      el('span', { className: 'brand-subtitle' }, ['Resolve the input error above to view impact results.']),
    ]);
    return;
  }

  const rootComp = componentMap.get(res.change.component_id);
  const titleText = rootComp
    ? `${res.change.component_id} ${rootComp.name}`
    : res.change.component_id;

  const isEmpty = res.affected.length === 0;

  clearAndAppend(overviewStrip, [
    el('div', { className: 'overview-target' }, [
      el('span', { className: 'overview-target-name' }, [titleText]),
      el('span', { className: 'meta-pill' }, [res.change.change_type]),
      res.change.change_id ? el('span', { className: 'meta-pill mono' }, [res.change.change_id]) : null,
      isEmpty ? el('span', { className: 'meta-pill' }, ['No consumers found under the current rules.']) : null,
    ]),
    el('div', { className: 'overview-counts tabular' }, [
      el('span', { className: 'count-chip' }, ['Affected: ', String(res.affected.length)]),
      el('span', { className: 'count-chip count-chip-high' }, ['High: ', String(res.counts.High)]),
      el('span', { className: 'count-chip count-chip-degraded' }, [
        'Degraded: ',
        String(res.counts.Degraded),
      ]),
      el('span', { className: 'count-chip count-chip-uncertain' }, [
        'Uncertain: ',
        String(res.counts.Uncertain),
      ]),
    ]),
  ]);
}

function renderAffectedServices(state: WorkbenchState): void {
  const res = state.result;
  if (!res) {
    clearAndAppend(servicesFilterSlot, []);
    clearAndAppend(servicesListSlot, []);
    return;
  }

  const filters: Array<{ id: RiskFilter; label: string; count: number }> = [
    { id: 'All', label: 'All', count: res.affected.length },
    { id: 'High', label: 'High', count: res.counts.High },
    { id: 'Degraded', label: 'Degraded', count: res.counts.Degraded },
    { id: 'Uncertain', label: 'Uncertain', count: res.counts.Uncertain },
  ];

  const pillRow = el(
    'div',
    { className: 'filter-pills', attrs: { role: 'group', 'aria-label': 'Filter by risk label' } },
    filters.map((f) =>
      el(
        'button',
        {
          className: 'filter-pill tabular',
          attrs: { type: 'button', 'aria-pressed': String(state.riskFilter === f.id) },
          on: { click: () => controller.setRiskFilter(f.id) },
        },
        [`${f.label} (${f.count})`]
      )
    )
  );

  // Preserve search input focus if already focused.
  const existingSearch = document.getElementById('service-filter-input') as HTMLInputElement | null;
  if (existingSearch && document.activeElement === existingSearch) {
    servicesFilterSlot.replaceChild(pillRow, servicesFilterSlot.firstChild!);
  } else {
    const searchInput = el('input', {
      id: 'service-filter-input',
      className: 'search-input',
      attrs: {
        type: 'search',
        placeholder: 'Filter by service ID, name, or owner...',
        'aria-label': 'Filter affected services',
        value: state.searchQuery,
      },
      on: {
        input: (ev) => controller.setSearchQuery((ev.target as HTMLInputElement).value),
      },
    });
    clearAndAppend(servicesFilterSlot, [pillRow, searchInput]);
  }

  if (res.affected.length === 0) {
    const warningMsg = res.warnings.includes(EMPTY_CONSUMERS_WARNING)
      ? 'No consumers found under the current rules.'
      : 'No consumers found under the current rules.';
    clearAndAppend(servicesListSlot, [
      el('div', { className: 'empty-banner', attrs: { role: 'status' } }, [
        el('strong', {}, [warningMsg]),
        el('p', {}, [
          'This reflects only the supplied dependency table and active rule settings (such as first-hop contract matching). Try switching to Unavailable or reviewing the Rules panel below.',
        ]),
      ]),
    ]);
    return;
  }

  const query = state.searchQuery.trim().toLowerCase();
  const filtered = res.affected.filter((item) => {
    if (state.riskFilter !== 'All' && item.label !== state.riskFilter) return false;
    if (!query) return true;
    const comp = componentMap.get(item.component_id);
    const haystack = [
      item.component_id,
      comp?.name ?? '',
      comp?.owner ?? '',
      comp?.criticality ?? '',
      item.limiting_edge ?? '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });

  if (filtered.length === 0) {
    clearAndAppend(servicesListSlot, [
      el('div', { className: 'empty-banner' }, [
        el('strong', {}, ['No affected services match the active filter.']),
        el('p', {}, ['Reset the risk filter or clear the search box to see all affected services.']),
      ]),
    ]);
    return;
  }

  const ul = el('ul', { className: 'service-list' });
  for (const item of filtered) {
    const comp = componentMap.get(item.component_id);
    const isSelected = state.selectedServiceId === item.component_id && !state.selectedEdgeId;
    const btn = el(
      'button',
      {
        className: 'service-row-btn',
        attrs: {
          type: 'button',
          'aria-current': isSelected ? 'true' : 'false',
        },
        on: { click: () => controller.selectService(item.component_id) },
      },
      [
        el('div', { className: 'service-row-top' }, [
          el('span', { className: 'service-name-group' }, [
            el('span', { className: 'service-id' }, [item.component_id]),
            el('span', { className: 'service-name' }, [comp?.name ?? item.component_id]),
          ]),
          riskPill(item.label),
        ]),
        el('div', { className: 'service-row-meta tabular' }, [
          el('span', {}, [`Hop ${item.hops}`]),
          comp?.owner ? el('span', {}, [comp.owner]) : null,
          comp?.criticality ? el('span', {}, [comp.criticality]) : null,
          el('span', { className: 'mono' }, [
            item.limiting_edge ? `Limiting: ${item.limiting_edge}` : 'No weaker edge',
          ]),
        ]),
      ]
    );
    ul.appendChild(el('li', {}, [btn]));
  }

  clearAndAppend(servicesListSlot, [ul]);
}

function renderEvidenceInspector(state: WorkbenchState): void {
  const res = state.result;
  if (!res) {
    clearAndAppend(evidenceBodySlot, []);
    return;
  }

  // Case 1: User tapped a specific edge on the graph
  if (state.selectedEdgeId) {
    const edge = edgeMap.get(state.selectedEdgeId);
    if (edge) {
      const prov = componentMap.get(edge.provider_id);
      const cons = componentMap.get(edge.consumer_id);
      const limitedServices = res.affected.filter((a) => a.limiting_edge === edge.edge_id);

      clearAndAppend(evidenceBodySlot, [
        el('div', { className: 'evidence-section' }, [
          el('div', { className: 'service-row-top' }, [
            el('strong', { className: 'mono' }, [`Edge ${edge.edge_id}`]),
            el(
              'button',
              {
                className: 'btn btn-sm',
                attrs: { type: 'button' },
                on: { click: () => controller.selectEdge(null) },
              },
              ['Back to service']
            ),
          ]),
          el('dl', { className: 'kv-grid' }, [
            el('dt', {}, ['Provider']),
            el('dd', {}, [`${edge.provider_id} ${prov?.name ?? ''}`.trim()]),
            el('dt', {}, ['Consumer']),
            el('dd', {}, [`${edge.consumer_id} ${cons?.name ?? ''}`.trim()]),
            el('dt', {}, ['Direction']),
            el('dd', {}, [`${edge.provider_id} → ${edge.consumer_id}`]),
            el('dt', {}, ['Contract']),
            el('dd', {}, [edge.contract_type]),
            el('dt', {}, ['Strength']),
            el('dd', {}, [edge.strength]),
            el('dt', {}, ['Evidence']),
            el('dd', {}, [edge.evidence]),
            el('dt', {}, ['Limits']),
            el('dd', { className: 'tabular' }, [
              limitedServices.length > 0
                ? `${limitedServices.length} affected service(s): ${limitedServices.map((s) => s.component_id).join(', ')}`
                : 'Not the limiting edge for any affected service',
            ]),
          ]),
        ]),
      ]);
      return;
    }
  }

  // Case 2: Empty result
  if (res.affected.length === 0) {
    clearAndAppend(evidenceBodySlot, [
      el('div', { className: 'empty-banner' }, [
        el('strong', {}, ['No consumers found under the current rules.']),
        el('p', {}, ['Select a change with downstream impact to inspect hop-by-hop path evidence.']),
      ]),
    ]);
    return;
  }

  // Case 3: Service evidence view
  const ev = state.selectedEvidence;
  if (!ev) {
    clearAndAppend(evidenceBodySlot, [
      el('p', { className: 'brand-subtitle' }, [
        'Select any affected service from the list or dependency map to inspect its path and limiting edge.',
      ]),
    ]);
    return;
  }

  const pathList = el('ol', { className: 'path-list' });
  for (const step of ev.pathDetails) {
    pathList.appendChild(
      el(
        'li',
        {
          className: step.isLimiting ? 'path-step path-step-limiting' : 'path-step',
        },
        [
          el('div', { className: 'path-step-header' }, [
            el('span', { className: 'mono' }, [`Hop ${step.hop} · ${step.edge.edge_id}`]),
            step.isLimiting ? el('span', { className: 'limiting-badge' }, ['Limiting edge']) : null,
          ]),
          el('div', { className: 'path-step-route' }, [
            `${step.edge.provider_id} (${step.providerName}) → ${step.edge.consumer_id} (${step.consumerName})`,
          ]),
          el('div', { className: 'path-step-attrs' }, [
            el('span', {}, [`Contract: ${step.edge.contract_type}`]),
            el('span', {}, [`Strength: ${step.edge.strength}`]),
            el('span', {}, [`Evidence: ${step.edge.evidence}`]),
          ]),
        ]
      )
    );
  }

  const verifyBlock =
    res.verify_first.length > 0
      ? el('div', { className: 'verify-first-block' }, [
          el('h3', {}, ['Verify first (engine sensitivity)']),
          el('p', { className: 'verify-note' }, [
            'Deterministic count of services whose presence or label changes if each uncertain edge is confirmed or absent. Not a probability.',
          ]),
          ...res.verify_first.map((vf) =>
            el('div', { className: 'verify-item' }, [
              el('strong', { className: 'mono' }, [vf.edge_id]),
              ` · score ${vf.score} (confirmed changes: ${vf.if_confirmed_changes.join(', ') || 'none'}; absent changes: ${vf.if_absent_changes.join(', ') || 'none'})`,
            ])
          ),
        ])
      : null;

  clearAndAppend(evidenceBodySlot, [
    el('div', { className: 'evidence-section' }, [
      el('div', { className: 'service-row-top' }, [
        el('span', { className: 'service-name-group' }, [
          el('span', { className: 'service-id' }, [ev.service.component_id]),
          el('span', { className: 'service-name' }, [ev.component?.name ?? ev.service.component_id]),
        ]),
        riskPill(ev.service.label),
      ]),
      el('dl', { className: 'kv-grid tabular' }, [
        el('dt', {}, ['Hops']),
        el('dd', {}, [String(ev.service.hops)]),
        el('dt', {}, ['Owner']),
        el('dd', {}, [ev.component?.owner || 'Not listed']),
        el('dt', {}, ['Criticality']),
        el('dd', {}, [ev.component?.criticality || 'Not listed']),
        el('dt', {}, ['Limiting edge']),
        el('dd', { className: 'mono' }, [ev.service.limiting_edge ?? 'None (High)']),
      ]),
      el('div', { className: 'evidence-summary-box' }, [ev.explanation]),
      ev.pathDetails.length > 0 ? pathList : null,
      verifyBlock,
    ]),
  ]);
}

function renderRulesPanel(state: WorkbenchState): void {
  const { rules, rulesModified } = state;

  const schemaOptions = CONTRACT_TYPES.map((ct) => {
    const checked = rules.schema_incompatible_first_hop_types.includes(ct);
    const input = el('input', {
      attrs: { type: 'checkbox', value: ct },
      on: { change: () => controller.toggleSchemaContractType(ct) },
    });
    input.checked = checked;
    return el('label', { className: 'rule-option' }, [input, ct]);
  });

  const orderRadio1 = el('input', {
    attrs: { type: 'radio', name: 'label-order', value: 'High>Degraded>Uncertain' },
    on: { change: () => controller.setLabelOrder('High>Degraded>Uncertain') },
  });
  orderRadio1.checked = rules.label_order === 'High>Degraded>Uncertain';

  const orderRadio2 = el('input', {
    attrs: { type: 'radio', name: 'label-order', value: 'High>Uncertain>Degraded' },
    on: { change: () => controller.setLabelOrder('High>Uncertain>Degraded') },
  });
  orderRadio2.checked = rules.label_order === 'High>Uncertain>Degraded';

  const rootCheckbox = el('input', {
    attrs: { type: 'checkbox' },
    on: {
      change: (ev) => controller.setRootListedInAffected((ev.target as HTMLInputElement).checked),
    },
  });
  rootCheckbox.checked = rules.root_listed_in_affected;

  clearAndAppend(rulesPanelSlot, [
    el('div', { className: 'secondary-header' }, [
      el('h2', {}, ['Rules & assumptions (re-runs M2 engine)']),
      el(
        'button',
        {
          className: 'btn btn-sm',
          attrs: { type: 'button', ...(rulesModified ? {} : { disabled: 'true' }) },
          on: { click: () => controller.resetRules() },
        },
        ['Reset defaults']
      ),
    ]),
    el('div', { className: 'rules-group' }, [
      el('fieldset', { className: 'rule-fieldset' }, [
        el('legend', {}, ['Label precedence (R5 open question)']),
        el('div', { className: 'rule-options' }, [
          el('label', { className: 'rule-option' }, [orderRadio1, 'High > Degraded > Uncertain (default)']),
          el('label', { className: 'rule-option' }, [orderRadio2, 'High > Uncertain > Degraded']),
        ]),
        el('p', { className: 'rule-hint' }, [
          'Unconfirmed by organizers. Changing this re-runs the engine and affects 4 practice changes (14 labels).',
        ]),
      ]),
      el('fieldset', { className: 'rule-fieldset' }, [
        el('legend', {}, ['Schema incompatible first-hop types (R2 open question)']),
        el('div', { className: 'rule-options' }, schemaOptions),
        el('p', { className: 'rule-hint' }, [
          'Default: Data only. Adjusting this changes which first-hop edges Schema incompatible reaches.',
        ]),
      ]),
      el('fieldset', { className: 'rule-fieldset' }, [
        el('legend', {}, ['Root service listing (R5 open question)']),
        el('div', { className: 'rule-options' }, [
          el('label', { className: 'rule-option' }, [
            rootCheckbox,
            'Include changed service itself in affected list (default: off)',
          ]),
        ]),
      ]),
    ]),
  ]);
}

function renderBriefPanel(state: WorkbenchState): void {
  const brief = state.brief;
  if (!brief) {
    clearAndAppend(briefPanelSlot, [
      el('div', { className: 'secondary-header' }, [el('h2', {}, ['Coding-agent brief'])]),
      el('p', { className: 'brief-status' }, ['No brief available while the input has an error.']),
    ]);
    return;
  }

  const copyBtn = el(
    'button',
    {
      className: 'btn btn-sm',
      attrs: { type: 'button' },
    },
    ['Copy brief']
  );
  copyBtn.addEventListener('click', () => {
    void copyText(brief.text, copyBtn);
  });

  clearAndAppend(briefPanelSlot, [
    el('div', { className: 'secondary-header' }, [
      el('h2', {}, ['Coding-agent brief']),
      copyBtn,
    ]),
    el('p', { className: 'brief-status' }, [brief.statusNote]),
    el('pre', { className: 'brief-pre', id: 'agent-brief-text' }, [brief.text]),
  ]);
}

function renderAll(state: WorkbenchState): void {
  renderHeaderMeta(state);
  renderControlBar(state);
  renderError(state);
  renderOverview(state);
  renderAffectedServices(state);
  renderEvidenceInspector(state);
  renderRulesPanel(state);
  renderBriefPanel(state);

  graphCycleBadge.textContent = state.graph?.hasCycleEdges
    ? 'Cycle detected & bounded'
    : 'Acyclic subgraph';
  graphCycleBadge.style.display = state.graph ? 'inline-flex' : 'none';

  graphView.render(state.graph, state.result, state.selectedServiceId, state.selectedEdgeId);
}

controller.subscribe(renderAll);
renderAll(controller.getState());
