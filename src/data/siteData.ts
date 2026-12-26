export type TypologyId = 'museum' | 'zoo' | 'concourse';

export interface FloorZone {
  id: string;
  label: string;
  code: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: 'primary' | 'bottleneck' | 'secondary' | 'private';
  frictionNote: string;
  senseWhat: string;
  leavePrivate: string;
  baseWeight: number;
}

export interface SensorNode {
  id: string;
  x: number;
  y: number;
  type: 'Optical line' | 'CO₂ ambient' | 'Thermal array' | 'mmWave dwell';
  purpose: string;
  privacyNote: string;
}

export interface FloorplanTypology {
  id: TypologyId;
  name: string;
  shortLabel: string;
  scaleNote: string;
  bottleneckLabel: string;
  bottleneckX: number; // center x of the dynamic wall opening (0..900)
  bottleneckY: number; // center y of the dynamic wall opening (0..460)
  bottleneckAxis: 'vertical-wall' | 'horizontal-wall';
  defaultDensity: number;
  defaultHour: number;
  defaultWidth: number;
  hourlyDemand: number[]; // indices 0..9 corresponding to 09:00..18:00 (0.35..1.25)
  entranceLabel: string;
  exitLabel: string;
  entrancePoint: { x: number; y: number };
  exitPoint: { x: number; y: number };
  secondaryAttraction: { x: number; y: number; label: string };
  zones: FloorZone[];
  sensors: SensorNode[];
  privacyZone: { x: number; y: number; w: number; h: number; label: string; rationale: string };
  contextHint: string;
}

