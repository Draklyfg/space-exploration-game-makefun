// The Ember Reach star system: one star, seven planets worth reaching, a home
// station, a drifting asteroid belt and three drifting signal anomalies.
// Every position is fixed by hand and every surface detail comes from a seeded
// stream, so the map is identical on every load.
import { makeRandom } from './random.js';

const WORLD_SEED = 20261204;

function makePlanet(spec, rng) {
  const spots = [];
  const spotCount = 5 + rng.int(0, 3);
  for (let i = 0; i < spotCount; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(0, spec.radius * 0.55);
    spots.push({
      dx: Math.cos(angle) * dist,
      dy: Math.sin(angle) * dist,
      r: rng.range(spec.radius * 0.12, spec.radius * 0.3),
      shade: rng.pick(['dark', 'light', 'accent']),
    });
  }
  return {
    ...spec,
    spots,
    surveyed: false,
    scanProgress: 0,
    scannedTimes: 0,
  };
}

export function buildStarSystem() {
  const rng = makeRandom(WORLD_SEED);
  const planets = [
    makePlanet({
      id: 'hearth', name: 'Hearth', kind: 'homeworld',
      x: 950, y: -150, radius: 95,
      palette: { base: '#2e7f8f', dark: '#17495c', light: '#7fd4c9', accent: '#cfe8a8' },
      yield: { ore: 0, bio: 0, data: 0 },
      blurb: 'Homeworld. The survey began here.',
    }, rng),
    makePlanet({
      id: 'pyrrhos', name: 'Pyrrhos', kind: 'lava world',
      x: -1250, y: -700, radius: 78,
      palette: { base: '#b3401f', dark: '#571505', light: '#ff9a3d', accent: '#ffd23d' },
      yield: { ore: 8, bio: 0, data: 4 },
      blurb: 'Lava world. Vents rich in ore.',
    }, rng),
    makePlanet({
      id: 'virell', name: 'Virell', kind: 'jungle world',
      x: 1500, y: 900, radius: 88,
      palette: { base: '#2f7a3d', dark: '#123f1e', light: '#8fd47a', accent: '#d8f79a' },
      yield: { ore: 0, bio: 10, data: 0 },
      blurb: 'Jungle world. Chlorophyll everywhere.',
    }, rng),
    makePlanet({
      id: 'keth', name: 'Keth', kind: 'ice world',
      x: -2600, y: 500, radius: 70,
      palette: { base: '#9fc4d8', dark: '#4a7086', light: '#eef7ff', accent: '#7fd4e8' },
      yield: { ore: 5, bio: 6, data: 0 },
      blurb: 'Ice world. A warm ocean below.',
    }, rng),
    makePlanet({
      id: 'ossuary', name: 'Ossuary', kind: 'ruin world',
      x: 600, y: -2400, radius: 64,
      palette: { base: '#6b5a7d', dark: '#332741', light: '#b39ecf', accent: '#e8c9ff' },
      yield: { ore: 4, bio: 0, data: 9 },
      blurb: 'Ruin world. Something built here.',
    }, rng),
    makePlanet({
      id: 'zephyr', name: 'Zephyr', kind: 'gas giant',
      x: -900, y: 2100, radius: 130,
      palette: { base: '#c98f3d', dark: '#7a4d16', light: '#f2cd8a', accent: '#fff0c2' },
      yield: { ore: 0, bio: 0, data: 3, fuel: 45 },
      blurb: 'Gas giant. Skim hydrogen to refuel.',
    }, rng),
    makePlanet({
      id: 'nadir', name: 'Nadir', kind: 'rogue world',
      x: 2900, y: -1900, radius: 58,
      palette: { base: '#3d2b5c', dark: '#160d2b', light: '#8a6fd0', accent: '#c9b3ff' },
      yield: { ore: 6, bio: 0, data: 12 },
      blurb: 'Rogue world. The strangest signal.',
    }, rng),
  ];

  // Lantern Station holds orbit just off Hearth: dock here to refuel and repair.
  const station = { name: 'Lantern Station', x: 950 + 185, y: -150 - 90, radius: 26 };

  // Asteroid belt strung between Pyrrhos and Virell: mineable, and hard on hulls.
  const asteroids = [];
  for (let i = 0; i < 26; i++) {
    const angle = rng.range(0, Math.PI * 2);
    const dist = rng.range(150, 620);
    const cx = -150 + Math.cos(angle) * dist * 1.6;
    const cy = 250 + Math.sin(angle) * dist;
    const verts = [];
    const points = 7 + rng.int(0, 3);
    for (let v = 0; v < points; v++) {
      verts.push(rng.range(0.7, 1.3));
    }
    asteroids.push({
      x: cx, y: cy, radius: rng.range(14, 30),
      verts, spin: rng.range(-0.4, 0.4), angle: rng.range(0, Math.PI * 2),
      driftX: rng.range(-6, 6), driftY: rng.range(-6, 6),
      ore: rng.int(2, 5),
    });
  }

  // Three drifting anomalies: scan them for pure data and a log entry each.
  const anomalies = [
    { id: 'anomaly-1', name: 'Signal Alpha', x: -1900, y: 1500, found: false },
    { id: 'anomaly-2', name: 'Signal Beta', x: 2200, y: -1100, found: false },
    { id: 'anomaly-3', name: 'Signal Gamma', x: 300, y: 1600, found: false },
  ];

  return {
    star: { x: 0, y: 0, radius: 210 },
    planets,
    station,
    asteroids,
    anomalies,
    bounds: 3400,
  };
}

// A planet's scan ring reaches a little past its surface.
export function scanRange(planet) {
  return planet.radius + 170;
}

// Distance from a point to the system's edge, for the nav readout.
export function distanceTo(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
