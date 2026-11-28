import { createHash } from 'node:crypto';
import type {
  ChangeRow,
  ComponentRow,
  ContractType,
  DependencyRow,
  Evidence,
  Snapshot,
  Strength,
  TelemetryRow,
  ValidationErrorItem,
  ValidationResult,
} from '../types.js';

export interface RawSheetRow {
  rowNumber: number;
  values: Record<string, unknown>;
}

export interface RawWorkbookData {
  components?: RawSheetRow[];
  dependencies?: RawSheetRow[];
  telemetry?: RawSheetRow[];
  changes?: RawSheetRow[];
}

const VALID_CONTRACT_TYPES = new Set<ContractType>(['API', 'Data', 'Event', 'Auth']);
const VALID_STRENGTHS = new Set<Strength>(['Hard', 'Soft', 'Unknown']);
const VALID_EVIDENCE = new Set<Evidence>(['Confirmed', 'Observed', 'Inferred']);

function asTrimmedString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object' && value !== null && 'text' in value) {
    return String((value as { text: unknown }).text ?? '').trim();
  }
  return String(value).trim();
}

function asFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || asTrimmedString(value) === '') {
    return null;
  }
  const num = typeof value === 'number' ? value : Number(asTrimmedString(value));
  return Number.isFinite(num) ? num : null;
}

function validateComponents(
  rows: RawSheetRow[] | undefined,
  errors: ValidationErrorItem[]
): { components: ComponentRow[]; componentIds: Set<string> } {
  const components: ComponentRow[] = [];
  const componentIds = new Set<string>();

  if (!rows) {
    errors.push({ sheet: 'Components', row: 1, message: 'Missing required sheet: Components' });
    return { components, componentIds };
  }

  for (const { rowNumber, values } of rows) {
    const component_id = asTrimmedString(values.component_id);
    if (!component_id) {
      errors.push({ sheet: 'Components', row: rowNumber, message: 'Missing component_id' });
      continue;
    }
    if (componentIds.has(component_id)) {
      errors.push({
        sheet: 'Components',
        row: rowNumber,
        message: `Duplicate component_id "${component_id}"`,
      });
      continue;
    }

    const name = asTrimmedString(values.name);
    if (!name) {
      errors.push({
        sheet: 'Components',
        row: rowNumber,
        message: `Missing name for component "${component_id}"`,
      });
      continue;
    }

    componentIds.add(component_id);
    components.push({
      component_id,
      name,
      domain: asTrimmedString(values.domain),
      type: asTrimmedString(values.type),
      criticality: asTrimmedString(values.criticality),
      version: asTrimmedString(values.version),
      owner: asTrimmedString(values.owner),
    });
  }

  return { components, componentIds };
}

function validateDependencies(
  rows: RawSheetRow[] | undefined,
  componentIds: Set<string>,
  errors: ValidationErrorItem[]
): DependencyRow[] {
  const dependencies: DependencyRow[] = [];
  const edgeIds = new Set<string>();

  if (!rows) {
    errors.push({ sheet: 'Dependencies', row: 1, message: 'Missing required sheet: Dependencies' });
    return dependencies;
  }

  for (const { rowNumber, values } of rows) {
    const edge_id = asTrimmedString(values.edge_id);
    const consumer_id = asTrimmedString(values.consumer_id);
    const provider_id = asTrimmedString(values.provider_id);
    const contractRaw = asTrimmedString(values.contract_type);
    const strengthRaw = asTrimmedString(values.strength);
    const evidenceRaw = asTrimmedString(values.evidence);

    let rowValid = true;

    if (!edge_id) {
      errors.push({ sheet: 'Dependencies', row: rowNumber, message: 'Missing edge_id' });
      rowValid = false;
    } else if (edgeIds.has(edge_id)) {
      errors.push({
        sheet: 'Dependencies',
        row: rowNumber,
        message: `Duplicate edge_id "${edge_id}"`,
      });
      rowValid = false;
    }

    if (!consumer_id || !componentIds.has(consumer_id)) {
      errors.push({
        sheet: 'Dependencies',
        row: rowNumber,
        message: `Missing or unknown consumer_id "${consumer_id}"`,
      });
      rowValid = false;
    }

    if (!provider_id || !componentIds.has(provider_id)) {
      errors.push({
        sheet: 'Dependencies',
        row: rowNumber,
        message: `Missing or unknown provider_id "${provider_id}"`,
      });
      rowValid = false;
    }

    if (consumer_id && provider_id && consumer_id === provider_id) {
      errors.push({
        sheet: 'Dependencies',
        row: rowNumber,
        message: `Self-loop on "${consumer_id}" is not allowed`,
      });
      rowValid = false;
    }

    if (!VALID_CONTRACT_TYPES.has(contractRaw as ContractType)) {
      errors.push({
        sheet: 'Dependencies',
        row: rowNumber,
        message: `Invalid contract_type "${contractRaw}" (expected API, Data, Event, or Auth)`,
      });
      rowValid = false;
    }

    const strength: Strength = strengthRaw === '' ? 'Unknown' : (strengthRaw as Strength);
    if (strengthRaw !== '' && !VALID_STRENGTHS.has(strength)) {
      errors.push({
        sheet: 'Dependencies',
        row: rowNumber,
        message: `Invalid strength "${strengthRaw}" (expected Hard, Soft, Unknown, or blank)`,
      });
      rowValid = false;
    }

    const evidence: Evidence = evidenceRaw === '' ? 'Unknown' : (evidenceRaw as Evidence);
    if (evidenceRaw !== '' && !VALID_EVIDENCE.has(evidence as Evidence)) {
      errors.push({
        sheet: 'Dependencies',
        row: rowNumber,
        message: `Invalid evidence "${evidenceRaw}" (expected Confirmed, Observed, Inferred, or blank)`,
      });
      rowValid = false;
    }

    if (!rowValid) {
      continue;
    }

    edgeIds.add(edge_id);
    dependencies.push({
      edge_id,
      consumer_id,
      provider_id,
      contract_type: contractRaw as ContractType,
      strength,
      evidence,
    });
  }

  return dependencies;
}