export const FLOORPLAN_TYPOLOGIES: Record<TypologyId, FloorplanTypology> = {
  museum: {
    id: 'museum',
    name: 'Museum Wing',
    shortLabel: 'Museum wing',
    scaleNote: '1 grid square = 1.5 m · Schematic ground floor',
    bottleneckLabel: 'Central gallery portal',
    bottleneckX: 450,
    bottleneckY: 230,
    bottleneckAxis: 'vertical-wall',
    defaultDensity: 60,
    defaultHour: 13,
    defaultWidth: 2.0,
    hourlyDemand: [0.42, 0.65, 0.85, 0.96, 1.18, 1.12, 0.95, 0.78, 0.56, 0.36],
    entranceLabel: 'Entrance foyer',
    exitLabel: 'Exit & cloaks',
    entrancePoint: { x: 85, y: 405 },
    exitPoint: { x: 810, y: 405 },
    secondaryAttraction: { x: 755, y: 110, label: 'Bookshop' },
    zones: [
      {
        id: 'hall-a',
        label: 'Hall A: Permanent',
        code: 'Z1',
        x: 40,
        y: 40,
        width: 410,
        height: 380,
        kind: 'primary',
        frictionNote: 'Visitors linger near the entry plinths and compress diagonally toward the central doorway.',
        senseWhat: 'Doorway crossing rate and directional split only.',
        leavePrivate: 'No dwell tracking linked to tickets, devices, or faces.',
        baseWeight: 0.75,
      },
      {
        id: 'central-portal',
        label: 'Central doorway',
        code: 'B1',
        x: 415,
        y: 165,
        width: 70,
        height: 130,
        kind: 'bottleneck',
        frictionNote: 'Two-way crossing meets exhibition-label pauses immediately inside the threshold.',
        senseWhat: 'Bi-directional line count and instantaneous CO₂ gradient.',
        leavePrivate: 'No audio capture or silhouette re-identification.',
        baseWeight: 1.0,
      },
      {
        id: 'hall-b',
        label: 'Hall B: Temporary',
        code: 'Z2',
        x: 450,
        y: 40,
        width: 410,
        height: 380,
        kind: 'secondary',
        frictionNote: 'Back-right corner slows around the shop checkout while the far wall stays under-visited.',
        senseWhat: 'Zone occupancy bands in 5-minute aggregates.',
        leavePrivate: 'Quiet bench alcove remains completely unsensed.',
        baseWeight: 0.65,
      },
      {
        id: 'quiet-bench',
        label: 'Quiet reading alcove',
        code: 'P1',
        x: 470,
        y: 332,
        width: 150,
        height: 76,
        kind: 'private',
        frictionNote: 'Intentionally omitted from flow optimisation; rest spaces need low-scrutiny shelter.',
        senseWhat: 'Nothing sensed here.',
        leavePrivate: 'Protected sanctuary zone by design.',
        baseWeight: 0.2,
      },
    ],
    sensors: [
      { id: 's-m1', x: 92, y: 388, type: 'Optical line', purpose: 'Hourly arrival pulse at main doors', privacyNote: 'Counts direction only; drops raw frames on-chip.' },
      { id: 's-m2', x: 450, y: 145, type: 'Thermal array', purpose: 'Bidirectional stall detection at pinch wall', privacyNote: 'Low-res 8×8 heat grid; no facial identity.' },
      { id: 's-m3', x: 755, y: 118, type: 'CO₂ ambient', purpose: 'Proxy for crowding and ventilation lag', privacyNote: 'Environmental metric with zero personal data.' },
    ],
    privacyZone: {
      x: 470,
      y: 332,
      w: 150,
      h: 76,
      label: 'Unsensed rest alcove',
      rationale: 'Access needs unmonitored pauses. Excluded from sensor map.',
    },
    contextHint: 'Threshold dwell meets counter-flow between permanent and temporary galleries.',
  },
  zoo: {
    id: 'zoo',
    name: 'Zoo Enclosure Loop',
    shortLabel: 'Zoo loop',
    scaleNote: '1 grid square = 2.0 m · Outdoor boardwalk circuit',
    bottleneckLabel: 'Timber viewing bridge',
    bottleneckX: 450,
    bottleneckY: 230,
    bottleneckAxis: 'vertical-wall',
    defaultDensity: 72,
    defaultHour: 14,
    defaultWidth: 1.8,
    hourlyDemand: [0.35, 0.58, 0.88, 1.05, 1.15, 1.24, 1.08, 0.82, 0.52, 0.3],
    entranceLabel: 'Trail gate',
    exitLabel: 'Return loop',
    entrancePoint: { x: 85, y: 400 },
    exitPoint: { x: 810, y: 400 },
    secondaryAttraction: { x: 745, y: 115, label: 'Viewing deck' },
    zones: [
      {
        id: 'habitat-west',
        label: 'West paddock edge',
        code: 'Z1',
        x: 40,
        y: 40,
        width: 410,
        height: 380,
        kind: 'primary',
        frictionNote: 'Prams and family groups stop abruptly at the first clear sightline, blocking rear walkers.',
        senseWhat: 'Coarse boardwalk occupancy & acoustic ambient level.',
        leavePrivate: 'No child or family imagery recorded near glass.',
        baseWeight: 0.78,
      },
      {
        id: 'timber-bridge',
        label: 'Timber bridge pinch',
        code: 'B1',
        x: 415,
        y: 165,
        width: 70,
        height: 130,
        kind: 'bottleneck',
        frictionNote: 'Double-buggy traffic stalls against visitors pausing mid-span for animal sightlines.',
        senseWhat: 'Anonymous pressure-strip or mmWave flow rate.',
        leavePrivate: 'No Wi-Fi/BLE MAC harvesting from phones.',
        baseWeight: 1.0,
      },
      {
        id: 'east-pavilion',
        label: 'Shaded pavilion & café',
        code: 'Z2',
        x: 450,
        y: 40,
        width: 410,
        height: 380,
        kind: 'secondary',
        frictionNote: 'Midday heat spikes push crowds into the canopy simultaneously, elevating noise near the habitat.',
        senseWhat: 'Temperature, humidity, ambient dB, and coarse dwell.',
        leavePrivate: 'Habitat retreat den kept free of visitor cameras.',
        baseWeight: 0.7,
      },
      {
        id: 'animal-retreat',
        label: 'Animal quiet refuge',
        code: 'P1',
        x: 52,
        y: 52,
        width: 175,
        height: 92,
        kind: 'private',
        frictionNote: 'Non-human flow boundary: visitor viewing closes softly when ambient noise breaches threshold.',
        senseWhat: 'Ambient dB only (triggers gentle wayfinding prompt).',
        leavePrivate: 'Zero public cameras or behavioural profiling.',
        baseWeight: 0.15,
      },
    ],
    sensors: [
      { id: 's-z1', x: 138, y: 120, type: 'CO₂ ambient', purpose: 'Microclimate & noise proxy near paddock edge', privacyNote: 'Scalar readings only; no voice transcription.' },
      { id: 's-z2', x: 450, y: 145, type: 'mmWave dwell', purpose: 'Detects buggy stall buildup on timber span', privacyNote: 'Point-cloud velocity only; cannot identify individuals.' },
      { id: 's-z3', x: 745, y: 128, type: 'Optical line', purpose: 'Deck saturation warning for stewards', privacyNote: 'Aggregated per 5-minute window.' },
    ],
    privacyZone: {
      x: 52,
      y: 52,
      w: 175,
      h: 92,
      label: 'Animal refuge zone',
      rationale: 'Balances non-human shelter against visitor sightline demand.',
    },
    contextHint: 'Buggy width, animal sightlines, and midday shade-seeking drive nonlinear surges.',
  },
  concourse: {
    id: 'concourse',
    name: 'Transit Concourse',
    shortLabel: 'Concourse',
    scaleNote: '1 grid square = 2.5 m · Peak commuter interchange',
    bottleneckLabel: 'Barrier gate bank',
    bottleneckX: 450,
    bottleneckY: 230,
    bottleneckAxis: 'vertical-wall',
    defaultDensity: 84,
    defaultHour: 17,
    defaultWidth: 2.6,
    hourlyDemand: [1.12, 1.05, 0.62, 0.54, 0.68, 0.72, 0.85, 1.15, 1.28, 0.9],
    entranceLabel: 'Platform stairs',
    exitLabel: 'Street exit',
    entrancePoint: { x: 85, y: 400 },
    exitPoint: { x: 810, y: 400 },
    secondaryAttraction: { x: 760, y: 112, label: 'Kiosk lane' },
    zones: [
      {
        id: 'platform-throat',
        label: 'Platform apron',
        code: 'Z1',
        x: 40,
        y: 40,
        width: 410,
        height: 380,
        kind: 'primary',
        frictionNote: 'Wave arrivals dump 200+ passengers in 40 seconds before fanning toward ticket gates.',
        senseWhat: 'Pulse burst interval synced to timetable doors-open.',
        leavePrivate: 'No biometric gate profiling or dwell scoring.',
        baseWeight: 0.82,
      },
      {
        id: 'gate-bank',
        label: 'Barrier gate bank',
        code: 'B1',
        x: 415,
        y: 165,
        width: 70,
        height: 130,
        kind: 'bottleneck',
        frictionNote: 'One failed tap stalls the adjacent lane and forces abrupt lateral weaving across the throat.',
        senseWhat: 'Lane retry frequency and queue depth in metres.',
        leavePrivate: 'No payment token linkage to spatial movement.',
        baseWeight: 1.0,
      },
      {
        id: 'main-hall',
        label: 'Concourse cross-flow',
        code: 'Z2',
        x: 450,
        y: 40,
        width: 410,
        height: 380,
        kind: 'secondary',
        frictionNote: 'Kiosk queue spills perpendicular to departing commuters racing for late departures.',
        senseWhat: 'Directional conflict density along primary sightline.',
        leavePrivate: 'Staff break bay kept outside sensing field.',
        baseWeight: 0.72,
      },
      {
        id: 'accessibility-bay',
        label: 'Assistance & break bay',
        code: 'P1',
        x: 472,
        y: 332,
        width: 170,
        height: 76,
        kind: 'private',
        frictionNote: 'Passenger assistance waiting area and staff decompression zone exempt from throughput KPIs.',
        senseWhat: 'Manual call button only.',
        leavePrivate: 'No dwell timers or automated escalation cameras.',
        baseWeight: 0.2,
      },
    ],
    sensors: [
      { id: 's-c1', x: 96, y: 386, type: 'Optical line', purpose: 'Measures wave surge amplitude from train arrivals', privacyNote: 'Binary crossing pulses; zero video retention.' },
      { id: 's-c2', x: 450, y: 145, type: 'Thermal array', purpose: 'Detects lateral weaving behind stalled barriers', privacyNote: 'Aggregate queue geometry only.' },
      { id: 's-c3', x: 760, y: 128, type: 'mmWave dwell', purpose: 'Flags kiosk tailback into main walking line', privacyNote: 'Distance vector only; no identity tokens.' },
    ],
    privacyZone: {
      x: 472,
      y: 332,
      w: 170,
      h: 76,
      label: 'Assistance bay (unsensed)',
      rationale: 'Exempt from throughput scoring to protect step-free dignity.',
    },
    contextHint: 'Pulsed arrivals collide with tap-retry friction and perpendicular kiosk queues.',
  },
};

