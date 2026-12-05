// Emberdrift Survey: bootstrap, game loop, phases (title / playing / over),
// camera, particles, and the ?demo= presets the maker uses for screenshots.
// The demo presets only arrange a real game state and freeze it; the picture
// is always the game's own code rendering, never a composite.
import { buildStarSystem, distanceTo } from './world.js';
import { Ship } from './ship.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { drawGame, VIEW_W, VIEW_H } from './render.js';
import { updateInteractions, addLog, scoreOf } from './scan.js';

const MISSION_SECONDS = 480;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const sounds = new SoundBank();
const input = new Input(canvas);

function freshState() {
  const world = buildStarSystem();
  const hearth = world.planets.find((p) => p.id === 'hearth');
  const ship = new Ship(hearth.x + 260, hearth.y + 180);
  ship.angle = Math.PI * 0.15;
  const state = {
    phase: 'title',
    paused: false,
    frozen: false,
    time: 0,
    timeLeft: MISSION_SECONDS,
    world,
    ship,
    camera: { x: ship.x, y: ship.y },
    resources: { ore: 0, bio: 0, data: 0 },
    discoveries: 0,
    log: [],
    particles: [],
    hint: '',
    lost: false,
    docked: false,
    scooping: false,
    mineAccumulator: 0,
    lowFuelWarned: false,
    sfx(name) {
      sounds.play(name);
    },
    burst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = 30 + Math.random() * 90;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          life: 0.7 + Math.random() * 0.6,
          maxLife: 1.3,
          size: 1.5 + Math.random() * 2.5,
          color,
        });
      }
    },
    surveyedCount() {
      return this.world.planets.filter((p) => p.surveyed).length;
    },
  };
  addLog(state, 'Lantern launched from Hearth. Survey window open: 8:00.');
  return state;
}

let state = freshState();

// Demo presets: fixed, playable states for the maker's screenshots.
function applyDemo(preset) {
  const world = state.world;
  const ship = state.ship;
  const byId = (id) => world.planets.find((p) => p.id === id);
  state.phase = 'playing';
  state.frozen = true;
  state.log = [];
  const setSurveyed = (id, ore, bio, data, blurb) => {
    const p = byId(id);
    p.surveyed = true;
    p.scannedTimes = 1;
    state.resources.ore += ore;
    state.resources.bio += bio;
    state.resources.data += data;
    state.discoveries += 1;
    state.log.push({ time: '07:12', text: `Surveyed ${p.name}: ${blurb}` });
  };
  if (preset === 'cover') {
    // Mid-flight toward Pyrrhos, scan running, log open, fuel healthy.
    ship.x = -980;
    ship.y = -520;
    ship.angle = Math.PI * 0.78;
    ship.vx = 150;
    ship.vy = 110;
    ship.thrusting = true;
    ship.fuel = 78;
    ship.hull = 100;
    state.timeLeft = 402;
    state.time = 78;
    setSurveyed('hearth', 0, 0, 0, 'Homeworld. The survey began here.');
    state.log.unshift({ time: '06:42', text: 'Plotting a course for Pyrrhos. Volcanic vents ahead.' });
    byId('pyrrhos').scanProgress = 0.55;
    input.navTarget = { x: byId('pyrrhos').x, y: byId('pyrrhos').y, label: 'Pyrrhos' };
    state.hint = 'Hold E — SCAN Pyrrhos';
  } else if (preset === 'scan') {
    // Deep in Zephyr's cloud tops, scanning the giant, log filling up.
    const z = byId('zephyr');
    ship.x = z.x - 210;
    ship.y = z.y - 120;
    ship.angle = Math.PI * 0.25;
    ship.vx = 60;
    ship.vy = 40;
    ship.thrusting = true;
    ship.fuel = 54;
    ship.hull = 92;
    state.timeLeft = 250;
    state.time = 230;
    setSurveyed('pyrrhos', 8, 0, 4, 'Lava world. Vents rich in ore.');
    setSurveyed('virell', 0, 10, 0, 'Jungle world. Chlorophyll everywhere.');
    setSurveyed('keth', 5, 6, 0, 'Ice world. A warm ocean below.');
    state.log.unshift({ time: '04:10', text: 'Scooping hydrogen at Zephyr: fuel rising.' });
    z.scanProgress = 0.8;
    input.navTarget = { x: z.x, y: z.y, label: 'Zephyr' };
    state.hint = 'Hold E — SCAN Zephyr  |  Skimming hydrogen: +FUEL';
  } else if (preset === 'harvest') {
    // In the belt, mining a rock, ore piling up, clock running down.
    const rock = world.asteroids[4];
    ship.x = rock.x - 70;
    ship.y = rock.y + 40;
    ship.angle = Math.PI * 0.05;
    ship.vx = 20;
    ship.vy = -12;
    ship.thrusting = false;
    ship.fuel = 41;
    ship.hull = 88;
    state.timeLeft = 155;
    state.time = 325;
    setSurveyed('pyrrhos', 8, 0, 4, 'Lava world. Vents rich in ore.');
    setSurveyed('virell', 0, 10, 0, 'Jungle world. Chlorophyll everywhere.');
    setSurveyed('ossuary', 4, 0, 9, 'Ruin world. Something built here.');
    state.resources.ore += 12;
    state.log.unshift({ time: '02:35', text: 'Mining the belt: ore hold filling. Nadir still unvisited.' });
    input.navTarget = { x: 2900, y: -1900, label: 'Nadir' };
    state.hint = `Hold E — MINE asteroid (${Math.ceil(rock.ore)} ORE left)`;
    state.burst(rock.x, rock.y, '#d8c9a8', 10);
  } else if (preset === 'lowfuel') {
    // Fuel critical, hull scraped, one minute left: the run-home decision.
    const station = world.station;
    ship.x = station.x - 260;
    ship.y = station.y + 190;
    ship.angle = -Math.PI * 0.6;
    ship.vx = 90;
    ship.vy = -70;
    ship.thrusting = true;
    ship.fuel = 12;
    ship.hull = 62;
    state.timeLeft = 65;
    state.time = 415;
    setSurveyed('pyrrhos', 8, 0, 4, 'Lava world. Vents rich in ore.');
    setSurveyed('virell', 0, 10, 0, 'Jungle world. Chlorophyll everywhere.');
    setSurveyed('keth', 5, 6, 0, 'Ice world. A warm ocean below.');
    setSurveyed('ossuary', 4, 0, 9, 'Ruin world. Something built here.');
    state.resources.data += 6;
    state.discoveries += 1;
    state.log.unshift({ time: '01:05', text: 'Signal Alpha resolved: an old beacon, +6 DATA.' });
    state.log.unshift({ time: '01:02', text: 'LOW FUEL — burn for Lantern Station or lose the skiff.' });
    input.navTarget = { x: station.x, y: station.y, label: 'Lantern Station' };
    state.hint = 'LOW FUEL — dock at Lantern Station or skim Zephyr';
  }
  state.camera.x = ship.x;
  state.camera.y = ship.y;
}

