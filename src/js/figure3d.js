import { BufferAttribute, BufferGeometry, MathUtils, Mesh, PerspectiveCamera, Raycaster, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer } from 'three';
import { MUSCLES } from './muscles.js';
import modelUrl from '../models/body.bin?url';

const REST_YAW = -0.35;
const DRAG_SPEED = 0.012;
const CLICK_DISTANCE = 5;
const CHANNELS = ['x', 'y', 'z', 'w'];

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

async function loadGeometry() {
  const response = await fetch(modelUrl);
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

const geometry = await loadGeometry();
const renderer = new WebGLRenderer({ alpha: true, antialias: true });
renderer.autoClear = false;
const material = new ShaderMaterial({
  vertexShader: VERTEX,
  fragmentShader: FRAGMENT,
  uniforms: { body: { value: new Vector3() }, colors: { value: MUSCLES.map(() => new Vector3()) } }
});
const figure = new Mesh(geometry, material);
const scene = new Scene();
scene.add(figure);
const camera = new PerspectiveCamera(18, 0.5, 1, 20);
camera.position.z = 6.4;
camera.updateMatrixWorld();
const raycaster = new Raycaster();
const pointer = new Vector2();
const channels = MUSCLES.map((_, index) => [geometry.getAttribute(`muscle${'ABCD'[index >> 2]}`), index % 4]);

const maps = new Set();
const savedYaw = new Map();
let frame = 0;
let restyled = false;
let surface = 0;

const visibility = new IntersectionObserver((entries) => {
  entries.forEach(({ target, isIntersecting }) => {
    target.visible = isIntersecting;
  });
  restyle();
}, { rootMargin: '200px' });
const sizes = new ResizeObserver((entries) => {
  entries.forEach(({ target }) => target.resize());
  wake();
});

function wake() {
  frame ||= requestAnimationFrame(tick);
}

function restyle() {
  restyled = true;
  wake();
}

function tick() {
  frame = 0;
  const shown = [...maps].filter((map) => map.visible);
  if (restyled) {
    restyled = false;
    shown.forEach((map) => map.readColors());
  }
  shown.forEach((map) => map.draw());
  if (shown.some((map) => map.speed && !map.drag)) {
    wake();
  }
}

class MuscleMap extends HTMLElement {
  connectedCallback() {
    if (!this.canvas) {
      [this.canvas, this.glow] = ['', 'muscle-glow'].map((name) => {
        const canvas = document.createElement('canvas');
        canvas.className = name;
        canvas.setAttribute('aria-hidden', 'true');
        return canvas;
      });
      this.nodes = MUSCLES.map((name) => this.querySelector(`[data-muscle="${name}"]`));
      this.bodyNode = this.querySelector('.muscle-body');
      this.interactive = this.classList.contains('is-interactive');
      this.addEventListener('pointerdown', this.startDrag);
      this.addEventListener('pointermove', this.move);
      this.addEventListener('pointerup', this.endDrag);
      this.addEventListener('pointercancel', this.endDrag);
      this.addEventListener('pointerleave', () => this.hover(null));
      this.addEventListener('keydown', this.turnByKey);
    }
    this.append(this.canvas, this.glow);
    this.classList.add('is-3d');
    this.yawKey = this.interactive ? this.parentElement.id : '';
    this.yaw = savedYaw.get(this.yawKey) ?? REST_YAW;
    this.speed = 0;
    this.visible = this.interactive;
    maps.add(this);
    visibility.observe(this);
    sizes.observe(this);
    if (this.interactive) {
      this.resize();
      this.readColors();
      this.draw();
    }
  }

  disconnectedCallback() {
    maps.delete(this);
    visibility.unobserve(this);
    sizes.unobserve(this);
  }

  resize() {
    const ratio = Math.min(devicePixelRatio, 2);
    const width = Math.round(this.clientWidth * ratio);
    const height = Math.round(this.clientHeight * ratio);
    if (width === this.canvas.width && height === this.canvas.height) {
      return;
    }
    [this.canvas, this.glow].forEach((canvas) => Object.assign(canvas, { width, height }));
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
      this.classList.toggle('is-pulsing', this.pulsing);
      this.stale = true;
    }
  }

  turn(angle) {
    this.yaw += angle;
    this.stale = true;
    wake();
    if (this.yawKey) {
      savedYaw.set(this.yawKey, this.yaw);
    }
  }

  draw() {
    if (!this.drag && this.speed) {
      this.turn(this.speed);
      this.speed = Math.abs(this.speed) > 0.001 ? this.speed * 0.93 : 0;
    }
    const { width, height } = this.canvas;
    if (!this.stale || !this.colors || !width || !height) {
      return;
    }
    this.stale = false;
    if (Math.max(width, height) > surface) {
      surface = Math.max(width, height);
      renderer.setSize(surface, surface, false);
    }
    this.paint(this.canvas, this.colors);
    if (this.pulsing) {
      this.paint(this.glow, this.lit);
    }
  }

  paint(canvas, colors) {
    const { width, height } = canvas;
    material.uniforms.body.value.copy(colors[0]);
    material.uniforms.colors.value.forEach((color, index) => color.copy(colors[index + 1]));
    renderer.clear();
    this.aim(0);
    renderer.setViewport(0, 0, width / 2, height);
    renderer.render(scene, camera);
    this.aim(1);
    renderer.setViewport(width / 2, 0, width / 2, height);
    renderer.render(scene, camera);
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, width, height);
    context.drawImage(renderer.domElement, 0, surface - height, width, height, 0, 0, width, height);
  }

  aim(side) {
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
    const weights = channels.map(([attribute, channel]) =>
      attribute.getComponent(a, channel) * wa + attribute.getComponent(b, channel) * wb + attribute.getComponent(c, channel) * wc);
    const best = Math.max(...weights);
    return best >= 0.5 ? this.nodes[weights.indexOf(best)] : null;
  }

  hover(node) {
    if (node === this.hovered) {
      return;
    }
    this.hovered?.classList.remove('is-hover');
    node?.classList.add('is-hover');
    this.hovered = node;
    this.title = node?.querySelector('title')?.textContent ?? '';
    this.classList.toggle('is-over-muscle', Boolean(node));
    (node ?? this).dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
  }

  startDrag(event) {
    if (event.button !== 0) {
      return;
    }
    this.drag = { x: event.clientX, start: event.clientX, turned: false };
    this.speed = 0;
  }

  move(event) {
    if (!this.drag) {
      if (event.pointerType === 'mouse') {
        this.hover(this.pick(event));
      }
      return;
    }
    if (!this.drag.turned && Math.abs(event.clientX - this.drag.start) < CLICK_DISTANCE) {
      return;
    }
    if (!this.drag.turned) {
      this.drag.turned = true;
      this.setPointerCapture(event.pointerId);
      this.classList.add('is-dragging');
      this.hover(null);
    }
    const angle = (event.clientX - this.drag.x) * DRAG_SPEED;
    this.drag.x = event.clientX;
    this.speed = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : MathUtils.clamp(angle, -0.2, 0.2);
    this.turn(angle);
  }

  endDrag(event) {
    const { drag } = this;
    this.drag = null;
    this.classList.remove('is-dragging');
    if (drag && !drag.turned && event.type === 'pointerup' && this.interactive) {
      this.pick(event)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  }

  turnByKey(event) {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (direction) {
      event.preventDefault();
      this.turn(direction * 0.3);
    }
  }
}

['pointerover', 'focusin', 'focusout', 'change', 'click', 'reset'].forEach((type) => document.addEventListener(type, restyle));
new MutationObserver(restyle).observe(document.documentElement, { attributeFilter: ['data-theme'] });

renderer.domElement.addEventListener('webglcontextlost', () => {
  maps.forEach((map) => {
    map.classList.remove('is-3d');
    map.visible = false;
    visibility.unobserve(map);
  });
});

customElements.define('muscle-map', MuscleMap);