export type ThesisStatus = 'Exploring' | 'Drafting' | 'Validated';

export interface ThesisPillar {
  id: 'spatial' | 'governance' | 'flow' | 'sensing';
  title: string;
  shortTitle: string;
  status: ThesisStatus;
  claim: string;
  keyQuestion: string;
  methods: string;
  linkedOffer: string;
  consentBoundary: string;
  nodeX: number;
  nodeY: number;
}

export const THESIS_PILLARS: ThesisPillar[] = [
  {
    id: 'spatial',
    title: 'Spatial diagnostics',
    shortTitle: 'Spatial\ndiagnostics',
    status: 'Exploring',
    claim: 'Spaces show their friction in how people move through them, before anyone is asked to fill in a survey.',
    keyQuestion: 'What can be learned from flow and dwell without identifying anyone?',
    methods: 'Site visits, low-cost observational transects, and a sensing card sort with floor staff.',
    linkedOffer: 'Flow & bottleneck audits',
    consentBoundary: 'Count patterns and stall geometry, never individuals or repeat identities.',
    nodeX: 195,
    nodeY: 118,
  },
  {
    id: 'governance',
    title: 'Governance and ops friction',
    shortTitle: 'Governance &\nops friction',
    status: 'Drafting',
    claim: 'Operational bottlenecks often start in siloed data ownership and slow escalation rules rather than physical architecture.',
    keyQuestion: 'Why do frontline teams already notice congestion weeks before executive dashboards register it?',
    methods: 'Stakeholder friction mapping, procurement document review, and incident handover diaries.',
    linkedOffer: 'Pre-capital design diagnostics',
    consentBoundary: 'Prevent visitor telemetry from doubling as covert frontline staff surveillance.',
    nodeX: 705,
    nodeY: 118,
  },
  {
    id: 'flow',
    title: 'Human and non-human flow',
    shortTitle: 'Human & non-\nhuman flow',
    status: 'Exploring',
    claim: 'Public sites share corridors with weather, acoustics, wheelchairs, prams, maintenance carts, and animals. Models built for able-bodied solo walkers break immediately.',
    keyQuestion: 'How do threshold widths and sensory peaks reshape access for mixed bodies and species?',
    methods: 'Multi-pace walk-throughs, acoustic/thermal microclimate logging, and enclosure boundary studies.',
    linkedOffer: 'Flow & bottleneck audits',
    consentBoundary: 'Protect rest alcoves and animal refuge zones as intentionally unsensed buffers.',
    nodeX: 195,
    nodeY: 312,
  },
  {
    id: 'sensing',
    title: 'AI-assisted sensing',
    shortTitle: 'AI-assisted\nsensing',
    status: 'Drafting',
    claim: 'Most venues buy invasive camera suites when three anonymous ambient sensors and an honest baseline answer the operational question at a tenth of the risk.',
    keyQuestion: 'Where is the minimum viable sensor layer that delivers reliable operational judgement?',
    methods: 'Raspberry Pi environmental arrays, edge-processed thermal grids, and refusal-by-design audits.',
    linkedOffer: 'Spatial sensing architecture',
    consentBoundary: 'Raw frames dropped on-chip; environmental proxies preferred over biometric capture.',
    nodeX: 705,
    nodeY: 312,
  },
];

