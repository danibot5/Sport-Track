import { t } from './i18n.js';

const REVEALED = '.auth-wrap, .page-head, .card:not(.auth-card), .empty-state, .card .list > li';

const bone = (width, height = '1rem') => `<span class="bone" style="width: ${width}; height: ${height}"></span>`;
const repeat = (count, html) => Array(count).fill(html).join('');
const row = `<div class="bone-row">${bone('3rem', '3rem')}<div>${bone('45%')}${bone('70%', '0.75rem')}</div></div>`;
const card = (content) => `<div class="card">${bone('9rem', '1.25rem')}${content}</div>`;

const SHAPES = {
  dashboard: `
    ${card(`
      <div class="week-strip">${repeat(7, bone('100%', '6.25rem'))}</div>
      <div class="scoreboard">${repeat(4, `<div class="score">${bone('70%', '0.75rem')}${bone('50%', '2rem')}${bone('85%', '0.75rem')}</div>`)}</div>`)}
    <div class="dash-grid">
      <div class="dash-side">${card(repeat(5, row))}</div>
      <div class="dash-side">${repeat(2, card(repeat(2, row)))}</div>
    </div>`,
  progress: `${card(bone('100%', '7rem'))}${card(bone('100%', '20rem'))}`,
  list: card(repeat(7, row))
};

export function skeleton(route) {
  return `
    <div class="skeleton" role="status">
      <span class="visually-hidden">${t('common.loading')}</span>
      <div aria-hidden="true">
        <div class="page-head"><div>${bone('14rem', '2.25rem')}${bone('18rem')}</div></div>
        ${SHAPES[route] ?? SHAPES.list}
      </div>
    </div>`;
}

let watcher = null;

function reveal(main) {
  watcher?.disconnect();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = calm ? { opacity: 0 } : { opacity: 0, transform: 'translateY(24px)' };
  watcher = new IntersectionObserver((entries, observer) => {
    entries.filter((entry) => entry.isIntersecting).forEach(({ target }, index) => {
      observer.unobserve(target);
      target.classList.remove('is-waiting');
      target.animate([start, {}], { duration: 600, delay: Math.min(index, 6) * 60, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', fill: 'backwards' });
    });
  }, { rootMargin: '0px 0px -40px 0px' });
  main.querySelectorAll(REVEALED).forEach((node) => {
    node.classList.add('is-waiting');
    watcher.observe(node);
  });
}

export function handOff(main, waiting, html) {
  const { opacity } = getComputedStyle(waiting);
  main.innerHTML = html;
  reveal(main);
  if (Number(opacity) > 0) {
    waiting.classList.add('is-leaving');
    waiting.setAttribute('aria-hidden', 'true');
    main.append(waiting);
    waiting.animate([{ opacity }, { opacity: 0 }], 300).onfinish = () => waiting.remove();
  }
}
