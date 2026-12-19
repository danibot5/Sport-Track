const STORAGE_KEY = 'sporttrack-shapes';
const SOLID = 'svg, img, canvas, button, input, select, textarea, .btn, .badge, .chip, .ring, .muscle-map, .day, .calendar';
const SKIPPED = '.skeleton, .visually-hidden, style, details:not([open]) > :not(summary)';

let shown = null;

const pageKey = () => window.location.hash.replace(/[0-9a-f-]{36}/g, '*');

function readShapes() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function measure(section, origin) {
  const pieces = [];
  const add = (node, box, kind) => {
    const edge = (node.parentElement.closest('.card') ?? section).getBoundingClientRect();
    const left = Math.max(box.left, edge.left);
    const width = Math.min(box.right, edge.right) - left;
    const top = box.top - origin.top;
    if (width > 2 && box.height > 2 && top < window.innerHeight) {
      pieces.push([kind, left - origin.left, top, width, box.height].map(Math.round));
    }
  };

  section.querySelectorAll('.card, .empty-state').forEach((node) => add(node, node.getBoundingClientRect(), 0));
  section.querySelectorAll(SOLID).forEach((node) => {
    if (!node.parentElement.closest(SOLID) && !node.closest(SKIPPED)) {
      add(node, node.getBoundingClientRect(), node.matches('.ring') ? 2 : 1);
    }
  });

  const texts = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (texts.nextNode()) {
    const { currentNode } = texts;
    const node = currentNode.parentElement;
    if (currentNode.data.trim() && !node.closest(SOLID) && !node.closest(SKIPPED)) {
      range.selectNodeContents(currentNode);
      [...range.getClientRects()].forEach((box) => add(node, box, 3));
    }
  }
  return pieces;
}

export function keepShape(main) {
  const section = main.querySelector(':scope > section:not(.error-page)');
  if (!shown || !section) {
    return;
  }
  const { scrollY } = window;
  window.scrollTo({ top: 0, behavior: 'instant' });
  const shape = { width: window.innerWidth, height: section.offsetHeight, pieces: measure(section, main.getBoundingClientRect()) };
  window.scrollTo({ top: scrollY, behavior: 'instant' });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...readShapes(), [shown]: shape }));
  } catch (error) {
    console.warn('shape', error);
  }
}

export function knownShape() {
  shown = pageKey();
  const shape = readShapes()[shown];
  if (shape?.width !== window.innerWidth || !Array.isArray(shape.pieces)) {
    return null;
  }
  const px = (value) => `${Number(value)}px`;
  const pieces = shape.pieces.map(([kind, left, top, width, height]) => {
    const trim = kind === 3 ? height * 0.18 : 0;
    const look = ['card', 'bone', 'bone is-round', 'bone'][kind];
    return `<span class="${look}" style="left: ${px(left)}; top: ${px(top + trim)}; width: ${px(width)}; height: ${px(height - trim * 2)}"></span>`;
  });
  return `<div class="traced" style="height: ${px(shape.height)}">${pieces.join('')}</div>`;
}
