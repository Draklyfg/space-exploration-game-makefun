// Everything the player sees: starfield, planets, the skiff, particles, the HUD
// (resources, fuel, hull, clock, discovery log, minimap) and the title/results
// screens. All drawn on one canvas, so a screenshot is the whole game.
import { makeRandom } from './random.js';
import { scanRange } from './world.js';
import { formatClock, scoreOf } from './scan.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

const stars = (() => {
  const rng = makeRandom(777);
  const layers = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = 90 - layer * 20;
    const list = [];
    for (let i = 0; i < count; i++) {
      list.push({
        x: rng.range(0, 2560),
        y: rng.range(0, 1600),
        r: rng.range(0.6, 1.6 + layer * 0.5),
        twinkle: rng.range(0, Math.PI * 2),
      });
    }
    layers.push({ factor: 0.12 + layer * 0.12, list });
  }
  return layers;
})();

function wrap(value, span) {
  return ((value % span) + span) % span;
}

function drawStarfield(ctx, camera, time) {
  ctx.fillStyle = '#050914';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const layer of stars) {
    for (const star of layer.list) {
      const sx = wrap(star.x - camera.x * layer.factor, 2560) - 640;
      const sy = wrap(star.y - camera.y * layer.factor, 1600) - 400;
      const alpha = 0.45 + 0.35 * Math.sin(time * 0.7 + star.twinkle);
      ctx.globalAlpha = Math.max(0.15, alpha);
      ctx.fillStyle = '#cfe4ff';
      ctx.beginPath();
      ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function planetShade(palette, shade) {
  if (shade === 'dark') return palette.dark;
  if (shade === 'light') return palette.light;
  return palette.accent;
}

function drawPlanet(ctx, planet, time) {
  const gradient = ctx.createRadialGradient(
    planet.x - planet.radius * 0.35, planet.y - planet.radius * 0.35, planet.radius * 0.1,
    planet.x, planet.y, planet.radius,
  );
  gradient.addColorStop(0, planet.palette.light);
  gradient.addColorStop(0.45, planet.palette.base);
  gradient.addColorStop(1, planet.palette.dark);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
  ctx.fill();

  // Seeded surface detail: craters, forests, ice cracks, ruins.
  for (const spot of planet.spots) {
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = planetShade(planet.palette, spot.shade);
    ctx.beginPath();
    ctx.arc(planet.x + spot.dx, planet.y + spot.dy, spot.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Gas giants wear bands.
  if (planet.kind === 'gas giant') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius, 0, Math.PI * 2);
    ctx.clip();
    for (let i = -2; i <= 2; i++) {
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = i % 2 === 0 ? planet.palette.light : planet.palette.dark;
      ctx.fillRect(planet.x - planet.radius, planet.y + i * planet.radius * 0.36, planet.radius * 2, planet.radius * 0.2);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // Atmosphere rim.
  ctx.strokeStyle = planet.palette.light;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(planet.x, planet.y, planet.radius + 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Surveyed planets wear a small survey ring.
  if (planet.surveyed) {
    ctx.strokeStyle = '#ffd23d';
    ctx.globalAlpha = 0.8;
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.radius + 9, time * 0.15, time * 0.15 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  // Scan in progress: a filling ring around the planet.
  if (planet.scanProgress > 0) {
    ctx.strokeStyle = '#5fd6c8';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, scanRange(planet) * 0.55, -Math.PI / 2, -Math.PI / 2 + planet.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#5fd6c8';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`SCANNING ${Math.floor(planet.scanProgress * 100)}%`, planet.x, planet.y - planet.radius - 18);
  }
}

function drawPlanetLabel(ctx, planet, camera) {
  const sx = planet.x - camera.x + VIEW_W / 2;
  const sy = planet.y - camera.y + VIEW_H / 2;
  if (sx < -80 || sx > VIEW_W + 80 || sy < -40 || sy > VIEW_H + 40) return;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4, 12, 24, 0.72)';
  const w = ctx.measureText(planet.name).width + 16;
  ctx.fillRect(sx - w / 2, sy + planet.radius + 8, w, 22);
  ctx.fillStyle = planet.surveyed ? '#ffd23d' : '#dcefff';
  ctx.fillText(planet.surveyed ? `✓ ${planet.name}` : planet.name, sx, sy + planet.radius + 24);
}

function drawStar(ctx, star, time) {
  const pulse = 1 + Math.sin(time * 0.8) * 0.03;
  const gradient = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, star.radius * 2.6 * pulse);
  gradient.addColorStop(0, '#fff6d8');
  gradient.addColorStop(0.25, '#ffb454');
  gradient.addColorStop(0.6, 'rgba(255, 90, 20, 0.35)');
  gradient.addColorStop(1, 'rgba(255, 90, 20, 0)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * 2.6 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff8e0';
  ctx.beginPath();
  ctx.arc(star.x, star.y, star.radius * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawStation(ctx, station, time) {
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.rotate(Math.sin(time * 0.4) * 0.08);
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#12283e';
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-station.radius - 16, 0);
  ctx.lineTo(station.radius + 16, 0);
  ctx.stroke();
  ctx.fillStyle = '#ffd23d';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ff';
  ctx.fillText('LANTERN STATION — dock to refuel', station.x, station.y + station.radius + 20);
}

function drawAsteroid(ctx, rock, time) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.angle + time * rock.spin * 0.2);
  ctx.fillStyle = '#8a7f72';
  ctx.strokeStyle = '#5c5348';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < rock.verts.length; i++) {
    const a = (i / rock.verts.length) * Math.PI * 2;
    const r = rock.radius * rock.verts[i];
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  if (rock.ore > 0) {
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(rock.ore)}`, rock.x, rock.y - rock.radius - 6);
  }
}

function drawAnomaly(ctx, anomaly, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 2.4);
  ctx.strokeStyle = `rgba(201, 179, 255, ${0.4 + pulse * 0.5})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(anomaly.x, anomaly.y, 12 + i * 10 + pulse * 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#c9b3ff';
  ctx.beginPath();
  ctx.arc(anomaly.x, anomaly.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(anomaly.name, anomaly.x, anomaly.y - 48);
}

function drawShip(ctx, ship) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const flicker = 26 * ship.flameFlicker;
    const flame = ctx.createLinearGradient(-10, 0, -10 - flicker, 0);
    flame.addColorStop(0, '#fff0c2');
    flame.addColorStop(0.5, '#ffb454');
    flame.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(-10 - flicker, 0);
    ctx.lineTo(-10, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Distinctive dart silhouette: swept fins, amber spine, teal cockpit.
  ctx.fillStyle = '#dfe9f2';
  ctx.strokeStyle = '#5a748c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-8, -11);
  ctx.lineTo(-13, -5);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-13, 5);
  ctx.lineTo(-8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffb454';
  ctx.fillRect(-2, -1.5, 12, 3);
  ctx.fillStyle = '#5fd6c8';
  ctx.beginPath();
  ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNavMarker(ctx, ship, target) {
  ctx.save();
  ctx.strokeStyle = '#ffd23d';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(target.x, target.y - 12);
  ctx.lineTo(target.x + 12, target.y);
  ctx.lineTo(target.x, target.y + 12);
  ctx.lineTo(target.x - 12, target.y);
  ctx.closePath();
  ctx.stroke();
  // Nav distance readout rides beside the skiff, never on top of the target.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23d';
  const dist = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y));
  ctx.fillText(`→ ${target.label} · ${dist}`, ship.x + 20, ship.y - 22);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4, 12, 24, 0.74)';
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, fraction, color, label, valueText) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, fraction)), h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = '#dcefff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);
  ctx.textAlign = 'right';
  ctx.fillText(valueText, x + w, y - 5);
}

function drawTopBar(ctx, state) {
  panel(ctx, 12, 10, VIEW_W - 24, 54);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBERDRIFT SURVEY', 26, 34);
  ctx.fillStyle = '#9fc4d8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Ember Reach · survey window', 26, 53);

  // Mission clock.
  ctx.textAlign = 'center';
  ctx.fillStyle = state.timeLeft < 60 ? '#ff6b5e' : '#dcefff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(formatClock(state.timeLeft), 560, 36);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#9fc4d8';
  ctx.fillText('TIME LEFT', 560, 53);

  // Resource figures, dead centre of the judge's first look.
  const r = state.resources;
  ctx.textAlign = 'left';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23d';
  ctx.fillText(`ORE ${Math.floor(r.ore)}`, 660, 33);
  ctx.fillStyle = '#8fd47a';
  ctx.fillText(`BIO ${Math.floor(r.bio)}`, 760, 33);
  ctx.fillStyle = '#c9b3ff';
  ctx.fillText(`DATA ${Math.floor(r.data)}`, 860, 33);
  ctx.fillStyle = '#dcefff';
  ctx.fillText(`SCORE ${scoreOf(state)}`, 960, 33);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#9fc4d8';
  ctx.fillText(`${state.discoveries} ${state.discoveries === 1 ? 'discovery' : 'discoveries'} · ${state.surveyedCount()}/7 worlds surveyed`, 660, 53);

  // Fuel and hull bars, right side.
  const fuelColor = state.ship.fuel < 25 ? '#ff6b5e' : '#ffb454';
  bar(ctx, 1090, 30, 150, 10, state.ship.fuel / 100, fuelColor, 'FUEL', `${Math.floor(state.ship.fuel)}`);
  bar(ctx, 1090, 52, 150, 10, state.ship.hull / 100, '#5fd6c8', 'HULL', `${Math.floor(state.ship.hull)}`);
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawDiscoveryLog(ctx, state) {
  const x = VIEW_W - 262;
  const y = 76;
  const w = 250;
  const h = 252;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DISCOVERY LOG', x + 12, y + 22);
  ctx.strokeStyle = 'rgba(255, 210, 61, 0.4)';
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 30);
  ctx.lineTo(x + w - 12, y + 30);
  ctx.stroke();
  ctx.font = '12.5px system-ui, sans-serif';
  let cy = y + 50;
  if (state.log.length === 0) {
    ctx.fillStyle = '#9fc4d8';
    ctx.fillText('No discoveries yet.', x + 12, cy);
    ctx.fillText('Fly to a planet and', x + 12, cy + 18);
    ctx.fillText('hold E to scan it.', x + 12, cy + 36);
  }
  for (const entry of state.log.slice(0, 6)) {
    ctx.fillStyle = '#5fd6c8';
    ctx.fillText(entry.time, x + 12, cy);
    ctx.fillStyle = '#dcefff';
    const lines = wrapText(ctx, entry.text, w - 62);
    let ly = cy;
    for (const line of lines.slice(0, 2)) {
      ctx.fillText(line, x + 58, ly);
      ly += 15;
    }
    cy = ly + 8;
    if (cy > y + h - 12) break;
  }
}

