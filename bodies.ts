import * as THREE from "three";

export type TextureKind =
  | "sun"
  | "mercury"
  | "venus"
  | "earth"
  | "mars"
  | "jupiter"
  | "saturn"
  | "uranus"
  | "neptune"
  | "moon"
  | "io"
  | "europa"
  | "ganymede"
  | "callisto"
  | "clouds";

export type BodyKind = "star" | "planet" | "moon";

export type BodyFacts = {
  type: string;
  diameter: string;
  distance: string;
  period: string;
  day: string;
  moons: string;
  summary: string;
};

export type BodyDef = {
  id: string;
  name: string;
  kind: BodyKind;
  parentId?: string;
  radius: number;
  /** Semi-major axis in scene units. 0 for the Sun. */
  distance: number;
  eccentricity: number;
  /** Orbital plane tilt, radians. */
  inclination: number;
  /** Longitude of the ascending node, radians. */
  node: number;
  /** Explicit angular speed (rad / sim-second). Moons set this; planets use Kepler. */
  omega?: number;
  phase: number;
  /** Axial tilt, radians, around local X. */
  tilt: number;
  /** Visual spin, radians per simulation second. */
  spin: number;
  texture: TextureKind;
  roughness: number;
  swatch: string;
  atmosphere?: string;
  ring?: { inner: number; outer: number; color: string; strength: number };
  focusDist: number;
  trail: string;
  facts: BodyFacts;
};

/** One Earth orbit at 1× takes this many seconds. */
export const EARTH_PERIOD = 32;
export const EARTH_DISTANCE = 11.2;

export const KEPLER_K = (Math.PI * 2 / EARTH_PERIOD) * Math.pow(EARTH_DISTANCE, 1.5);

const MOON_YEAR = (Math.PI * 2 * 8) / EARTH_PERIOD;

export function omegaFor(body: BodyDef) {
  if (body.omega != null) return body.omega;
  if (body.distance <= 0) return 0;
  return KEPLER_K / Math.pow(body.distance, 1.5);
}

export function orbitPosition(body: BodyDef, theta: number, target: THREE.Vector3) {
  const a = body.distance;
  const e = body.eccentricity;
  const x = a * (Math.cos(theta) - e);
  const zFlat = a * Math.sqrt(Math.max(0, 1 - e * e)) * Math.sin(theta);
  const incl = body.inclination;
  target.set(x, zFlat * Math.sin(incl), zFlat * Math.cos(incl));
  return target;
}

