import { t } from './i18n.js';

export const MUSCLES = ['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'back', 'traps', 'lowerBack', 'glutes', 'quads', 'hamstrings', 'calves'];

const oval = (cx, cy, rx, ry, turn) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${cx} ${cy})"/>`;
const path = (d) => `<path d="${d}"/>`;
const mirrored = (shapes) => `${shapes}<g transform="scale(-1 1)">${shapes}</g>`;

const SHOULDER = path('M15.5,36.5C20,35.5 25,37.5 26.5,42C27.5,46 26.5,50 24.5,53C22,50 19.5,47 16.5,45.5C16,42.5 15.5,39.5 15.5,36.5Z');
const FOREARM = oval(30.2, 84, 3.3, 10.5, -9);

const BODY = `<g class="muscle-body"><ellipse cx="0" cy="15" rx="9" ry="11.5"/>${mirrored([
  path('M0,25L4.5,25L5,32C10,35 18,34.5 23,38C26,40 27,44 26,49L18,52C18,62 13.5,70 13,78C13,84 17,88 17.5,96L17.5,104L0,104Z'),
  path('M19,42C24,38 27.5,42 27.5,48C29,57 32,64 32.5,72C34,81 35.5,91 36,100L31.5,101.5C30,92 27.5,82 25.5,74C23,66 19.5,58 18,50Z'),
  oval(34.6, 107.5, 3.2, 6.5, -6),
  path('M0,100L17.5,96C19,106 18,120 15.5,134C15,140 16.5,150 15.5,160C14.5,170 11.5,178 11,187L5.5,187C5,178 3.5,168 4,158C4.3,150 5.5,144 5,138C4,126 1.5,114 0,104Z'),
  path('M5,186L11.5,186C12,190 14,193 13.5,196L5,196C4.2,193 4.5,189 5,186Z')
].join(''))}</g>`;

const FRONT = {
  shoulders: SHOULDER,
  chest: path('M1,40.5C5,38.5 11,38 14.5,39.5C15.5,43 16.5,46 17.5,49.5C16,54 11,56.5 6,56C3.5,55.7 1.5,55 1,54Z'),
  biceps: oval(23.6, 59.5, 3.6, 8.5, -13),
  forearms: FOREARM,
  abs: [58.5, 66.3, 74.1].map((y) => `<rect x="1" y="${y}" width="6.4" height="6.6" rx="1.6"/>`).join('') + path('M1,82H7.4C7.4,87 5.5,91.5 1,94.5Z'),
  quads: path('M3,106C7,101 13,99 17,99.5C18.5,108 17.5,121 15,133C12.5,136.5 8.5,136.5 6.2,134C5.5,124 3.5,115 3,106Z'),
  calves: oval(10.3, 160, 3.4, 12.5, 3)
};

const BACK = {
  traps: path('M0,28.5L4.3,29.5C6,33 11,35 15,36.5C12,40 8.5,43 6.5,46C5,52 2.5,58 0,62Z'),
  shoulders: SHOULDER,
  back: path('M7.5,47.5C11,48.5 14.5,49.5 17.5,51C17.5,61 14.5,70 12.5,78C9,77.5 5,76.5 1.2,75C1.2,70 1.5,66 2,63C4.5,58.5 6.5,53.5 7.5,47.5Z'),
  triceps: oval(24.2, 59.5, 3.6, 9, -13),
  forearms: FOREARM,
  lowerBack: path('M1.2,77.5C5,79 9,80 12.5,80.5C12.8,84 14,87 15.5,90C10.5,91.5 5.5,91.5 1.2,91Z'),
  glutes: path('M1,93C6,93.5 12,93 16.5,92C18.5,98 18.2,104 16.5,108C11.5,110.5 5.5,110 1,107.5Z'),
  hamstrings: path('M3.2,112C7.5,113.5 12.5,113 17,110.5C17.5,119 16.5,127 15,134C12.5,137 8.5,137 6,134.5C5.5,127 4,119 3.2,112Z'),
  calves: oval(10.2, 156, 4.4, 12, 2)
};

export function musclesUsed(items) {
  const used = new Set((items ?? []).flatMap((item) => item.exercise?.muscles ?? []));
  return MUSCLES.filter((muscle) => used.has(muscle));
}

export function muscleCard(muscles) {
  return `
    <div class="card muscle-card">
      <div class="card-head"><h2>${t('wo.muscles')}</h2></div>
      ${muscleFigure(muscles)}
      ${muscles.length
        ? `<ul class="muscle-list">${muscles.map((muscle) => `<li data-muscle-chip="${muscle}">${t(`muscle.${muscle}`)}</li>`).join('')}</ul>`
        : `<p class="empty">${t('wo.noMuscles')}</p>`}
    </div>`;
}

export function muscleFigure(active = [], levels = {}, interactive = false) {
  const mark = (name) => {
    const control = interactive ? ` role="button" tabindex="0" aria-label="${t(`muscle.${name}`)}" aria-pressed="${active.includes(name)}"` : '';
    if (active.includes(name)) {
      return ` class="on"${control}`;
    }
    return (levels[name] ? ` data-level="${levels[name]}"` : '') + control;
  };
  const view = (muscles, x) => `<g transform="translate(${x} 0)">${BODY}${Object.entries(muscles)
    .map(([name, shapes]) => `<g data-muscle="${name}"${mark(name)}><title>${t(`muscle.${name}`)}</title>${mirrored(shapes)}</g>`)
    .join('')}</g>`;
  return `<muscle-map class="muscle-map${interactive ? ' is-interactive' : ''}"><svg viewBox="0 0 160 200"${interactive ? '' : ' aria-hidden="true"'}>${view(FRONT, 40)}${view(BACK, 120)}</svg></muscle-map>`;
}

globalThis.document?.addEventListener('pointerover', (event) => {
  const source = event.target.closest?.('.muscle-card [data-muscle-chip], .muscle-card [data-muscle]');
  document.querySelectorAll('.muscle-card .is-hot').forEach((node) => node.classList.remove('is-hot'));
  if (!source) {
    return;
  }
  const name = source.dataset.muscleChip ?? source.dataset.muscle;
  source.closest('.muscle-card').querySelectorAll(`[data-muscle="${name}"], [data-muscle-chip="${name}"]`).forEach((node) => node.classList.add('is-hot'));
});
