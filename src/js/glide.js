const CURRENT = '[aria-pressed="true"], [aria-current="page"]';
const EDGES = ['top', 'right', 'bottom', 'left'];
const LEAD = 'cubic-bezier(0.2, 0.9, 0.25, 1)';
const TRAIL = 'cubic-bezier(0.3, 0.55, 0.2, 1)';

export const GLIDE_TIME = 450;

function innerBox(item) {
  const box = item.getBoundingClientRect();
  return {
    top: box.top + item.clientTop,
    right: box.right - item.clientLeft,
    bottom: box.bottom - item.clientTop,
    left: box.left + item.clientLeft
  };
}

export function measure(item) {
  if (!item?.getClientRects().length) {
    return null;
  }
  const bubble = getComputedStyle(item, '::before');
  if (bubble.content === 'none' || bubble.position !== 'absolute') {
    return item.getBoundingClientRect();
  }
  const box = innerBox(item);
  return {
    top: box.top + parseFloat(bubble.top),
    right: box.right - parseFloat(bubble.right),
    bottom: box.bottom - parseFloat(bubble.bottom),
    left: box.left + parseFloat(bubble.left)
  };
}

export function glideFrames(from, to) {
  const down = from.top + from.bottom < to.top + to.bottom;
  const right = from.left + from.right < to.left + to.right;
  const lead = [down ? 'bottom' : 'top', right ? 'right' : 'left'];
  return EDGES.map((edge) => ({
    edge,
    start: ['top', 'left'].includes(edge) ? from[edge] - to[edge] : to[edge] - from[edge],
    easing: lead.includes(edge) ? LEAD : TRAIL
  }));
}

export function glide(from, item) {
  if (!from || !item?.animate || !item.getClientRects().length || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  glideFrames(from, innerBox(item)).forEach(({ edge, start, easing }) => {
    item.animate([{ [edge]: `${start}px` }, {}], { duration: GLIDE_TIME, easing, pseudoElement: '::before' });
  });
  return true;
}

const press = (item, on) => item.setAttribute('aria-pressed', String(on));

export function select(items, active, mark = press) {
  const list = [...items];
  const current = list.find((item) => item.matches(CURRENT));
  const from = current === active ? null : measure(current);
  list.forEach((item) => mark(item, item === active));
  return glide(from, active);
}

export function dragPosition(start, dx, half) {
  const raw = start + dx / half;
  if (raw < 0) {
    return Math.max(raw * 0.2, -0.08);
  }
  if (raw > 1) {
    return Math.min(1 + (raw - 1) * 0.2, 1.08);
  }
  return raw - Math.sin(2 * Math.PI * raw) / (4 * Math.PI);
}

export function initSwitchDrag() {
  const settles = new WeakMap();
  let drag = null;
  let swallow = false;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paint = () => {
    drag.pos += (drag.goal - drag.pos) * 0.25;
    const stretch = still() ? 0 : Math.min(Math.abs(drag.goal - drag.pos) * 3, 0.6);
    const grow = still() ? 1 : 1.06;
    drag.track.style.setProperty('--x', drag.pos);
    drag.track.style.setProperty('--sx', grow + stretch);
    drag.track.style.setProperty('--sy', grow - stretch * 0.3);
    drag.frame = requestAnimationFrame(paint);
  };
  const release = (event) => {
    if (drag?.id !== event.pointerId) {
      return;
    }
    const { track, buttons, moving, goal, start, frame } = drag;
    drag = null;
    if (!moving) {
      return;
    }
    cancelAnimationFrame(frame);
    const side = event.type === 'pointercancel' ? start : Number(goal >= 0.5);
    track.classList.remove('dragging');
    track.style.setProperty('--x', side);
    track.style.setProperty('--sx', 1);
    track.style.setProperty('--sy', 1);
    const target = side ? buttons.at(-1) : buttons[0];
    if (!target.matches(CURRENT)) {
      target.click();
    }
    swallow = true;
    setTimeout(() => (swallow = false));
    settles.set(track, setTimeout(() => {
      track.classList.add('dragging');
      track.classList.remove('held');
      void track.offsetWidth;
      track.classList.remove('dragging');
    }, 600));
  };
  document.addEventListener('pointerdown', (event) => {
    const track = event.target.closest('.segmented');
    if (!track || event.button !== 0) {
      return;
    }
    const buttons = [...track.querySelectorAll('button')];
    const start = Number(buttons.at(-1).matches(CURRENT));
    drag = { track, buttons, id: event.pointerId, x: event.clientX, start, pos: start, goal: start, half: (track.clientWidth - 6) / 2, moving: false };
  });
  document.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) {
      return;
    }
    const dx = event.clientX - drag.x;
    if (!drag.moving) {
      if (Math.abs(dx) < 5) {
        return;
      }
      drag.moving = true;
      clearTimeout(settles.get(drag.track));
      drag.track.setPointerCapture(event.pointerId);
      drag.track.classList.add('held', 'dragging');
      paint();
    }
    drag.goal = dragPosition(drag.start, dx, drag.half);
  });
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);
  document.addEventListener('click', (event) => {
    if (swallow) {
      swallow = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}
