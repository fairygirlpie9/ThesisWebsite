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
        label: 'Quiet refuge zone',
        code: 'P1',
        x: 524,
        y: 332,
        width: 124,
        height: 76,
        kind: 'private',
        frictionNote: 'Intentionally omitted from flow optimisation; rest spaces near habitats need low-scrutiny shelter.',
        senseWhat: 'Nothing sensed here.',
        leavePrivate: 'Zero cameras or behavioural profiling.',
        baseWeight: 0.15,
      },
    ],
    sensors: [
      { id: 's-z1', x: 138, y: 120, type: 'CO₂ ambient', purpose: 'Microclimate & noise proxy near paddock edge', privacyNote: 'Scalar readings only; no voice transcription.' },
      { id: 's-z2', x: 450, y: 145, type: 'mmWave dwell', purpose: 'Detects buggy stall buildup on timber span', privacyNote: 'Point-cloud velocity only; cannot identify individuals.' },
      { id: 's-z3', x: 745, y: 128, type: 'Optical line', purpose: 'Deck saturation warning for stewards', privacyNote: 'Aggregated per 5-minute window.' },
    ],
    privacyZone: {
      x: 524,
      y: 332,
      w: 124,
      h: 76,
      label: 'Quiet refuge zone',
      rationale: 'Protected unmonitored rest area excluded from visitor tracking.',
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
    linkedOffer: 'Sensory prototyping & R&D',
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
    linkedOffer: 'Advisory & critical friend',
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
    linkedOffer: 'Sensory prototyping & R&D',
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
    linkedOffer: 'Ambient sensing & consent',
    consentBoundary: 'Raw frames dropped on-chip; environmental proxies preferred over biometric capture.',
    nodeX: 705,
    nodeY: 312,
  },
];

export const HEADACHE_OPTIONS = [
  'Low visitor engagement',
  'Testing a sensory/AI idea',
  'Privacy & consent concerns',
  'Choosing the right sensing tech',
] as const;

export const DATA_OPTIONS = [
  'Early concept',
  'Active R&D / prototype',
  'Live installation review',
] as const;

export type HeadacheType = (typeof HEADACHE_OPTIONS)[number];
export type ExistingDataType = (typeof DATA_OPTIONS)[number];

export interface DiagnosticResult {
  hypothesis: string;
  firstExperiment: string;
  guardrail: string;
  recommendedTrack: string;
  windowLabel: string;
}

const DIAGNOSTIC_MATRIX: Record<
  HeadacheType,
  Record<ExistingDataType, Omit<DiagnosticResult, 'windowLabel'>>
