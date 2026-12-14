import { ALGORITHMS, DOC_URL, algoNumber, algorithmCode, loadSources } from '../algoInspector.js';
import { t } from '../i18n.js';
import { escapeHtml, setView } from '../ui.js';

export async function renderAlgorithms({ params = [], isCurrent }) {
  const sources = await loadSources();
  if (!isCurrent()) {
    return;
  }
  const ids = Object.keys(ALGORITHMS);
  setView(`
    <section>
      <div class="page-head">
        <div>
          <h1>${t('nav.algorithms')}</h1>
          <p>${t('algo.pageSubtitle')}</p>
        </div>
        <button class="btn" type="button" data-algo-toggle role="switch" aria-checked="${document.documentElement.dataset.algorithms === 'on'}">${t('algo.highlight')}</button>
      </div>
      <nav class="algo-index card" aria-label="${t('algo.indexLabel')}">
        <ol>
          ${ids.map((id) => `<li><a href="#/algorithms" data-algo-jump="${id}">${t(`algo.${id}.title`)}</a></li>`).join('')}
        </ol>
      </nav>
      ${ids.map((id) => {
        const entry = ALGORITHMS[id];
        return `
          <article class="card algo-card" id="algo-${id}">
            <div class="algo-card-head">
              <span class="algo-number" aria-hidden="true">${algoNumber(id)}</span>
              <div>
                <h2>${t(`algo.${id}.title`)}</h2>
                <p class="stat-note">${t('algo.where', { file: `src/js/${entry.file}`, functions: entry.functions.join(', ') })}</p>
              </div>
            </div>
            <p>${t(`algo.${id}.text`)}</p>
            <p class="algo-formula">${t(`algo.${id}.formula`)}</p>
            <p><strong>${t('algo.usedIn')}</strong> ${t(`algo.${id}.where`)}</p>
            <details class="algo-details">
              <summary>${t('algo.showCode')}</summary>
              <pre class="algo-code" tabindex="0" aria-label="${t('algo.code')}"><code>${escapeHtml(algorithmCode(id, sources))}</code></pre>
            </details>
          </article>`;
      }).join('')}
      <p class="stat-note"><a href="${DOC_URL}" target="_blank" rel="noopener">${t('algo.docs')}</a></p>
    </section>
  `);
  if (params[0]) {
    document.getElementById(`algo-${params[0]}`)?.scrollIntoView?.({ block: 'start' });
  }
}

globalThis.document?.addEventListener('click', (event) => {
  const jump = event.target.closest?.('[data-algo-jump]');
  if (!jump || document.documentElement.dataset.algorithms === 'on' && jump.closest('[data-algo]')) {
    return;
  }
  event.preventDefault();
  document.getElementById(`algo-${jump.dataset.algoJump}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
});
