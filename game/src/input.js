// Keyboard and mouse state. Clicking the map sets a nav marker; the ship never
// steers itself there, the marker is a plan, not an autopilot.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, worldX: 0, worldY: 0 };
    this.navTarget = null; // {x, y, label} in world coordinates, or null
    this.toWorld = (sx, sy) => ({ x: sx, y: sy });
    this.justPressed = new Set();

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.justPressed.add(event.key.toLowerCase());
      this.keys.add(event.key.toLowerCase());
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
      const world = this.toWorld(this.mouse.x, this.mouse.y);
      this.mouse.worldX = world.x;
      this.mouse.worldY = world.y;
      this.mouse.clicked = true;
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  get left() {
    return this.keys.has('a') || this.keys.has('arrowleft');
  }
  get right() {
    return this.keys.has('d') || this.keys.has('arrowright');
  }
  get thrust() {
    return this.keys.has('w') || this.keys.has('arrowup');
  }
  get brake() {
    return this.keys.has('s') || this.keys.has('arrowdown');
  }
  get interact() {
    return this.keys.has('e');
  }
  get pausePressed() {
    return this.consume('p');
  }
  get mutePressed() {
    return this.consume('m');
  }
  get confirmPressed() {
    return this.consume('enter') || this.consume(' ');
  }
  get restartPressed() {
    return this.consume('r');
  }

  consume(key) {
    if (this.justPressed.has(key)) {
      this.justPressed.delete(key);
      return true;
    }
    return false;
  }

  endFrame() {
    this.justPressed.clear();
    this.mouse.clicked = false;
  }
}
