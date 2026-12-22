const DRAG_SPEED = 0.012;
const CLICK_DISTANCE = { mouse: 5, touch: 12 };
const AUTO_DELAY = 1000;
const SETTLE_RATE = 6;

export const calm = matchMedia('(prefers-reduced-motion: reduce)');

const stages = new Set();
const poses = new Map();
let frame = 0;
let last = 0;
let restyled = false;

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

export function wake() {
  frame ||= requestAnimationFrame(tick);
}

export function restyle() {
  restyled = true;
  wake();
}

function tick(now) {
  frame = 0;
  const seconds = Math.min((now - last) / 1000, 0.1);
  last = now;
  const shown = [...stages].filter((stage) => stage.visible);
  if (restyled) {
    restyled = false;
    shown.forEach((stage) => stage.readColors());
  }
  shown.forEach((stage) => {
    stage.advance(seconds);
    stage.draw();
  });
  if (shown.some((stage) => stage.isMoving())) {
    wake();
  }
}

new MutationObserver(restyle).observe(document.documentElement, { attributeFilter: ['data-theme'] });
new MutationObserver(wake).observe(document.documentElement, { attributeFilter: ['data-rotation'] });
const spinning = () => document.documentElement.dataset.rotation !== 'off';
calm.addEventListener('change', restyle);

export class Stage extends HTMLElement {
  connectedCallback() {
    if (!this.built) {
      this.built = true;
      this.build();
      this.addEventListener('pointerdown', this.startDrag);
      this.addEventListener('pointermove', this.move);
      this.addEventListener('pointerup', this.endDrag);
      this.addEventListener('pointercancel', this.endDrag);
      this.addEventListener('pointerleave', (event) => event.pointerType === 'mouse' && this.aimAt(null));
      this.addEventListener('keydown', this.turnByKey);
      this.addEventListener('focusin', this.touch);
    }
    const pose = poses.get(this.poseKey);
    this.yaw = pose?.yaw ?? this.restYaw;
    this.touched = pose?.touched ?? -Infinity;
    this.speed = 0;
    this.drift = 0;
    this.visible = false;
    stages.add(this);
    visibility.observe(this);
    sizes.observe(this);
  }

  disconnectedCallback() {
    stages.delete(this);
    this.retire();
  }

  retire() {
    this.visible = false;
    visibility.unobserve(this);
    sizes.unobserve(this);
  }

  savePose() {
    if (this.poseKey) {
      poses.set(this.poseKey, { yaw: this.yaw, touched: this.touched });
    }
  }

  touch() {
    this.touched = performance.now();
    this.drift = 0;
    this.savePose();
  }

  turn(angle) {
    this.yaw += angle;
    this.stale = true;
    this.savePose();
    wake();
  }

  isMoving() {
    return (!calm.matches && (spinning() || this.drift !== 0)) || Boolean(this.speed && !this.drag);
  }

  advance(seconds) {
    if (this.drag) {
      return;
    }
    if (this.speed) {
      this.turn(this.speed);
      this.speed = Math.abs(this.speed) > 0.001 ? this.speed * 0.93 : 0;
    }
    if (calm.matches) {
      return;
    }
    if (this.aimed || performance.now() - this.touched < AUTO_DELAY) {
      if (this.drift) {
        this.drift = Math.abs(this.drift) < 0.002 ? 0 : this.drift * Math.exp(-SETTLE_RATE * seconds);
        this.turn(this.drift * seconds);
      }
      return;
    }
    this.drift += ((spinning() ? this.autoSpeed : 0) - this.drift) * Math.min(1, seconds * 2);
    if (!spinning() && Math.abs(this.drift) < 0.002) {
      this.drift = 0;
    }
    this.turn(this.drift * seconds);
  }

  startDrag(event) {
    this.touch();
    if (event.button !== 0) {
      return;
    }
    this.drag = { x: event.clientX, start: event.clientX, turned: false };
    this.speed = 0;
  }

  aimAt(event) {
    this.aimed = this.point(event);
    if (this.aimed) {
      this.touched = performance.now();
      this.savePose();
    }
  }

  move(event) {
    if (!this.drag) {
      if (event.pointerType === 'mouse') {
        this.aimAt(event);
      }
      return;
    }
    this.touch();
    if (!this.drag.turned) {
      if (Math.abs(event.clientX - this.drag.start) < (CLICK_DISTANCE[event.pointerType] ?? CLICK_DISTANCE.mouse)) {
        return;
      }
      this.drag.turned = true;
      this.setPointerCapture(event.pointerId);
      this.classList.add('is-dragging');
      this.aimAt(null);
    }
    const angle = (event.clientX - this.drag.x) * DRAG_SPEED;
    this.drag.x = event.clientX;
    this.speed = calm.matches ? 0 : Math.max(-0.2, Math.min(0.2, angle));
    this.turn(angle);
  }

  endDrag(event) {
    this.touch();
    const { drag } = this;
    this.drag = null;
    this.classList.remove('is-dragging');
    if (drag && !drag.turned && event.type === 'pointerup') {
      this.press(event);
    }
  }

  turnByKey(event) {
    this.touch();
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (direction) {
      event.preventDefault();
      this.turn(direction * 0.3);
    }
  }
}