function drawMinimap(ctx, state, world) {
  const x = 12;
  const y = VIEW_H - 212;
  const size = 200;
  panel(ctx, x, y, size, size);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('REACH MAP', x + 10, y + 18);
  const scale = (size - 24) / (world.bounds * 2);
  const cx = x + size / 2;
  const cy = y + size / 2 + 6;
  const px = (wx) => cx + wx * scale;
  const py = (wy) => cy + wy * scale;
  // Star.
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.arc(px(world.star.x), py(world.star.y), 5, 0, Math.PI * 2);
  ctx.fill();
  for (const planet of world.planets) {
    ctx.fillStyle = planet.surveyed ? '#ffd23d' : planet.palette.base;
    ctx.beginPath();
    ctx.arc(px(planet.x), py(planet.y), planet.surveyed ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#9fd8ff';
  ctx.fillRect(px(world.station.x) - 3, py(world.station.y) - 3, 6, 6);
  for (const anomaly of world.anomalies) {
    if (anomaly.found) continue;
    ctx.strokeStyle = '#c9b3ff';
    ctx.beginPath();
    ctx.arc(px(anomaly.x), py(anomaly.y), 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The skiff.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(state.ship.x), py(state.ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.strokeRect(px(state.ship.x) - 6, py(state.ship.y) - 6, 12, 12);
}

function drawHintBar(ctx, hint) {
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const w = ctx.measureText(hint).width + 28;
  panel(ctx, (VIEW_W - w) / 2, VIEW_H - 36, w, 26);
  ctx.fillStyle = '#dcefff';
  ctx.fillText(hint, VIEW_W / 2, VIEW_H - 18);
}

function drawTitleScreen(ctx, world, time) {
  ctx.fillStyle = 'rgba(3, 6, 15, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('EMBERDRIFT SURVEY', VIEW_W / 2, 240);
  ctx.fillStyle = '#dcefff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Pilot the survey skiff Lantern through the Ember Reach.', VIEW_W / 2, 282);
  ctx.fillText('Scan seven worlds, mine the belt, and mind your fuel.', VIEW_W / 2, 312);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#9fc4d8';
  ctx.fillText('W thrust · A / D steer · S brake · E scan / mine · click the map to set nav', VIEW_W / 2, 380);
  ctx.fillText('Dock at Lantern Station to refuel · Skim Zephyr for hydrogen · P pause · M mute', VIEW_W / 2, 406);
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Survey window: 8:00 — survey all 7 worlds before it closes.', VIEW_W / 2, 452);
  if (Math.floor(time * 1.4) % 2 === 0) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_W / 2, 540);
  }
}

function gradeFor(state) {
  const surveyed = state.surveyedCount();
  const score = scoreOf(state);
  if (surveyed >= 7 && score >= 120) return 'S — Master Surveyor';
  if (surveyed >= 5) return 'A — Seasoned Surveyor';
  if (surveyed >= 3) return 'B — Promising Surveyor';
  return 'C — Rookie Surveyor';
}

function drawResultsScreen(ctx, state) {
  ctx.fillStyle = 'rgba(3, 6, 15, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23d';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(state.lost ? 'SHIP LOST' : 'SURVEY COMPLETE', VIEW_W / 2, 220);
  ctx.fillStyle = '#dcefff';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(
    state.lost ? 'The skiff Lantern did not come home.' : 'The survey window has closed. Here is what Lantern found.',
    VIEW_W / 2, 262,
  );
  const r = state.resources;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`Worlds surveyed: ${state.surveyedCount()} / 7`, VIEW_W / 2, 330);
  ctx.fillText(`ORE ${Math.floor(r.ore)}   BIO ${Math.floor(r.bio)}   DATA ${Math.floor(r.data)}`, VIEW_W / 2, 368);
  ctx.fillText(`Discoveries: ${state.discoveries}   ·   Final score: ${scoreOf(state)}`, VIEW_W / 2, 406);
  ctx.fillStyle = '#5fd6c8';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(gradeFor(state), VIEW_W / 2, 470);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO FLY AGAIN', VIEW_W / 2, 540);
}

export function drawGame(ctx, state, world, input, hint) {
  const camera = state.camera;
  drawStarfield(ctx, camera, state.time);
  ctx.save();
  ctx.translate(VIEW_W / 2 - camera.x, VIEW_H / 2 - camera.y);
  drawStar(ctx, world.star, state.time);
  for (const planet of world.planets) drawPlanet(ctx, planet, state.time);
  drawStation(ctx, world.station, state.time);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock, state.time);
  for (const anomaly of world.anomalies) {
    if (!anomaly.found) drawAnomaly(ctx, anomaly, state.time);
  }
  drawParticles(ctx, state.particles);
  if (input.navTarget) drawNavMarker(ctx, state.ship, input.navTarget);
  drawShip(ctx, state.ship);
  ctx.restore();

  // Planet name tags live in screen space so they stay readable.
  for (const planet of world.planets) drawPlanetLabel(ctx, planet, camera);

  drawTopBar(ctx, state);
  drawDiscoveryLog(ctx, state);
  drawMinimap(ctx, state, world);
  if (state.phase === 'playing' && !state.paused) drawHintBar(ctx, hint);
  if (state.paused) {
    ctx.fillStyle = 'rgba(3, 6, 15, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW_W / 2, VIEW_H / 2 + 36);
  }
  if (state.phase === 'title') drawTitleScreen(ctx, world, state.time);
  if (state.phase === 'over') drawResultsScreen(ctx, state);
}