export const VENUE_OPTIONS = [
  'Museum or gallery',
  'Zoo or botanical garden',
  'Hotel or hospitality venue',
  'Aviation or transit hub',
  'Stadium or live arena',
] as const;

export const HEADACHE_OPTIONS = [
  'Crowding & bottlenecks',
  'Dead zones & skipped areas',
  'Sensor blind spots',
  'Siloed ops data',
] as const;

export const DATA_OPTIONS = [
  'Select',
  'Basic footfall counters',
  'CCTV / BMS silos',
  'Surveys & booking logs',
] as const;

export type VenueType = (typeof VENUE_OPTIONS)[number];
export type HeadacheType = (typeof HEADACHE_OPTIONS)[number];
export type ExistingDataType = (typeof DATA_OPTIONS)[number];

export interface DiagnosticResult {
  hypothesis: string;
  firstExperiment: string;
  guardrail: string;
  recommendedTrack: string;
  windowLabel: string;
}

export function computeDiagnostic(
  venue: VenueType,
  headache: HeadacheType,
  data: ExistingDataType
): DiagnosticResult {
  const venueKey = venue.toLowerCase();
  const dataClause =
    data === 'Select'
      ? 'Without a baseline, even a two-hour observational transect and temporary chalk/tape marker will outperform a rushed vendor procurement.'
      : data === 'Basic footfall counters'
        ? 'Your existing counters likely show total volume while hiding the dwell pauses and counter-flow that actually trigger queues.'
        : data === 'CCTV / BMS silos'
          ? 'The evidence probably already sits across disconnected feeds. The first win is aligning timestamps and floor events, not installing more hardware.'
          : 'Surveys and bookings explain intent before arrival, not the micro-friction that hits once groups cross the threshold.';

  const headacheMap: Record<HeadacheType, { lead: string; exp: string; track: string; guardrail: string }> = {
    'Crowding & bottlenecks': {
      lead: `In a ${venueKey}, peak crowding rarely comes from total visitor volume alone; it starts where pausing sightlines collide with narrow two-way thresholds.`,
      exp: 'Run a low-cost temporary partition or directional cue test during one peak afternoon before altering walls or buying permanent gates.',
      track: 'Flow & bottleneck audit',
      guardrail: 'Use anonymous line-crossing counts or thermal grids rather than facial or mobile-MAC tracking.',
    },
    'Dead zones & skipped areas': {
      lead: `In a ${venueKey}, skipped zones are usually caused by weak threshold sightlines or a perception that a loop ends in a cul-de-sac rather than low appeal.`,
      exp: 'Prototype a single mid-corridor visual anchor and test whether entry turns shift across two consecutive weekend peaks.',
      track: 'Pre-capital design diagnostic',
      guardrail: 'Leave quiet decompression benches outside dwell-optimisation KPIs so access needs are respected.',
    },
    'Sensor blind spots': {
      lead: `In a ${venueKey}, blind spots often point to over-instrumenting headline lobbies while leaving transitional pinch points, ramps, and outdoor microclimates unmeasured.`,
      exp: 'Deploy a portable two-node environmental and coarse-count kit for 7 days to confirm whether the blind spot changes operational decisions.',
      track: 'Spatial sensing architecture',
      guardrail: 'Default to scalar ambient metrics (CO₂, dB, temperature, crossing rates) with zero personal identifiers stored.',
    },
    'Siloed ops data': {
      lead: `In a ${venueKey}, siloed data usually reflects governance misalignment: frontline teams spot stalls in real time while reporting stacks aggregate hours or weeks too late.`,
      exp: 'Map one recurring peak incident from trigger to floor handover alongside frontline stewards before commissioning any integration dashboard.',
      track: 'Spatial sensing architecture',
      guardrail: 'Separate visitor flow diagnostics from staff performance metrics to keep operational reporting honest.',
    },
  };

  const entry = headacheMap[headache];

  return {
    hypothesis: `${entry.lead} ${dataClause}`,
    firstExperiment: entry.exp,
    guardrail: entry.guardrail,
    recommendedTrack: entry.track,
    windowLabel: '20-minute scoping conversation',
  };
}

