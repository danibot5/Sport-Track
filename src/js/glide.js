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