> = {
  'Low visitor engagement': {
    'Early concept': {
      hypothesis:
        'Flat engagement rarely means the subject lacks appeal; it usually begins where thresholds fail to invite pause or curiosity. Before designing permanent hardware, spend a quiet afternoon observing where visitors already hesitate, gather, or turn back.',
      firstExperiment:
        'Run a two-hour observational walk-through with a sketch map, then place one temporary light or sound marker to test if passers-by slow down.',
      guardrail:
        'Count anonymous pauses and shared glances by hand; leave cameras, audio recording, and device tracking out of the concept phase.',
      recommendedTrack: 'Sensory prototyping & R&D',
    },
    'Active R&D / prototype': {
      hypothesis:
        'A prototype that reads clearly in a studio can feel invisible or confusing inside a busy, noisy cultural space. Real visitor trials will show quickly whether the cue invites play or gets stepped right past.',
      firstExperiment:
        'Stage your prototype for one busy afternoon and tweak just one variable (brightness, audio level, or distance trigger) between morning and afternoon.',
      guardrail:
        'Keep interactions legible without login or sign-up, processing proximity locally so no visitor path is stored against an identity.',
      recommendedTrack: 'Sensory prototyping & R&D',
    },
    'Live installation review': {
      hypothesis:
        'Drop-offs after launch often stem from sensory fatigue, unclear cues, or front-of-house teams switching off loud or finicky elements. Comparing staff instincts with light ambient patterns usually points straight to the fix.',
      firstExperiment:
        'Run a 30-minute debrief with gallery or venue staff alongside one day of anonymous footfall timing to separate design friction from maintenance issues.',
      guardrail:
        'Audit existing logs for accidental personal data retention and strip anything beyond aggregate time-of-day engagement bands.',
      recommendedTrack: 'Advisory & critical friend',
    },
  },
  'Testing a sensory/AI idea': {
    'Early concept': {
      hypothesis:
        'Most AI-enabled concepts do not need live machine learning on day one to prove their creative value. Faking the intelligence first reveals whether visitors actually care about the response before you write a line of model code.',
      firstExperiment:
        'Set up a two-hour Wizard-of-Oz test where a designer triggers light or sound manually behind the scenes to gauge surprise and comfort.',
      guardrail:
        'Use no real microphones, cameras, or cloud APIs during discovery; treat visitor trust as part of the creative brief from the first sketch.',
      recommendedTrack: 'Advisory & critical friend',
    },
    'Active R&D / prototype': {
      hypothesis:
        'Interactive prototypes often wobble between a neat bench demo and real daylight, weather, prams, and overlapping groups. Short, messy field runs expose edge cases far faster than another week in the lab.',
      firstExperiment:
        'Deploy a single low-cost node in one corner of the venue for 48 hours and log where triggers misfire, lag, or feel gimmicky.',
      guardrail:
        'Run inference on-device and discard raw frames or audio buffers immediately so only anonymous trigger events survive.',
      recommendedTrack: 'Sensory prototyping & R&D',
    },
    'Live installation review': {
      hypothesis:
        'Once an AI installation is live, real visitor behaviour frequently drifts away from the studio script, turning subtle feedback into clutter or frustration. A calm critical review helps decide what to tune, simplify, or switch off.',
      firstExperiment:
        'Pair three hours of silent floor observation with a quick review of system logs to spot false triggers, dead zones, or visitor workarounds.',
      guardrail:
        'Confirm that vendor updates have not silently enabled cloud logging, facial inference, or longer data retention than agreed at launch.',
      recommendedTrack: 'Advisory & critical friend',
    },
  },
  'Privacy & consent concerns': {
    'Early concept': {
      hypothesis:
        'Pushback around smart public tech usually reflects opaque hardware and unclear opt-out boundaries rather than dislike of responsive spaces. Agreeing what stays unsensed early saves expensive redesigns and reputational risk later.',
      firstExperiment:
        'Facilitate a 60-minute floorplan card-sort with staff marking where sensing feels welcome, where clear signage is needed, and which quiet zones stay off-limits.',
      guardrail:
        'Default to anonymous ambient proxies (CO2, dB, light, temperature) and protect seating or rest alcoves as permanent zero-sensor zones.',
      recommendedTrack: 'Ambient sensing & consent',
    },
    'Active R&D / prototype': {
      hypothesis:
        'Teams often test hardware performance first and save plain-English consent signage until the week of opening. Testing how visitors notice, understand, and refuse your prototype now avoids unpleasant surprises in public.',
      firstExperiment:
        'Put a draft plain-language notice beside the prototype and ask ten passers-by what they think it senses, stores, and ignores.',
      guardrail:
        'Publish exact sensor specifications and confirm that stepping outside the active zone genuinely stops all data capture.',
      recommendedTrack: 'Ambient sensing & consent',
    },
    'Live installation review': {
      hypothesis:
        'Even well-intentioned installations accumulate privacy creep as stakeholders ask for extra dashboards, cameras, or analytics over time. An independent review separates the data you actually use from what you collect just in case.',
      firstExperiment:
        'Map every live sensor stream against one real editorial or operational decision, then propose switching off anything without a clear owner.',
      guardrail:
        'Remove biometric, Wi-Fi/BLE probe, or raw audio pipelines that can be replaced with aggregate environmental or manual counts.',
      recommendedTrack: 'Ambient sensing & consent',
    },
  },
  'Choosing the right sensing tech': {
    'Early concept': {
      hypothesis:
        'Cultural venues are frequently pitched invasive camera suites when two or three inexpensive ambient sensors answer the design question at a fraction of the cost and risk. Start from the human moment you want to support, not the hardware catalogue.',
      firstExperiment:
        'Write a one-page sensing brief comparing three options: manual observation, scalar ambient sensors, and low-resolution edge counting.',
      guardrail:
        'Rule out facial analysis, microphone transcription, and cross-visit tracking before shortlisting any vendor or kit.',
      recommendedTrack: 'Ambient sensing & consent',
    },
    'Active R&D / prototype': {
      hypothesis:
        'Datasheets rarely tell you how a sensor behaves under glare, wind, cold ridges, or crowded winter coats. A short side-by-side field test quickly settles whether a cheap board is good enough or where calibration actually breaks.',
      firstExperiment:
        'Run a seven-day portable Raspberry Pi and low-res thermal or environmental rig alongside a 20-minute manual tally to validate accuracy.',
      guardrail:
        'Log readings locally to CSV with zero external telemetry so you can inspect raw reliability without streaming visitor data to third-party clouds.',
      recommendedTrack: 'Sensory prototyping & R&D',
    },
    'Live installation review': {
      hypothesis:
        'Legacy installations often rely on fragile, over-specified kits that teams are reluctant to replace because no one trusts the alternatives. Benchmarking current hardware against simpler off-the-shelf sensors clarifies your lowest-risk upgrade path.',
      firstExperiment:
        'Audit one struggling sensor node for uptime, maintenance hours, and signal usefulness, then test a simpler replacement right beside it for a week.',
      guardrail:
        'Prefer vendor-neutral, locally processed hardware you can repair and inspect without locked-in cloud licences or opaque black-box models.',
      recommendedTrack: 'Advisory & critical friend',
    },
  },
};

