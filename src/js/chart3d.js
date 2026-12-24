import { AmbientLight, BoxGeometry, BufferGeometry, DirectionalLight, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshLambertMaterial, OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fits, formatNumber, labelShown } from './format.js';
import { calm, Stage, wake } from './stage3d.js';

const PITCH = 0.2;
const MARGIN = { side: 46, top: 26, bottom: 30 };
const GROW_SECONDS = 0.7;
const FADE_SECONDS = 0.25;
const REACH = 28;

const renderer = new WebGLRenderer({ alpha: true, antialias: true });
const camera = new OrthographicCamera();
camera.position.set(0, Math.sin(PITCH) * 10, Math.cos(PITCH) * 10);
camera.lookAt(0, 0, 0);
const barMaterial = new MeshLambertMaterial();
const activeMaterial = new MeshLambertMaterial();
const lineMaterial = new LineBasicMaterial();
const floorMaterial = new MeshBasicMaterial();
const sun = new DirectionalLight(0xffffff, 2.4);
sun.position.set(-2, 4, 5);
const scene = new Scene();
scene.add(new AmbientLight(0xffffff, 1.5), sun);
const point = new Vector3();

function ticksFor(values) {
  const max = Math.max(...values) || 1;
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].find((factor) => factor * power >= rough) * power;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, index) => index * step);
}

class BarChart3d extends Stage {
  restYaw = -0.22;
  autoSpeed = 0.3;
  fades = new Map();
  shown = new Map();
  textStep = 0;
  fading = false;

  build() {
    this.textCanvas = document.createElement('canvas');
    this.append(renderer.domElement, this.textCanvas);
    this.ticks = ticksFor(this.data.values);
    this.active = -1;
    this.grown = calm.matches ? 1 : 0;
    this.room = new Group();
  }

  connectedCallback() {
    super.connectedCallback();
    scene.add(this.room);
    this.resize();
    this.readColors();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    scene.remove(this.room);
    this.clearRoom();
  }

  clearRoom() {
    this.room.children.forEach((child) => child.geometry.dispose());
    this.room.clear();
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this;
    if (!width || !height || (width === this.width && height === this.height)) {
      return;
    }
    Object.assign(this, { width, height });
    const ratio = Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    Object.assign(this.textCanvas, { width: width * ratio, height: height * ratio });
    this.textCanvas.getContext('2d').scale(ratio, ratio);
    this.buildRoom();
    this.stale = true;
  }

