export const CONTACT_EMAIL = 'hello@danielleroyer.com';
export const ORIGINAL_FIELD_PDF = '/assets/aistudio/Crystal_Palace_Park_Field_Observations_2ca73e59.pdf';

export interface FieldPhoto {
  src: string;
  alt: string;
  caption: string;
  fig: string;
  aspect: 'landscape' | 'portrait';
}

export interface SiteReading {
  site: string;
  durationMin: number;
  placement: string;
  tempC: number;
  humidityPct: number;
  pressureHpa: number;
  lightLux: number;
  highlightNote: string;
}

export interface FieldEntrySection {
  id: string;
  index: string;
  title: string;
  subtitle?: string;
  paragraphs: string[];
  photos: FieldPhoto[];
}

export const FIELD_STUDY_META = {
  title: 'Crystal Palace Park Field Observations',
  date: 'Tuesday, 24th November',
  time: '2:00 pm',
  location: 'Crystal Palace Park, South East London',
  hardware: 'Raspberry Pi 5 · Enviro+ Air Quality Board · Termius (SSH over hotspot)',
  summaryLine: {
    problem:
      'Comparing small outdoor microclimates needs readings you can trust, and off-the-shelf sensor kits assume a screen, a desk, and indoor power.',
    prototype:
      'A headless Raspberry Pi 5 with an Enviro+ board logging temperature, humidity, pressure, light, and gas across three Crystal Palace Park sites, operated from a phone hotspot.',
    differently:
      'Standardise placement height, use a timer, keep the device continuously powered between sites so the gas sensor does not re-warm, and deploy multiple sensors simultaneously.',
  },
};

export const FIELD_READINGS: SiteReading[] = [
  {
    site: 'Pony farm',
    durationMin: 12,
    placement: 'On tote bag over bed of leaves',
    tempC: 11.8,
    humidityPct: 60.6,
    pressureHpa: 1007.3,
    lightLux: 778,
    highlightNote: 'Highest light reading (earlier in the afternoon despite partial shade).',
  },
  {
    site: 'Dinosaurs',
    durationMin: 15,
    placement: 'On rocks, 1 to 2 m from pond edge',
    tempC: 12.0,
    humidityPct: 57.8,
    pressureHpa: 1008.9,
    lightLux: 412,
    highlightNote: 'Lowest elevation and highest pressure; overcast canopy kept lux lowest.',
  },
  {
    site: 'Italian Terraces',
    durationMin: 16,
    placement: 'Top of stone newel post at balustrade',
    tempC: 7.6,
    humidityPct: 72.8,
    pressureHpa: 1005.1,
    lightLux: 590,
    highlightNote: 'Coldest, dampest, and highest elevation, with fully open-air terrace exposure.',
  },
];

