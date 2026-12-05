// The survey skiff: Newtonian drift, visible thrust, fuel burn and hull damage.
// Steering is rotate-and-thrust on purpose: momentum is the game, not a tax.
export const SHIP = {
  maxSpeed: 430,
  thrustAccel: 300,
  turnRate: 3.4,
  fuelBurnPerSecond: 2.4,
  startFuel: 100,
  startHull: 100,
};

export class Ship {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.fuel = SHIP.startFuel;
    this.hull = SHIP.startHull;
    this.thrusting = false;
    this.braking = false;
    this.radius = 13;
    this.flameFlicker = 0;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  update(dt, input) {
    this.thrusting = false;
    this.braking = false;
    if (input.left) this.angle -= SHIP.turnRate * dt;
    if (input.right) this.angle += SHIP.turnRate * dt;
    if (input.thrust && this.fuel > 0) {
      this.thrusting = true;
      this.fuel = Math.max(0, this.fuel - SHIP.fuelBurnPerSecond * dt);
      this.vx += Math.cos(this.angle) * SHIP.thrustAccel * dt;
      this.vy += Math.sin(this.angle) * SHIP.thrustAccel * dt;
      this.flameFlicker = Math.random() * 0.6 + 0.7;
    }
    if (input.brake) {
      this.braking = true;
      const damp = Math.max(0, 1 - 2.4 * dt);
      this.vx *= damp;
      this.vy *= damp;
    }
    // Gentle drag keeps drift readable instead of endless.
    const drag = Math.max(0, 1 - 0.08 * dt);
    this.vx *= drag;
    this.vy *= drag;
    const speed = this.speed;
    if (speed > SHIP.maxSpeed) {
      this.vx = (this.vx / speed) * SHIP.maxSpeed;
      this.vy = (this.vy / speed) * SHIP.maxSpeed;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  // Soft collision: bounce off a round body, scrape hull if the hit was fast.
  collideWith(cx, cy, radius) {
    const dx = this.x - cx;
    const dy = this.y - cy;
    const dist = Math.hypot(dx, dy);
    const minDist = radius + this.radius;
    if (dist >= minDist || dist === 0) return 0;
    const nx = dx / dist;
    const ny = dy / dist;
    this.x = cx + nx * minDist;
    this.y = cy + ny * minDist;
    const into = this.vx * nx + this.vy * ny;
    if (into < 0) {
      const impact = -into;
      this.vx -= 1.6 * into * nx;
      this.vy -= 1.6 * into * ny;
      if (impact > 90) {
        const damage = Math.min(24, (impact - 90) / 12);
        this.hull = Math.max(0, this.hull - damage);
        return damage;
      }
    }
    return 0;
  }

  refuel(amount) {
    this.fuel = Math.min(SHIP.startFuel, this.fuel + amount);
  }

  repair(amount) {
    this.hull = Math.min(SHIP.startHull, this.hull + amount);
  }
}