function validateTelemetry(
  rows: RawSheetRow[] | undefined,
  componentIds: Set<string>,
  errors: ValidationErrorItem[]
): TelemetryRow[] {
  const telemetry: TelemetryRow[] = [];
  const observationIds = new Set<string>();

  if (!rows) {
    errors.push({ sheet: 'Telemetry', row: 1, message: 'Missing required sheet: Telemetry' });
    return telemetry;
  }

  for (const { rowNumber, values } of rows) {
    const observation_id = asTrimmedString(values.observation_id);
    const consumer_id = asTrimmedString(values.consumer_id);
    const provider_id = asTrimmedString(values.provider_id);
    const calls = asFiniteNumber(values.calls);
    const latency_ms = asFiniteNumber(values.latency_ms);

    let rowValid = true;

    if (!observation_id) {
      errors.push({ sheet: 'Telemetry', row: rowNumber, message: 'Missing observation_id' });
      rowValid = false;
    } else if (observationIds.has(observation_id)) {
      errors.push({
        sheet: 'Telemetry',
        row: rowNumber,
        message: `Duplicate observation_id "${observation_id}"`,
      });
      rowValid = false;
    }

    if (!consumer_id || !componentIds.has(consumer_id)) {
      errors.push({
        sheet: 'Telemetry',
        row: rowNumber,
        message: `Missing or unknown consumer_id "${consumer_id}"`,
      });
      rowValid = false;
    }

    if (!provider_id || !componentIds.has(provider_id)) {
      errors.push({
        sheet: 'Telemetry',
        row: rowNumber,
        message: `Missing or unknown provider_id "${provider_id}"`,
      });
      rowValid = false;
    }

    if (calls === null || calls < 0) {
      errors.push({
        sheet: 'Telemetry',
        row: rowNumber,
        message: `Invalid calls value "${asTrimmedString(values.calls)}"`,
      });
      rowValid = false;
    }

    if (latency_ms === null || latency_ms < 0) {
      errors.push({
        sheet: 'Telemetry',
        row: rowNumber,
        message: `Invalid latency_ms value "${asTrimmedString(values.latency_ms)}"`,
      });
      rowValid = false;
    }

    if (!rowValid || calls === null || latency_ms === null) {
      continue;
    }

    observationIds.add(observation_id);
    telemetry.push({
      observation_id,
      timestamp: asTrimmedString(values.timestamp),
      consumer_id,
      provider_id,
      calls,
      status: asTrimmedString(values.status),
      latency_ms,
    });
  }

  return telemetry;
}

function validateChanges(
  rows: RawSheetRow[] | undefined,
  componentIds: Set<string>,
  errors: ValidationErrorItem[]
): ChangeRow[] {
  const changes: ChangeRow[] = [];
  const changeIds = new Set<string>();

  if (!rows) {
    errors.push({ sheet: 'Changes', row: 1, message: 'Missing required sheet: Changes' });
    return changes;
  }

  for (const { rowNumber, values } of rows) {
    const change_id = asTrimmedString(values.change_id);
    const component_id = asTrimmedString(values.component_id);
    const change_type = asTrimmedString(values.change_type);

    let rowValid = true;

    if (!change_id) {
      errors.push({ sheet: 'Changes', row: rowNumber, message: 'Missing change_id' });
      rowValid = false;
    } else if (changeIds.has(change_id)) {
      errors.push({
        sheet: 'Changes',
        row: rowNumber,
        message: `Duplicate change_id "${change_id}"`,
      });
      rowValid = false;
    }

    if (!component_id || !componentIds.has(component_id)) {
      errors.push({
        sheet: 'Changes',
        row: rowNumber,
        message: `Missing or unknown component_id "${component_id}"`,
      });
      rowValid = false;
    }

    if (!change_type) {
      errors.push({ sheet: 'Changes', row: rowNumber, message: 'Missing change_type' });
      rowValid = false;
    }

    if (!rowValid) {
      continue;
    }

    changeIds.add(change_id);
    changes.push({
      change_id,
      component_id,
      change_type,
      description: asTrimmedString(values.description),
      urgency: asTrimmedString(values.urgency),
    });
  }

  return changes;
}

export function validateWorkbookData(raw: RawWorkbookData): ValidationResult {
  const errors: ValidationErrorItem[] = [];

  const { components, componentIds } = validateComponents(raw.components, errors);
  const dependencies = validateDependencies(raw.dependencies, componentIds, errors);
  const telemetry = validateTelemetry(raw.telemetry, componentIds, errors);
  const changes = validateChanges(raw.changes, componentIds, errors);

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const payload = { components, dependencies, telemetry, changes };
  const hash = createHash('sha256').update(JSON.stringify(payload)).digest('hex').slice(0, 12);
  const snapshot: Snapshot = {
    snapshot_id: `ps04-${hash}`,
    ...payload,
  };

  return { ok: true, snapshot };
}