export interface AdvisoryService {
  index: string;
  title: string;
  summary: string;
  deliverable: string;
  bestFor: string;
}

export const ADVISORY_SERVICES: AdvisoryService[] = [
  {
    index: '01',
    title: 'Flow and bottleneck audits',
    summary: 'Where visitors stall, skip, or avoid, and which small spatial or operational shift fixes it.',
    deliverable: 'Annotated friction map, threshold measurements, and ranked intervention plan.',
    bestFor: 'Museums, zoos, hospitality lobbies, and peak-hour concourses.',
  },
  {
    index: '02',
    title: 'Spatial sensing architecture',
    summary: 'What to sense, where to mount it, and what to leave alone, with consent built in from the start.',
    deliverable: 'Minimum viable sensor blueprint, vendor-neutral spec, and privacy boundary rules.',
    bestFor: 'Ops teams weighing sensor procurement or cleaning up siloed estates.',
  },
  {
    index: '03',
    title: 'Pre-capital design diagnostics',
    summary: 'Test an idea with cheap physical and digital prototypes before committing budget to a permanent build.',
    deliverable: 'Field test protocol, proxy prototype readout, and go / revise recommendation.',
    bestFor: 'Capital projects, new wings, wayfinding overhauls, and seasonal layouts.',
  },
];