export function computeDiagnostic(
  headache: HeadacheType,
  data: ExistingDataType
): DiagnosticResult {
  const entry = DIAGNOSTIC_MATRIX[headache][data];
  return {
    ...entry,
    windowLabel: '20-minute scoping conversation',
  };
}

export interface AdvisoryService {
  index: string;
  title: string;
  summary: string;
  deliverable: string;
  bestFor: string;
  linkText: string;
}

export const ADVISORY_SERVICES: AdvisoryService[] = [
  {
    index: '01',
    title: 'Sensory prototyping & R&D',
    summary: 'Test how visitors actually respond to responsive, AI-enabled sensory interfaces using lightweight, low-cost prototypes before commissioning a permanent installation.',
    deliverable: 'Working physical/digital prototype, field observation notes, and clear go / revise recommendations.',
    bestFor: 'Exhibition design studios, museums, cultural trusts, and public-realm teams.',
    linkText: 'Explore prototyping',
  },
  {
    index: '02',
    title: 'Ambient sensing & consent',
    summary: 'Decide what a public space should sense, where hardware belongs, and what to leave alone, building privacy and visitor consent in from the first sketch.',
    deliverable: 'Privacy-safe sensing blueprint, vendor-neutral hardware guidance, and consent boundary framework.',
    bestFor: 'Cultural venues and innovation teams weighing interactive or "smart space" tech.',
    linkText: 'Explore sensing',
  },
  {
    index: '03',
    title: 'Advisory & critical friend',
    summary: 'Ongoing PhD-grounded input to help creative and operational teams separate meaningful public engagement from invasive tracking or AI hype.',
    deliverable: 'Design critiques, concept stress-testing, and practical guidance during R&D or live briefs.',
    bestFor: 'Studios, heritage sites, parks, and civic venues commissioning responsive spaces.',
    linkText: 'Book an advisory chat',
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
