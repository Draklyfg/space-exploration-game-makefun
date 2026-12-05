// Scanning, mining, scooping and docking: every way the survey turns a place
// into resources, a discovery log entry and a reason to fly somewhere next.
import { scanRange, distanceTo } from './world.js';

export const SCAN_SECONDS = 2.5;
export const MINE_RATE_PER_SECOND = 1.6;

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function addLog(state, text) {
  state.log.unshift({ time: formatClock(state.timeLeft), text });
  if (state.log.length > 8) state.log.length = 8;
}

export function scoreOf(state) {
  const r = state.resources;
  return r.ore * 1 + r.bio * 2 + r.data * 3 + state.discoveries * 15;
}

export function nearestPlanetInScanRange(ship, world) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of world.planets) {
    const d = distanceTo(ship.x, ship.y, planet.x, planet.y);
    if (d < scanRange(planet) && d < bestDist) {
      best = planet;
      bestDist = d;
    }
  }
  return best;
}

export function nearestAsteroid(ship, world) {
  let best = null;
  let bestDist = Infinity;
  for (const rock of world.asteroids) {
    if (rock.ore <= 0) continue;
    const d = distanceTo(ship.x, ship.y, rock.x, rock.y);
    if (d < rock.radius + 70 && d < bestDist) {
      best = rock;
      bestDist = d;
    }
  }
  return best;
}

export function nearStation(ship, world) {
  return distanceTo(ship.x, ship.y, world.station.x, world.station.y) < 110;
}

export function nearAnomaly(ship, world) {
  for (const anomaly of world.anomalies) {
    if (!anomaly.found && distanceTo(ship.x, ship.y, anomaly.x, anomaly.y) < 130) {
      return anomaly;
    }
  }
  return null;
}

function completeScan(state, planet) {
  const first = planet.scannedTimes === 0;
  planet.scannedTimes += 1;
  planet.scanProgress = 0;
  if (first) {
    planet.surveyed = true;
    state.discoveries += 1;
    for (const [key, amount] of Object.entries(planet.yield)) {
      if (key === 'fuel') continue;
      state.resources[key] += amount;
    }
    addLog(state, `Surveyed ${planet.name}: ${planet.blurb}`);
    state.sfx('discovery');
    state.burst(planet.x, planet.y, planet.palette.light, 26);
  } else {
    state.resources.data += 1;
    addLog(state, `Re-scanned ${planet.name}: +1 DATA (deep reading).`);
    state.sfx('scan');
  }
}

// One frame of every interaction. Returns a short hint line for the HUD.
export function updateInteractions(dt, state, world, input) {
  const ship = state.ship;
  let hint = '';

  // Collisions with planets and the star hurt; asteroids hurt more.
  for (const planet of world.planets) {
    const damage = ship.collideWith(planet.x, planet.y, planet.radius);
    if (damage > 0) {
      addLog(state, `Hull scrape on ${planet.name}: -${damage.toFixed(0)} HULL.`);
      state.sfx('thud');
    }
  }
  const starDamage = ship.collideWith(world.star.x, world.star.y, world.star.radius);
  if (starDamage > 0) {
    addLog(state, 'Too close to Ember! Heat damage to the hull.');
    state.sfx('thud');
  }
  for (const rock of world.asteroids) {
    const damage = ship.collideWith(rock.x, rock.y, rock.radius);
    if (damage > 0) {
      addLog(state, `Asteroid strike: -${damage.toFixed(0)} HULL.`);
      state.sfx('thud');
    }
  }

  // Hold E near a planet to scan it. The ring shows the progress.
  const planet = nearestPlanetInScanRange(ship, world);
  if (planet) {
    if (input.interact) {
      planet.scanProgress += dt / SCAN_SECONDS;
      if (planet.scanProgress >= 1) completeScan(state, planet);
    } else {
      planet.scanProgress = Math.max(0, planet.scanProgress - dt * 0.8);
    }
    hint = planet.surveyed
      ? `Hold E — deep-scan ${planet.name} (+1 DATA)`
      : `Hold E — SCAN ${planet.name}`;
    if (planet.id === 'zephyr') hint += '  |  Skimming hydrogen: +FUEL';
  }

  // Zephyr's cloud tops refuel the skiff while it flies through them.
  const zephyr = world.planets.find((p) => p.id === 'zephyr');
  if (zephyr && distanceTo(ship.x, ship.y, zephyr.x, zephyr.y) < zephyr.radius + 60) {
    if (ship.fuel < 100) {
      ship.refuel(14 * dt);
      if (!state.scooping) {
        state.scooping = true;
        addLog(state, 'Scooping hydrogen at Zephyr: fuel rising.');
      }
    }
  } else {
    state.scooping = false;
  }

  // Hold E on a rock to mine ore out of it.
  const rock = nearestAsteroid(ship, world);
  if (rock && !planet) {
    if (input.interact) {
      const mined = Math.min(rock.ore, MINE_RATE_PER_SECOND * dt);
      rock.ore -= mined;
      state.resources.ore += mined;
      state.mineAccumulator += mined;
      if (state.mineAccumulator >= 1) {
        state.mineAccumulator -= 1;
        state.burst(rock.x, rock.y, '#d8c9a8', 3);
        state.sfx('tick');
      }
    }
    hint = `Hold E — MINE asteroid (${Math.ceil(rock.ore)} ORE left)`;
  }

  // Docking at Lantern Station refuels and repairs, slowly, while docked.
  if (nearStation(ship, world)) {
    ship.refuel(22 * dt);
    ship.repair(8 * dt);
    if (!state.docked) {
      state.docked = true;
      addLog(state, 'Docked at Lantern Station: refuelling and repairs.');
      state.sfx('dock');
    }
    hint = 'Docked — refuelling + repairing';
  } else {
    state.docked = false;
  }

  // Flying through an anomaly's signal resolves it into data.
  const anomaly = nearAnomaly(ship, world);
  if (anomaly) {
    anomaly.found = true;
    state.discoveries += 1;
    state.resources.data += 6;
    addLog(state, `${anomaly.name} resolved: an old beacon, +6 DATA.`);
    state.sfx('discovery');
    state.burst(anomaly.x, anomaly.y, '#c9b3ff', 30);
  }

  if (!hint && ship.fuel < 25) {
    hint = 'LOW FUEL — dock at Lantern Station or skim Zephyr';
  }
  if (!hint && input.navTarget) {
    hint = `Nav locked: ${input.navTarget.label} — fly the marker, mind your fuel`;
  }
  if (!hint) {
    hint = 'W thrust · A/D steer · S brake · E scan/mine · click map to set nav';
  }
  return hint;
}
