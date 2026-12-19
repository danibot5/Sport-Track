import { BufferAttribute, BufferGeometry, Mesh, PerspectiveCamera, Raycaster, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from 'three';
import { MUSCLES } from './muscles.js';
import { restyle, Stage } from './stage3d.js';
import smallUrl from '../models/body-small.bin?url';
import modelUrl from '../models/body.bin?url';

const SMALL_WIDTH = 100;
const PULSE_SECONDS = 1.8;

const CHANNELS = ['x', 'y', 'z', 'w'];

const FINGER = [0, 8, 16].flatMap((reach) => Array.from({ length: reach ? 8 : 1 }, (_, step) => [Math.cos(step * Math.PI / 4) * reach, Math.sin(step * Math.PI / 4) * reach]));

const VERTEX = `
  attribute vec4 muscleA, muscleB, muscleC, muscleD;
  varying vec4 vA, vB, vC, vD;
  varying vec3 vNormal, vEye;
  void main() {
    vA = muscleA; vB = muscleB; vC = muscleC; vD = muscleD;
    vec4 eye = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalMatrix * normal;
    vEye = -eye.xyz;
    gl_Position = projectionMatrix * eye;
  }`;

const FRAGMENT = `
  uniform vec3 body;
  uniform vec3 colors[${MUSCLES.length}];
  varying vec4 vA, vB, vC, vD;
  varying vec3 vNormal, vEye;
  void main() {
    vec3 color = body;
    float edge = 0.0;
    float cover, blur;
    ${MUSCLES.map((_, index) => {
      const weight = `v${'ABCD'[index >> 2]}.${CHANNELS[index % 4]}`;
      return `blur = max(fwidth(${weight}), 0.02);
    cover = smoothstep(0.5 - blur, 0.5 + blur, ${weight});
    color = mix(color, colors[${index}], cover);
    edge = max(edge, 1.0 - smoothstep(0.0, 0.07 + blur, abs(${weight} - 0.5)));`;
    }).join('\n    ')}
    vec3 normal = normalize(vNormal);
    float key = max(dot(normal, normalize(vec3(-0.45, 0.6, 0.75))), 0.0);
    float fill = max(dot(normal, normalize(vec3(0.8, 0.1, 0.45))), 0.0);
    float rim = pow(1.0 - max(dot(normal, normalize(vEye)), 0.0), 3.0);
    float light = 0.5 + 0.56 * key + 0.16 * fill;
    color *= light * (1.0 - 0.16 * edge);
    color += rim * 0.14;
    gl_FragColor = vec4(color, 1.0);
  }`;

async function loadGeometry(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Model ${response.status}`);
  }
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [vertices, indices] = new Uint32Array(buffer, 0, 2);
  const geometry = new BufferGeometry();
  let offset = 8;
  const position = new Int16Array(buffer, offset, vertices * 4);
  offset += position.byteLength;
  const normal = new Int8Array(buffer, offset, vertices * 4);
  offset += normal.byteLength;
  const weights = new Uint8Array(buffer, offset, vertices * 16);
  offset += weights.byteLength;
  geometry.setAttribute('position', new BufferAttribute(position, 4, true));
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
  ['A', 'B', 'C', 'D'].forEach((letter, group) => {
    const part = new Uint8Array(vertices * 4);
    for (let index = 0; index < vertices; index += 1) {
      part.set(weights.subarray(index * 16 + group * 4, index * 16 + group * 4 + 4), index * 4);
    }
    geometry.setAttribute(`muscle${letter}`, new BufferAttribute(part, 4, true));
  });
  geometry.setIndex(new BufferAttribute(new Uint16Array(buffer, offset, indices), 1));
  return geometry;
}

const parsed = new Map();

function parseColor(text) {
  if (!parsed.has(text)) {
    const values = text.startsWith('#')
      ? [1, 3, 5].map((start) => parseInt(text.slice(start, start + 2), 16))
      : text.match(/-?[\d.]+(?:e-?\d+)?/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
    parsed.set(text, new Vector3(...values).multiplyScalar(text.startsWith('color') ? 1 : 1 / 255));
  }
  return parsed.get(text);
}

const [full, small] = await Promise.all([modelUrl, smallUrl].map(loadGeometry));
const renderer = new WebGLRenderer({ alpha: true, antialias: true });
renderer.autoClear = false;
renderer.setClearColor(0x000000, 0);
const material = new ShaderMaterial({
  vertexShader: VERTEX,
  fragmentShader: FRAGMENT,
  uniforms: { body: { value: new Vector3() }, colors: { value: MUSCLES.map(() => new Vector3()) } }
});
const figure = new Mesh(full, material);
const scene = new Scene();
scene.add(figure);
const camera = new PerspectiveCamera(18, 0.5, 1, 20);
camera.position.z = 6.6;
camera.updateMatrixWorld();
const raycaster = new Raycaster();
const pointer = new Vector2();

const sheet = { size: 512 * Math.min(devicePixelRatio, 2), x: 0, y: 0, row: 0, copies: [] };
renderer.setSize(sheet.size, sheet.size, false);

function copySheet() {
  sheet.copies.splice(0).forEach(({ canvas, x, y }) => {
    const { width, height } = canvas;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, width, height);
    context.drawImage(renderer.domElement, x, sheet.size - y - height, width, height, 0, 0, width, height);
  });
  Object.assign(sheet, { x: 0, y: 0, row: 0 });
}

function placeOnSheet(canvas) {
  const { width, height } = canvas;
  if (Math.max(width, height) > sheet.size) {
    copySheet();
    sheet.size = Math.max(width, height);
    renderer.setSize(sheet.size, sheet.size, false);
  }
  if (sheet.x + width > sheet.size) {
    Object.assign(sheet, { x: 0, y: sheet.y + sheet.row, row: 0 });
  }
  if (sheet.y + height > sheet.size) {
    copySheet();
  }
  if (!sheet.copies.length) {
    renderer.clear();
    queueMicrotask(copySheet);
  }
  const spot = { canvas, x: sheet.x, y: sheet.y };
  sheet.copies.push(spot);
  sheet.x += width;
  sheet.row = Math.max(sheet.row, height);
  return spot;
}

class MuscleMap extends Stage {
  restYaw = -0.35;
  autoSpeed = 0.75;

  build() {
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    this.nodes = MUSCLES.map((name) => this.querySelector(`[data-muscle="${name}"]`));
    this.bodyNode = this.querySelector('.muscle-body');
    this.interactive = this.classList.contains('is-interactive');
    this.append(this.canvas);
    this.classList.add('is-3d');
  }

  connectedCallback() {
    this.poseKey = this.classList.contains('is-interactive') ? this.parentElement.id : '';
    super.connectedCallback();
    if (this.interactive) {
      this.visible = true;
      this.resize();
      this.readColors();
      this.draw();
    }
  }

  advance(seconds) {
    super.advance(seconds);
    this.stale ||= this.pulsing;
    if (this.drift) {
      this.hover(null);
    }
  }

  resize() {
    const ratio = Math.min(devicePixelRatio, 2);
    this.geometry = this.clientWidth < SMALL_WIDTH ? small : full;
    const width = Math.round(this.clientWidth * ratio);
    const height = Math.round(this.clientHeight * ratio);
    if (width === this.canvas.width && height === this.canvas.height) {
      return;
    }
    Object.assign(this.canvas, { width, height });
    this.stale = true;
  }

  readColors() {
    const styles = [this.bodyNode, ...this.nodes].map((node) => getComputedStyle(node));
    const colors = styles.map((style) => style.fill);
    const light = styles[0].getPropertyValue('--muscle-on-light').trim();
    const lit = styles.map((style, index) => (style.animationName === 'none' ? colors[index] : light));
    const key = [...colors, ...lit].join();
    if (key !== this.colorKey) {
      this.colorKey = key;
      this.colors = colors.map(parseColor);
      this.lit = lit.map(parseColor);
      this.pulsing = this.lit.some((color, index) => color !== this.colors[index]);
      this.stale = true;
    }
  }

  draw() {
    const { width, height } = this.canvas;
    if (!this.stale || !this.colors || !width || !height) {
      return;
    }
    this.stale = false;
    const { x, y } = placeOnSheet(this.canvas);
    const glow = (1 - Math.cos(performance.now() / 1000 / PULSE_SECONDS * 2 * Math.PI)) / 2;
    material.uniforms.body.value.copy(this.colors[0]);
    material.uniforms.colors.value.forEach((color, index) => color.lerpVectors(this.colors[index + 1], this.lit[index + 1], this.pulsing ? glow : 0));
    this.aim(0);
    renderer.setViewport(x, y, width / 2, height);
    renderer.render(scene, camera);
    this.aim(1);
    renderer.setViewport(x + width / 2, y, width / 2, height);
    renderer.render(scene, camera);
  }

  aim(side) {
    figure.geometry = this.geometry;
    camera.aspect = this.canvas.width / 2 / this.canvas.height;
    camera.updateProjectionMatrix();
    figure.rotation.y = this.yaw + side * Math.PI;
    figure.updateMatrixWorld();
  }

  pick(event) {
    const box = this.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2;
    const side = x < 1 ? 0 : 1;
    this.aim(side);
    pointer.set((x - side) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2);
    raycaster.setFromCamera(pointer, camera);
    const found = raycaster.intersectObject(figure, false)[0];
    if (!found) {
      return null;
    }
    const { a, b, c } = found.face;
    const { x: wa, y: wb, z: wc } = found.barycoord;
    const weights = MUSCLES.map((_, index) => {
      const attribute = this.geometry.getAttribute(`muscle${'ABCD'[index >> 2]}`);
      const channel = index % 4;
      return attribute.getComponent(a, channel) * wa + attribute.getComponent(b, channel) * wb + attribute.getComponent(c, channel) * wc;
    });
    const best = Math.max(...weights);
    return best >= 0.5 ? this.nodes[weights.indexOf(best)] : null;
  }

  pickNear({ clientX, clientY, pointerType }) {
    for (const [x, y] of pointerType === 'touch' ? FINGER : [[0, 0]]) {
      const node = this.pick({ clientX: clientX + x, clientY: clientY + y });
      if (node) {
        return node;
      }
    }
    return null;
  }

  point(event) {
    this.hover(event && this.pick(event));
  }

  press(event) {
    if (this.interactive) {
      this.pickNear(event)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  }

  hover(node) {
    if (node === (this.hovered ?? null)) {
      return;
    }
    this.hovered?.classList.remove('is-hover');
    node?.classList.add('is-hover');
    this.hovered = node;
    this.title = node?.querySelector('title')?.textContent ?? '';
    this.classList.toggle('is-over-muscle', Boolean(node));
    (node ?? this).dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
  }
}

['pointerover', 'focusin', 'focusout', 'change', 'click', 'reset'].forEach((type) => document.addEventListener(type, restyle));

renderer.domElement.addEventListener('webglcontextlost', () => {
  document.querySelectorAll('muscle-map').forEach((map) => {
    map.classList.remove('is-3d');
    map.retire();
  });
});

customElements.define('muscle-map', MuscleMap);