export const BODIES: BodyDef[] = [
  {
    id: "sun",
    name: "Sun",
    kind: "star",
    radius: 2.45,
    distance: 0,
    eccentricity: 0,
    inclination: 0,
    node: 0,
    phase: 0,
    tilt: 0.1,
    spin: 0.12,
    texture: "sun",
    roughness: 1,
    swatch: "#f0d7a2",
    focusDist: 12,
    trail: "#f2f4f7",
    facts: {
      type: "G-type star",
      diameter: "1.39 million km",
      distance: "Center",
      period: "—",
      day: "25 days at equator",
      moons: "The system",
      summary:
        "The Sun holds almost all of the mass in the solar system. Its light takes about eight minutes to reach Earth.",
    },
  },
  {
    id: "mercury",
    name: "Mercury",
    kind: "planet",
    parentId: "sun",
    radius: 0.32,
    distance: 6.5,
    eccentricity: 0.16,
    inclination: 0.07,
    node: 0.4,
    phase: 0.7,
    tilt: 0.01,
    spin: 0.22,
    texture: "mercury",
    roughness: 0.96,
    swatch: "#9a9590",
    focusDist: 2.5,
    trail: "#b7b2ac",
    facts: {
      type: "Terrestrial",
      diameter: "4,879 km",
      distance: "0.39 AU",
      period: "88 days",
      day: "59 days",
      moons: "None",
      summary:
        "The smallest planet and the one with the most oval orbit. It has almost no air, so days and nights swing between scorching and frozen.",
    },
  },
  {
    id: "venus",
    name: "Venus",
    kind: "planet",
    parentId: "sun",
    radius: 0.54,
    distance: 8.7,
    eccentricity: 0.01,
    inclination: 0.02,
    node: 1.1,
    phase: 2.2,
    tilt: 0.09,
    spin: -0.1,
    texture: "venus",
    roughness: 0.72,
    swatch: "#e2d2a4",
    atmosphere: "#e6d3a2",
    focusDist: 3.5,
    trail: "#d9d0b8",
    facts: {
      type: "Terrestrial",
      diameter: "12,104 km",
      distance: "0.72 AU",
      period: "225 days",
      day: "243 days",
      moons: "None",
      summary:
        "A thick carbon-dioxide atmosphere makes Venus the hottest planet. It also spins backwards, slower than it orbits the Sun.",
    },
  },
  {
    id: "earth",
    name: "Earth",
    kind: "planet",
    parentId: "sun",
    radius: 0.56,
    distance: 11.2,
    eccentricity: 0.017,
    inclination: 0,
    node: 0,
    phase: 0.85,
    tilt: 0.41,
    spin: 0.72,
    texture: "earth",
    roughness: 0.62,
    swatch: "#3d7ec2",
    atmosphere: "#8eb6ea",
    focusDist: 3.6,
    trail: "#b9cbe0",
    facts: {
      type: "Terrestrial",
      diameter: "12,742 km",
      distance: "1.00 AU",
      period: "365 days",
      day: "24 hours",
      moons: "1",
      summary:
        "The only world known to have liquid surface water and life. Its axis tilt gives the seasons.",
    },
  },
  {
    id: "moon",
    name: "Moon",
    kind: "moon",
    parentId: "earth",
    radius: 0.16,
    distance: 1.28,
    eccentricity: 0.03,
    inclination: 0.09,
    node: 0.5,
    omega: MOON_YEAR,
    phase: 1.4,
    tilt: 0.09,
    spin: 0.2,
    texture: "moon",
    roughness: 1,
    swatch: "#c5c2bb",
    focusDist: 1.35,
    trail: "#d5d2cb",
    facts: {
      type: "Moon of Earth",
      diameter: "3,475 km",
      distance: "384,400 km",
      period: "27 days",
      day: "27 days",
      moons: "—",
      summary:
        "Earth’s only natural satellite. It keeps the same face toward us because its spin and orbit take the same time.",
    },
  },
  {
    id: "mars",
    name: "Mars",
    kind: "planet",
    parentId: "sun",
    radius: 0.38,
    distance: 14.2,
    eccentricity: 0.08,
    inclination: 0.05,
    node: 0.75,
    phase: 3.5,
    tilt: 0.44,
    spin: 0.68,
    texture: "mars",
    roughness: 0.9,
    swatch: "#c4653c",
    atmosphere: "#e7a088",
    focusDist: 2.9,
    trail: "#d7a090",
    facts: {
      type: "Terrestrial",
      diameter: "6,779 km",
      distance: "1.52 AU",
      period: "687 days",
      day: "24.6 hours",
      moons: "2",
      summary:
        "The red comes from iron oxide dust. Olympus Mons, the tallest volcano in the solar system, stands here under a thin carbon-dioxide sky.",
    },
  },
  {
    id: "jupiter",
    name: "Jupiter",
    kind: "planet",
    parentId: "sun",
    radius: 1.78,
    distance: 20.8,
    eccentricity: 0.04,
    inclination: 0.02,
    node: 2.2,
    phase: 1.55,
    tilt: 0.05,
    spin: 1.15,
    texture: "jupiter",
    roughness: 0.52,
    swatch: "#d2b08a",
    atmosphere: "#e2c4a4",
    focusDist: 8.5,
    trail: "#e0d0bc",
    facts: {
      type: "Gas giant",
      diameter: "139,820 km",
      distance: "5.20 AU",
      period: "11.9 years",
      day: "9.9 hours",
      moons: "95 known",
      summary:
        "The largest planet. The Great Red Spot is a storm wider than Earth that has been raging for centuries.",
    },
  },
  {
    id: "io",
    name: "Io",
    kind: "moon",
    parentId: "jupiter",
    radius: 0.13,
    distance: 2.7,
    eccentricity: 0.01,
    inclination: 0.01,
    node: 0.2,
    omega: 1.35,
    phase: 0.4,
    tilt: 0,
    spin: 0.7,
    texture: "io",
    roughness: 0.8,
    swatch: "#e2c15a",
    focusDist: 1.15,
    trail: "#ead7a0",
    facts: {
      type: "Moon of Jupiter",
      diameter: "3,643 km",
      distance: "422,000 km",
      period: "1.8 days",
      day: "1.8 days",
      moons: "—",
      summary: "The most volcanic body in the solar system. Sulfur paints it yellow, orange, and black.",
    },
  },
  {
    id: "europa",
    name: "Europa",
    kind: "moon",
    parentId: "jupiter",
    radius: 0.12,
    distance: 3.25,
    eccentricity: 0.01,
    inclination: 0.015,
    node: 0.8,
    omega: 0.95,
    phase: 2.1,
    tilt: 0.02,
    spin: 0.45,
    texture: "europa",
    roughness: 0.35,
    swatch: "#efe8dc",
    focusDist: 1.1,
    trail: "#f4f0e8",
    facts: {
      type: "Moon of Jupiter",
      diameter: "3,122 km",
      distance: "671,000 km",
      period: "3.5 days",
      day: "3.5 days",
      moons: "—",
      summary: "An ice shell crossed by long cracks, with a deep ocean likely hidden underneath.",
    },
  },
  {
    id: "ganymede",
    name: "Ganymede",
    kind: "moon",
    parentId: "jupiter",
    radius: 0.17,
    distance: 3.95,
    eccentricity: 0.01,
    inclination: 0.02,
    node: 1.4,
    omega: 0.58,
    phase: 4.2,
    tilt: 0.02,
    spin: 0.35,
    texture: "ganymede",
    roughness: 0.85,
    swatch: "#b5aa9c",
    focusDist: 1.35,
    trail: "#d2ccc2",
    facts: {
      type: "Moon of Jupiter",
      diameter: "5,268 km",
      distance: "1.07 million km",
      period: "7.2 days",
      day: "7.2 days",
      moons: "—",
      summary: "The largest moon in the solar system — bigger than Mercury — with its own magnetic field.",
    },
  },
  {
    id: "callisto",
    name: "Callisto",
    kind: "moon",
    parentId: "jupiter",
    radius: 0.15,
    distance: 4.85,
    eccentricity: 0.02,
    inclination: 0.02,
    node: 2.2,
    omega: 0.34,
    phase: 1.1,
    tilt: 0,
    spin: 0.25,
    texture: "callisto",
    roughness: 0.95,
    swatch: "#7e756c",
    focusDist: 1.25,
    trail: "#b2aaa2",
    facts: {
      type: "Moon of Jupiter",
      diameter: "4,821 km",
      distance: "1.88 million km",
      period: "16.7 days",
      day: "16.7 days",
      moons: "—",
      summary: "An ancient, dark surface saturated with craters, and the outermost of the four Galilean moons.",
    },
  },
  {
    id: "saturn",
    name: "Saturn",
    kind: "planet",
    parentId: "sun",
    radius: 1.5,
    distance: 27.2,
    eccentricity: 0.05,
    inclination: 0.04,
    node: 0.55,
    phase: 4.3,
    tilt: 0.47,
    spin: 1.05,
    texture: "saturn",
    roughness: 0.5,
    swatch: "#e6d7b0",
    atmosphere: "#f0e2c4",
    ring: { inner: 2.05, outer: 3.55, color: "#e4d7bc", strength: 0.95 },
    focusDist: 11.5,
    trail: "#ebe2d0",
    facts: {
      type: "Gas giant",
      diameter: "116,460 km",
      distance: "9.58 AU",
      period: "29.4 years",
      day: "10.7 hours",
      moons: "146 known",
      summary:
        "The least dense planet — it would float in water if you had an ocean large enough. The rings are ice and rock, meters to kilometers thick.",
    },
  },
  {
    id: "uranus",
    name: "Uranus",
    kind: "planet",
    parentId: "sun",
    radius: 0.98,
    distance: 33.2,
    eccentricity: 0.04,
    inclination: 0.03,
    node: 1.8,
    phase: 2.7,
    tilt: 1.71,
    spin: -0.55,
    texture: "uranus",
    roughness: 0.42,
    swatch: "#b7ddd4",
    atmosphere: "#c8efe6",
    ring: { inner: 1.45, outer: 2.15, color: "#d5ebe6", strength: 0.42 },
    focusDist: 6.4,
    trail: "#d5ebe6",
    facts: {
      type: "Ice giant",
      diameter: "50,724 km",
      distance: "19.2 AU",
      period: "84 years",
      day: "17.2 hours",
      moons: "28 known",
      summary:
        "Uranus rolls around the Sun on its side, with an axial tilt of about 98°. Methane in the air gives it a pale blue-green color.",
    },
  },
  {
    id: "neptune",
    name: "Neptune",
    kind: "planet",
    parentId: "sun",
    radius: 0.96,
    distance: 38.8,
    eccentricity: 0.01,
    inclination: 0.028,
    node: 2.9,
    phase: 5.2,
    tilt: 0.49,
    spin: 0.62,
    texture: "neptune",
    roughness: 0.45,
    swatch: "#3d62c8",
    atmosphere: "#7aa2ee",
    focusDist: 6.2,
    trail: "#b7c6e6",
    facts: {
      type: "Ice giant",
      diameter: "49,244 km",
      distance: "30.1 AU",
      period: "165 years",
      day: "16.1 hours",
      moons: "16 known",
      summary:
        "The windiest planet, with storms that outrun the speed of sound. Voyager 2 is the only spacecraft to have visited.",
    },
  },
];

export const BODY_BY_ID: Record<string, BodyDef> = Object.fromEntries(BODIES.map((b) => [b.id, b]));

const childMap = new Map<string, BodyDef[]>();
for (const body of BODIES) {
  if (!body.parentId) continue;
  const list = childMap.get(body.parentId) ?? [];
  list.push(body);
  childMap.set(body.parentId, list);
}

export function childrenOf(id: string): BodyDef[] {
  return childMap.get(id) ?? [];
}

export const SUN = BODIES[0];
export const CATALOG = BODIES.filter((b) => b.kind !== "moon");