export const FIELD_SECTIONS: FieldEntrySection[] = [
  {
    id: 'pre-trip',
    index: '01',
    title: 'Pre-trip hardware setup',
    subtitle: 'Pushing past soldering limits and light-sensor occlusion',
    paragraphs: [
      'I borrowed a Raspberry Pi and an Enviro+ Air Quality sensor. Additional sensors I borrowed needed soldering so I left them aside, then push-fitted the Enviro+ directly onto the Pi GPIO pins.',
      'The protective case interfered with the light sensor during indoor tests, so I removed it during each field reading. The Enviro+ monitors temperature, pressure, humidity, light, and gas (its onboard microphone and screen stayed unused).',
      'After sorting out an SD card slot glitch and a Wi-Fi naming loop, I set the Pi up to accept headless commands in the field using the Termius app on my phone over Personal Hotspot.',
    ],
    photos: [
      {
        src: '/assets/field-notes/photo_01.jpg',
        alt: 'Raspberry Pi 5 retail box and Enviro+ Air Quality sensor pack on a wooden desk',
        caption: 'Fig. 01: Borrowed Raspberry Pi 5 kit and Enviro+ board prepped before the trip.',
        fig: 'Fig. 01',
        aspect: 'landscape',
      },
    ],
  },
  {
    id: 'pony-farm',
    index: '02',
    title: 'Location 1: Crystal Palace Park Farm',
    subtitle: 'Why this site · Arrival & first 12-minute reading',
    paragraphs: [
      'I chose Crystal Palace Park because it connects directly to my doctoral reading: Tony Bennett’s The Birth of the Museum, Paul Greenhalgh’s Ephemeral Vistas, and Jan Gehl’s Life Between Buildings on people-focused urban public spaces.',
      'Arriving just before 2 pm on an overcast afternoon, I placed the Pi on a tote bag over a damp bed of leaves beside the farm, powered by a portable bank and connected to Termius via phone hotspot.',
      'A group of teenagers walked ponies and goats out on leads. I stayed 1 to 2 metres back for the full run so my movement and body heat would not distort the readings.',
    ],
    photos: [
      {
        src: '/assets/field-notes/photo_02.jpg',
        alt: 'Three teenagers leading goats behind a green metal fence at Crystal Palace Park Farm (faces redacted)',
        caption: 'Fig. 02: Teens leading goats at the farm enclosure. Faces redacted prior to publication.',
        fig: 'Fig. 02',
        aspect: 'portrait',
      },
    ],
  },
  {
    id: 'dinosaurs',
    index: '03',
    title: 'Location 2: The Dinosaurs',
    subtitle: 'Accessible paths, 1854 Grade I sculptures, and pond microclimate',
    paragraphs: [
      'A short walk from the farm, Crystal Palace Park’s 30 Grade I listed Victorian dinosaurs sit across a pond, offering a clear architectural and ecological contrast to the farm. Their design and installation were superintended by Richard Owen, who coined the term “dinosauria” in 1851.',
      'Aside from the hills, the site is notably accessible with wide, smooth paths, underscored by a pug moving smoothly past in a wheelchair harness while I ran my 15-minute observation.',
      'I set the bare Pi directly on rocks 1 to 2 metres from the water’s edge beneath overcast autumn oaks, again keeping a 1 to 2 metre clearance.',
    ],
    photos: [
      {
        src: '/assets/field-notes/photo_03.jpg',
        alt: 'Two restored Victorian Iguanodon sculptures framed by pond water and autumn trees',
        caption: 'Fig. 03: Restored Iguanodon sculptures overlooking the lower pond.',
        fig: 'Fig. 03',
        aspect: 'landscape',
      },
      {
        src: '/assets/field-notes/photo_04.jpg',
        alt: 'Megalosaurus sculpture on a rocky bank behind the pond',
        caption: 'Fig. 04: Megalosaurus viewed from the accessible lakeside path.',
        fig: 'Fig. 04',
        aspect: 'landscape',
      },
      {
        src: '/assets/field-notes/photo_05.jpg',
        alt: 'Small pug in a pink coat moving along the smooth park path in a rear-wheel harness',
        caption: 'Fig. 05: Smooth lakeside gradient accommodating mixed-pace mobility.',
        fig: 'Fig. 05',
        aspect: 'portrait',
      },
    ],
  },
  {
    id: 'megatherium',
    index: '04',
    title: 'Field encounter: Megatherium restoration',
    subtitle: 'Organic growth vs. rigid monument geometry',
    paragraphs: [
      'Between readings I stopped beside scaffolding enclosing the giant ground sloth sculpture. A sculptor hired for the restoration explained that the arms broke off after a tree trunk it wrapped around grew too wide.',
      'He was shaping a clay mock-up in situ to calibrate measurements before carving the replacement arms in stone: a quiet real-world example of iterative spatial prototyping before permanent fabrication.',
    ],
    photos: [
      {
        src: '/assets/field-notes/photo_06.jpg',
        alt: 'Conservator standing inside scaffolding behind the Megatherium ground sloth sculpture',
        caption: 'Fig. 06: Scaffolding around the Megatherium during active arm restoration.',
        fig: 'Fig. 06',
        aspect: 'portrait',
      },
      {
        src: '/assets/field-notes/photo_07.jpg',
        alt: 'Close view of the sculptor adjusting the clay prototype arm inside the scaffold frame',
        caption: 'Fig. 07: Testing arm geometry in clay before committing to stone.',
        fig: 'Fig. 07',
        aspect: 'portrait',
      },
    ],
  },
  {
    id: 'italian-terraces',
    index: '05',
    title: 'Location 3: The Italian Terraces',
    subtitle: 'Self-surveillance, open-air exposure, and microclimates as third spaces',
    paragraphs: [
      'Paxton’s Crystal Palace is now a void, yet the terraced balustrades still carry Tony Bennett’s “principle of self-surveillance”: wide open planes where visitors simultaneously watch and are watched moving across stone staircases.',
      'I perched the Pi on top of the stone newel post at the base of the balustrade for 16 minutes. At 7.6 °C and 72.8% humidity, this exposed high terrace felt markedly colder and damper than the sheltered lower sites.',
      'Across all three sites, late-November visitors moved briskly in pairs or threes, a stark contrast to summer picnicking. Even in cold weather, people sought liveliness and brief encounters over total retreat.',
    ],
    photos: [
      {
        src: '/assets/field-notes/photo_08.jpg',
        alt: 'Raspberry Pi sensor resting on top of the weathered stone newel post at the Italian Terraces',
        caption: 'Fig. 08: Uncased Pi perched on the stone newel post during the 16-minute terrace log.',
        fig: 'Fig. 08',
        aspect: 'portrait',
      },
      {
        src: '/assets/field-notes/photo_09.jpg',
        alt: 'Wide granite stairs and stone balustrade leading up toward the transmitter tower',
        caption: 'Fig. 09: Sightlines across the open staircase and promenade.',
        fig: 'Fig. 09',
        aspect: 'landscape',
      },
      {
        src: '/assets/field-notes/photo_10.jpg',
        alt: 'Crystal Palace transmitter tower disappearing into overcast November mist',
        caption: 'Fig. 10: Transmitter tower rising into late-afternoon fog above the terraces.',
        fig: 'Fig. 10',
        aspect: 'portrait',
      },
    ],
  },
];