function screenToWorld(sx, sy) {
  return {
    x: sx - VIEW_W / 2 + state.camera.x,
    y: sy - VIEW_H / 2 + state.camera.y,
  };
}
input.toWorld = screenToWorld;

function nearestPlanetAt(worldX, worldY) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.world.planets) {
    const d = distanceTo(worldX, worldY, planet.x, planet.y);
    if (d < planet.radius + 40 && d < bestDist) {
      best = planet;
      bestDist = d;
    }
  }
  return best;
}

function endMission(lost) {
  state.phase = 'over';
  state.lost = lost;
  if (lost) {
    addLog(state, 'Lantern lost. The Reach keeps its secrets.');
  } else {
    addLog(state, `Survey window closed. Final score ${scoreOf(state)}.`);
  }
}

function update(dt) {
  state.time += dt;
  if (state.phase === 'title') {
    if (input.confirmPressed || input.mouse.clicked) {
      sounds.unlock();
      state.phase = 'playing';
      addLog(state, 'Survey under way. First stop: your nav marker.');
    }
    // Slow drift through empty starfield behind the title.
    state.camera.x = -700 + Math.cos(state.time * 0.05) * 120;
    state.camera.y = -1500 + Math.sin(state.time * 0.05) * 90;
    return;
  }
  if (state.phase === 'over') {
    if (input.restartPressed || input.mouse.clicked) {
      state = freshState();
      state.phase = 'playing';
    }
    return;
  }
  if (input.pausePressed) state.paused = !state.paused;
  if (input.mutePressed) sounds.toggleMute();
  if (state.paused) return;

  // Clicking the map (re)sets the nav marker, snapping to a planet when close.
  if (input.mouse.clicked) {
    const planet = nearestPlanetAt(input.mouse.worldX, input.mouse.worldY);
    if (planet) {
      input.navTarget = { x: planet.x, y: planet.y, label: planet.name };
    } else if (distanceTo(input.mouse.worldX, input.mouse.worldY, state.world.station.x, state.world.station.y) < 60) {
      input.navTarget = { x: state.world.station.x, y: state.world.station.y, label: 'Lantern Station' };
    } else {
      input.navTarget = { x: input.mouse.worldX, y: input.mouse.worldY, label: 'Nav point' };
    }
    sounds.unlock();
  }

  state.ship.update(dt, input);
  state.hint = updateInteractions(dt, state, state.world, input);

  // Drifting asteroids keep the belt alive.
  for (const rock of state.world.asteroids) {
    rock.x += rock.driftX * dt;
    rock.y += rock.driftY * dt;
  }

  // Camera chases the skiff, eased.
  state.camera.x += (state.ship.x - state.camera.x) * Math.min(1, dt * 4);
  state.camera.y += (state.ship.y - state.camera.y) * Math.min(1, dt * 4);

  // Exhaust puffs while thrusting.
  if (state.ship.thrusting && Math.random() < 0.6) {
    const back = state.ship.angle + Math.PI;
    state.particles.push({
      x: state.ship.x + Math.cos(back) * 14,
      y: state.ship.y + Math.sin(back) * 14,
      vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
      vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
      life: 0.5,
      maxLife: 0.5,
      size: 2 + Math.random() * 2,
      color: '#ffb454',
    });
  }
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // Fuel warnings, once per threshold.
  if (state.ship.fuel < 25 && !state.lowFuelWarned) {
    state.lowFuelWarned = true;
    sounds.play('warning');
    addLog(state, 'LOW FUEL warning. Dock at Lantern Station or skim Zephyr.');
  }
  if (state.ship.fuel > 30) state.lowFuelWarned = false;

  // The clock decides the mission; the hull decides survival.
  state.timeLeft -= dt;
  if (state.ship.hull <= 0) {
    endMission(true);
  } else if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    endMission(false);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) update(dt);
  drawGame(ctx, state, state.world, input, state.hint);
  input.endFrame();
  requestAnimationFrame(frame);
}

const demo = new URLSearchParams(location.search).get('demo');
if (demo) {
  applyDemo(demo);
  // Frozen demo states still draw one honest frame of the live game.
  drawGame(ctx, state, state.world, input, state.hint);
  requestAnimationFrame(frame);
} else {
  requestAnimationFrame(frame);
}
