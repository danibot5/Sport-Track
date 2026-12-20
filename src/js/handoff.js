import { t } from './i18n.js';
import { knownShape } from './shape.js';

const FADE = 850;
const STAGGER = 80;
const REVEALED = '.auth-wrap, .page-head, .card:not(.auth-card), .empty-state, .card .list > li';

const bone = (width, height = '1rem') => `<span class="bone" style="width: ${width}; height: ${height}"></span>`;
const repeat = (count, html) => Array(count).fill(html).join('');
const row = `<div class="bone-row">${bone('3rem', '3rem')}<div>${bone('45%')}${bone('70%', '0.75rem')}</div></div>`;
const card = (content) => `<div class="card">${bone('9rem', '1.25rem')}${content}</div>`;

const chips = (count) => `<div class="filters">${repeat(count, bone('5rem', '2.25rem'))}</div>`;
const field = `${bone('6rem', '0.75rem')}${bone('100%', '2.75rem')}`;

const SHAPES = {
  dashboard: `
    ${card(`
      <div class="week-strip">${repeat(7, bone('100%', '6.25rem'))}</div>
      <div class="scoreboard">${repeat(4, `<div class="score">${bone('70%', '0.75rem')}${bone('50%', '2rem')}${bone('85%', '0.75rem')}</div>`)}</div>`)}
    <div class="dash-grid">
      <div class="dash-side">${card(repeat(5, row))}</div>
      <div class="dash-side">${repeat(2, card(repeat(2, row)))}</div>
    </div>`,
  workouts: `<div class="card workout-filters"><div>${field}</div><div>${field}</div></div>${repeat(3, card(repeat(3, row)))}`,
  plans: `<div class="grid grid-two">${repeat(4, card(`${bone('80%', '0.75rem')}${repeat(4, bone('100%'))}${bone('7rem', '2.25rem')}`))}</div>`,
  exercises: card(`${field}${chips(6)}<div class="library-layout"><div class="muscle-filter">${bone('100%', '18rem')}</div><div>${repeat(6, row)}</div></div>`),
  goals: card(`${chips(3)}${repeat(5, row)}`),
  profile: `<div class="grid grid-two">${card(field)}${card(repeat(3, field))}</div>${card(`${field}${repeat(3, row)}`)}${card(bone('80%'))}`,
  progress: `${card(bone('100%', '7rem'))}${card(bone('100%', '20rem'))}`,
  list: card(repeat(7, row))
};

export function skeleton(route) {
  return `
    <div class="skeleton" role="status">
      <span class="visually-hidden">${t('common.loading')}</span>
      <div aria-hidden="true">
        ${knownShape() ?? `
          <div class="page-head"><div>${bone('14rem', '2.25rem')}${bone('18rem')}</div></div>
          ${SHAPES[route] ?? SHAPES.list}`}
      </div>
    </div>`;
}

let watcher = null;

function reveal(main, inPlace) {
  watcher?.disconnect();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = calm ? { opacity: 0 } : { opacity: 0, transform: 'translateY(24px)' };
  watcher = new IntersectionObserver((entries, observer) => {
    entries.filter((entry) => entry.isIntersecting).forEach(({ target }, index) => {
      observer.unobserve(target);
      target.classList.remove('is-waiting');
      target.animate([start, {}], { duration: FADE, delay: Math.min(index, 6) * STAGGER, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' });
    });
  }, { rootMargin: '0px 0px -40px 0px' });
  main.querySelectorAll(REVEALED).forEach((node) => {
    if (inPlace && node.getBoundingClientRect().top < window.innerHeight) {
      return;
    }
    node.classList.add('is-waiting');
    watcher.observe(node);
  });
}

function dissolve(waiting) {
  const pieces = [...waiting.querySelectorAll('.traced > *')].map((node) => [node, node.getBoundingClientRect().top]);
  return pieces.map(([node, top]) => node.animate(
    [{ opacity: 1 }, { opacity: 0 }],
    { duration: FADE / 2, delay: (Math.max(top, 0) / window.innerHeight) * (FADE / 2), easing: 'ease-in-out', fill: 'both' }
  ).finished);
}

export function handOff(main, waiting, html) {
  const opacity = Number(getComputedStyle(waiting).opacity);
  const inPlace = opacity === 1 && Boolean(waiting.querySelector('.traced'));
  main.innerHTML = html;
  reveal(main, inPlace);
  if (opacity > 0) {
    waiting.classList.add('is-leaving');
    waiting.classList.toggle('in-place', inPlace);
    waiting.setAttribute('aria-hidden', 'true');
    main.append(waiting);
    const fades = inPlace ? dissolve(waiting) : [waiting.animate([{ opacity }, { opacity: 0 }], FADE / 2).finished];
    Promise.allSettled(fades).then(() => waiting.remove());
  }
}