export type LabCategory = 'All notes' | 'Field hardware' | 'Spatial prototypes' | 'Governance';

export interface LabNote {
  id: string;
  title: string;
  category: Exclude<LabCategory, 'All notes'>;
  year: string;
  locationContext: string;
  problem: string;
  prototype: string;
  differently: string;
  specs: string[];
  schematicKind: 'logger' | 'threshold' | 'cardsort';
}

export const LAB_NOTES: LabNote[] = [
  {
    id: 'enviro-logger',
    title: 'Field environmental logger',
    category: 'Field hardware',
    year: '2026',
    locationContext: 'Three London park sites',
    problem: 'Comparing small outdoor sites needs readings you can trust, and off-the-shelf kits assume a screen and a desk.',
    prototype: 'A Raspberry Pi 5 with an Enviro+ board logging temperature, humidity, pressure, light, and gas at three park sites, controlled from a phone hotspot.',
    differently: 'Keep one session running across all sites, because the gas sensor warms up again each restart, and check temperature against a calibrated reference.',
    specs: ['Raspberry Pi 5 · headless SSH', 'Enviro+ sensor hat (BME280, MICS6814)', 'Local CSV log · 1 Hz sampling', 'Phone hotspot status check'],
    schematicKind: 'logger',
  },
  {
    id: 'threshold-counter',
    title: 'Low-bandwidth doorway array',
    category: 'Spatial prototypes',
    year: '2026',
    locationContext: 'Gallery threshold mock-up',
    problem: 'Most commercial footfall products bundle facial or demographic analytics when venues only need to know whether a doorway is stalling.',
    prototype: 'A dual-beam thermal/mmWave test rig mounted above a 2 m portal outputting only directional counts and dwell bands per minute.',
    differently: 'Run a manual tally check alongside the first two hours of deployment; reflective glass adjacent to doorways creates ghost crossings at low sun angles.',
    specs: ['8×8 low-res thermal grid', 'On-chip edge aggregation', 'Zero image frame storage', 'Cross-validated via 20-min manual count'],
    schematicKind: 'threshold',
  },
  {
    id: 'sensing-cardsort',
    title: 'Ambient sensing card-sort kit',
    category: 'Governance',
    year: '2025',
    locationContext: 'Staff & visitor workshops',
    problem: 'Privacy impact forms arrive too late (after hardware is chosen) and force non-technical teams to react to legal jargon.',
    prototype: 'A physical 24-card floorplan workshop kit pairing sensor types (audio, CO₂, camera, thermal) with space zones (entry, queue, toilet corridor, quiet bench).',
    differently: 'Add explicit “do not sense” wildcard tiles early in the session so participants immediately feel permitted to refuse unnecessary capture.',
    specs: ['24 laminated prompt cards', '3 venue floorplan mats (A2)', 'Acceptable / Conditional / Refused grid', 'Outputs signed-off sensing brief'],
    schematicKind: 'cardsort',
  },
];