export const ALL_FIELD_PHOTOS: FieldPhoto[] = FIELD_SECTIONS.flatMap((s) => s.photos);

export const FIELD_LESSONS = [
  {
    label: 'Warm-up window',
    detail: 'The first 2 minutes of each log were discarded as sensor normalisation drift while the Pi settled to ambient conditions.',
  },
  {
    label: 'Gas & self-heating',
    detail: 'Gas readings climbed throughout every short run because board heat warms the sensor; keep one session powered across all sites or run well past 15 minutes.',
  },
  {
    label: 'Elevation signal',
    detail: 'Barometric pressure tracked terrain reliably: Italian Terraces lowest pressure (highest ground), Dinosaurs highest pressure (lowest ground).',
  },
  {
    label: 'Simultaneous baseline',
    detail: 'Light lux dropped sharply between sites largely due to time of day; comparing outdoor microclimates fairly requires synchronised multi-node deployment and a strict timer.',
  },
];

export const FIELD_REFERENCES = [
  '1. Tony Bennett, The Birth of the Museum: History, Theory, Politics (London: Routledge, 1995), pp. 101, 204.',
  '2. Paul Greenhalgh, Ephemeral Vistas: The Expositions Universelles, Great Exhibitions and World’s Fairs, 1851 to 1939.',
  '3. Jan Gehl, Life Between Buildings: Using Public Space, trans. Jo Koch (Washington, DC: Island Press, 2011), p. 175.',
  '4. Vikas Mehta, The Street: A Quintessential Social Public Space (Abingdon: Routledge, 2013), p. 103 [citing William H. Whyte, 1980].',
];

export interface ArchiveProject {
  id: string;
  index: string;
  title: string;
  year: string;
  discipline: string;
  recognition?: string;
  problem: string;
  prototype: string;
  differently: string;
  url: string;
}

export const EARLIER_PROJECTS: ArchiveProject[] = [
  {
    id: 'toyota-gr-cup',
    index: 'A1',
    title: 'Toyota GR Cup',
    year: '2025',
    discipline: 'Motorsport strategy',
    recognition: 'Winner of the Real Time Analytics Award from Toyota GAZOO Racing Development',
    problem:
      'Race engineers juggling live telemetry, tyre wear, and changing weather need immediate pit-window clarity rather than scattered raw charts.',
    prototype:
      'A real-time dashboard simulator uniting track position, tyre degradation, weather feeds, and chassis telemetry into push or defend strategy prompts.',
    differently:
      'Trim secondary telemetry layers early so the single highest-stakes decision window commands attention under pit-wall pressure.',
    url: 'https://gr86strategy.netlify.app/',
  },
  {
    id: 'lux-ops',
    index: 'A2',
    title: 'Lux Ops',
    year: '2025',
    discipline: 'Operations intelligence',
    problem:
      'High-demand operational environments across motorsport, fleets, aerial systems, and estates produce dense telemetry streams that obscure critical decisions.',
    prototype:
      'A bespoke operations intelligence platform translating multi-source live telemetry into clear, role-specific situational awareness dashboards.',
    differently:
      'Co-design alert thresholds alongside frontline operators from day one so dashboards surface genuine friction before routine noise.',
    url: 'https://lux-ops.com/',
  },
];