  buildRoom() {
    const { values } = this.data;
    const top = this.ticks.at(-1);
    const wide = Math.max(1.1, Math.min(3.2, (this.width - 2 * MARGIN.side) / (this.height - MARGIN.top - MARGIN.bottom)));
    const step = wide / values.length;
    const side = step * 0.58;
    const deep = side * 1.9;
    this.size = { wide, deep };
    this.clearRoom();
    this.bars = values.map((value, index) => {
      const tall = Math.max(value / top, 0.008);
      const geometry = new RoundedBoxGeometry(side, tall, side, 3, Math.min(0.03, side / 4, tall / 2));
      const bar = new Mesh(geometry.translate(0, tall / 2, 0), barMaterial);
      bar.position.x = (index - (values.length - 1) / 2) * step;
      bar.tall = tall;
      return bar;
    });
    this.walls = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([x, z]) => {
      const ends = [-1, 1].map((end) => [(x || end) * wide / 2, (z || end) * deep / 2]);
      const points = this.ticks.flatMap((tick) => ends.map(([px, pz]) => new Vector3(px, tick / top, pz)));
      const wall = new LineSegments(new BufferGeometry().setFromPoints(points), lineMaterial);
      wall.facing = { x, z };
      return wall;
    });
    const floor = new Mesh(new BoxGeometry(wide, 0.012, deep), floorMaterial);
    floor.position.y = -0.007;
    this.room.add(floor, ...this.walls, ...this.bars);
  }

  readColors() {
    const styles = getComputedStyle(this);
    const read = (name) => styles.getPropertyValue(name).trim();
    this.ink = { text: read('--color-text'), muted: read('--color-muted'), surface: read('--color-surface'), border: read('--color-border-strong'), font: styles.fontFamily };
    barMaterial.color.set(read('--color-primary'));
    activeMaterial.color.set(read('--color-accent'));
    lineMaterial.color.set(read('--color-border'));
    floorMaterial.color.set(read('--color-border'));
    this.stale = true;
    wake();
  }

  isMoving() {
    return super.isMoving() || this.grown < 1 || this.fading;
  }

  advance(seconds) {
    super.advance(seconds);
    this.textStep = seconds;
    if (this.fading) {
      this.stale = true;
    }
    if (this.grown < 1) {
      this.grown = Math.min(1, this.grown + seconds / GROW_SECONDS);
      this.stale = true;
    }
  }

  aim() {
    const { width, height, size } = this;
    const [sin, cos] = [Math.abs(Math.sin(this.yaw)), Math.abs(Math.cos(this.yaw))];
    const across = size.wide * cos + size.deep * sin;
    const tall = Math.cos(PITCH) + (size.wide * sin + size.deep * cos) * Math.sin(PITCH);
    const scale = Math.min((width - 2 * MARGIN.side) / across, (height - MARGIN.top - MARGIN.bottom) / tall);
    const middle = Math.cos(PITCH) / 2 + (MARGIN.top - MARGIN.bottom) / 2 / scale;
    Object.assign(camera, { left: -width / 2 / scale, right: width / 2 / scale, top: middle + height / 2 / scale, bottom: middle - height / 2 / scale });
    camera.updateProjectionMatrix();
    this.room.rotation.y = this.yaw;
    this.room.updateMatrixWorld();
  }

  place(x, y, z) {
    point.set(x, y, z).applyMatrix4(this.room.matrixWorld).project(camera);
    return [(point.x + 1) / 2 * this.width, (1 - point.y) / 2 * this.height];
  }

  draw() {
    if (!this.stale || !this.width) {
      return;
    }
    this.stale = false;
    this.aim();
    this.eased = 1 - (1 - this.grown) ** 3;
    this.bars.forEach((bar, index) => {
      bar.scale.y = Math.max(this.eased, 0.001);
      bar.material = index === this.active ? activeMaterial : barMaterial;
    });
    this.walls.forEach((wall) => {
      wall.visible = wall.facing.z * Math.cos(this.yaw) - wall.facing.x * Math.sin(this.yaw) < 0;
    });
    renderer.render(scene, camera);
    this.drawText();
  }

  fade(key, shown) {
    const alpha = this.fades.get(key) ?? Number(shown);
    const next = calm.matches ? Number(shown) : Math.min(1, Math.max(0, alpha + (shown ? 1 : -1) * this.textStep / FADE_SECONDS));
    this.fades.set(key, next);
    this.shown.set(key, shown);
    this.fading ||= next !== Number(shown);
    return next;
  }

  drawText() {
    this.fading = false;
    const { labels, values, unit } = this.data;
    const { ink, size, width, height } = this;
    const context = this.textCanvas.getContext('2d');
    const font = (weight) => `${weight} 12px ${ink.font}`;
    context.clearRect(0, 0, width, height);
    context.textBaseline = 'middle';
    context.font = font(400);
    context.fillStyle = ink.muted;

    context.textAlign = 'right';
    const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => [x * size.wide / 2, z * size.deep / 2]);
    this.ticks.forEach((tick) => {
      const [x, y] = corners.map(([cx, cz]) => this.place(cx, tick / this.ticks.at(-1), cz)).sort((a, b) => a[0] - b[0])[0];
      context.fillText(formatNumber(tick), x - 8, y);
    });

    context.textAlign = 'center';
    const front = (Math.cos(this.yaw) < 0 ? -1 : 1) * size.deep / 2;
    const feet = this.bars.map((bar) => this.place(bar.position.x, 0, front));
    const dx = feet.length > 1 ? Math.abs(feet[1][0] - feet[0][0]) : width;
    const room = Math.max(...labels.map((label) => context.measureText(label).width)) + 8;
    const fit = (every) => every * dx / room;
    feet.forEach(([x, y], index) => {
      const key = `date${index}`;
      context.globalAlpha = this.fade(key, labelShown(labels.length - 1 - index, fit, this.shown.get(key)));
      if (context.globalAlpha > 0) {
        context.fillText(labels[index], x, y + 16);
      }
    });
    context.globalAlpha = 1;

    const heads = this.bars.map((bar) => this.place(bar.position.x, bar.tall * this.eased, 0));
    const peak = values.indexOf(Math.max(...values));
    context.font = font(600);
    if (this.active < 0) {
      context.fillStyle = ink.text;
      const widest = Math.max(...values.map((value) => context.measureText(formatNumber(value)).width)) + 8;
      values.forEach((value, index) => {
        const key = `value${index}`;
        const was = this.shown.get(key);
        const room = (every) => every * dx / widest;
        context.globalAlpha = this.fade(key, index === peak || (labelShown(values.length - 1 - index, room, was) && fits(Math.abs(heads[index][0] - heads[peak][0]) / widest, was)));
        if (value > 0 && context.globalAlpha > 0) {
          context.fillText(formatNumber(value), heads[index][0], heads[index][1] - 12);
        }
      });
      context.globalAlpha = 1;
      return;
    }
    const text = `${labels[this.active]}: ${formatNumber(values[this.active])} ${unit}`;
    const half = context.measureText(text).width / 2 + 10;
    const x = Math.max(half + 1, Math.min(width - half - 1, heads[this.active][0]));
    const y = Math.max(14, heads[this.active][1] - 20);
    context.fillStyle = ink.surface;
    context.strokeStyle = ink.border;
    context.beginPath();
    context.roundRect(x - half, y - 13, half * 2, 26, 8);
    context.fill();
    context.stroke();
    context.fillStyle = ink.text;
    context.fillText(text, x, y + 1);
  }

  nearest(event) {
    const box = this.getBoundingClientRect();
    const [px, py] = [event.clientX - box.left, event.clientY - box.top];
    this.aim();
    const distances = this.bars.map((bar) => {
      const [x, low] = this.place(bar.position.x, 0, 0);
      const high = this.place(bar.position.x, bar.tall, 0)[1];
      return Math.hypot(px - x, py - Math.max(high, Math.min(low, py)));
    });
    const best = Math.min(...distances);
    return best <= REACH ? distances.indexOf(best) : -1;
  }

  select(index) {
    if (index !== this.active) {
      this.active = index;
      this.stale = true;
      wake();
    }
  }

  point(event) {
    this.select(event ? this.nearest(event) : -1);
    return this.active >= 0;
  }

  press(event) {
    this.select(this.nearest(event));
  }
}

renderer.domElement.addEventListener('webglcontextrestored', () => document.querySelector('bar-chart-3d')?.readColors());

customElements.define('bar-chart-3d', BarChart3d);

export function drawBars(canvas, data) {
  const chart = document.createElement('bar-chart-3d');
  chart.data = data;
  chart.setAttribute('role', 'img');
  chart.setAttribute('aria-label', canvas.getAttribute('aria-label'));
  chart.tabIndex = 0;
  canvas.replaceWith(chart);
}
