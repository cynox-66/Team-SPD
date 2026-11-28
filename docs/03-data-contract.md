# Data contract

Everyone codes against these shapes. Change them only through Dev and update this file in the same commit.

## Workbook sheets (supplied by the organizers)
- **Components**: component_id, name, domain, type, criticality, version, owner
- **Dependencies**: edge_id, consumer_id, provider_id, contract_type, strength, evidence
- **Telemetry**: observation_id, timestamp, consumer_id, provider_id, calls, status, latency_ms
- **Changes**: change_id, component_id, change_type, description, urgency
- **Rules**: R1 to R6 (see docs/04)

Facts checked on the released file: 107 unique edge ids, no dangling endpoints, no self-loops, no duplicate service pairs, two two-service cycles (S042 with S047, S032 with S037), telemetry only on declared pairs. Contract types: API, Data, Event, Auth. Strength: Hard, Soft, Unknown. Evidence: Confirmed, Observed, Inferred. Blank cell means unknown (Readme sheet).

## Engine input
```
snapshot: { snapshot_id, components[], dependencies[], telemetry[], changes[] }
change:   { change_id?, component_id, change_type, urgency? }      // change_type from the Changes sheet, e.g. "Unavailable", "Event incompatible"
rules:    { schema_incompatible_first_hop_types: string[],
            label_order: "High>Degraded>Uncertain" | "High>Uncertain>Degraded",
            root_listed_in_affected: boolean,
            unknown_or_inferred?: "Uncertain" }
```

## Engine output (result JSON)
```
{
  change, rules, counts: {High, Degraded, Uncertain},
  affected: [ { component_id, label, hops, path_edges: [edge_id...], limiting_edge } ],
  verify_first: [ { edge_id, score, if_confirmed_changes: [ids], if_absent_changes: [ids] } ],
  warnings: [ string ]
}
```
`path_edges` is ordered from the changed service outward. `limiting_edge` is the edge that sets the label (null for High). Brief and view look up component display fields (`name`, `criticality`, `owner`) and edge details (`consumer_id`, `provider_id`, `contract_type`, `strength`, `evidence`) from `snapshot` by ID. For `Unknown` strength edges in `verify_first`, `if_confirmed_changes` is the union of services whose label or presence changes when confirmed as `Hard` or `Soft`. A real example is `fixtures/ch009.result.json`.

## Error shapes
- A change on a service that does not exist: error, never an empty result.
- Bad data on load: a list of rows with the reason; the snapshot is not created.
- Output for no affected services: an empty `affected` list plus the sentence "no consumers found under the current rules".
- The challenge book gives no required output file format. We assume the result JSON above and the brief text; see docs/10.
