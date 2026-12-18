import { fetchCategories, fetchExercises, fetchPlans, fetchWorkouts } from '../api.js';
import { exerciseSessions, nextStep, personalRecords } from '../algorithm.js';
import { categoryName } from '../categories.js';
import { formatDate, formatNumber, formatShortDate } from '../format.js';
import { t, tn } from '../i18n.js';
import { icon } from '../icons.js';
import { muscleCard } from '../muscles.js';
import { nextStepText, recordValue, setsSummary } from '../stats.js';
import { escapeHtml, renderEmpty, setView } from '../ui.js';
import { algo } from '../algoInspector.js';
import { nextSteps, recordSteps } from '../algoExamples.js';

function chartMetric(records) {
  if (records.bestOneRepMax) {
    return { key: 'bestOneRepMax', title: t('ex.chartWeight'), unit: 'kg' };
  }
  if (records.maxReps) {
    return { key: 'maxReps', title: t('ex.chartReps'), unit: t('unit.repsShort') };
  }
  return { key: 'minutes', title: t('ex.chartMinutes'), unit: t('unit.minutesShort') };
}

function renderRecord(key, record) {
  return `
    <a class="score" href="#/workouts/${record.workoutId}">
      <span class="score-label">${t(`records.${key}`)}</span>
      <span class="score-value">${recordValue(key, record.value)}</span>
      <span class="score-note">${t('records.on', { date: formatDate(record.date) })}</span>
    </a>`;
}

function renderHistory(sessions) {
  return `
    <div class="table-wrap">
      <table class="history-table">
        <thead>
          <tr>
            <th scope="col">${t('wo.date')}</th>
            <th scope="col">${t('ex.sets')}</th>
            <th scope="col" class="numeric">${t('progress.volume')}</th>
            <th scope="col" class="numeric">1RM</th>
          </tr>
        </thead>
        <tbody>
          ${[...sessions].reverse().map((session) => `
            <tr>
              <td class="nowrap"><a href="#/workouts/${session.workoutId}">${formatDate(session.date)}</a></td>
              <td>${setsSummary(session.sets)}</td>
              <td class="numeric">${session.volume > 0 ? formatNumber(session.volume) : '—'}</td>
              <td class="numeric">${session.bestOneRepMax > 0 ? formatNumber(session.bestOneRepMax) : '—'}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

export async function renderExerciseDetail(id, isCurrent) {
  const [exercises, workouts, plans] = await Promise.all([fetchExercises(), fetchWorkouts(), fetchPlans(), fetchCategories()]);
  if (!isCurrent()) {
    return;
  }
  const exercise = exercises.find((item) => item.id === id);
  if (!exercise) {
    setView(`
      <section>
        <a class="back-link" href="#/exercises">${icon('back')}${t('ex.back')}</a>
        ${renderEmpty(t('ex.notFound'))}
      </section>`);
    return;
  }

  const sessions = exerciseSessions(workouts, exercise.id);
  const records = personalRecords(sessions);
  const shownRecords = ['maxWeight', 'bestOneRepMax', 'volume', 'maxReps', 'minutes']
    .filter((key) => records[key] && !(key === 'maxReps' && records.maxWeight))
    .slice(0, 3);
  const step = nextStepText(nextStep(sessions.at(-1)));
  const metric = chartMetric(records);
  const inPlans = plans.filter((plan) => plan.plan_items.some((item) => item.exercise?.id === exercise.id));

  const main = setView(`
    <section>
      <a class="back-link" href="#/exercises">${icon('back')}${t('ex.back')}</a>
      <div class="page-head">
        <div>
          <h1>${escapeHtml(exercise.name)}</h1>
          <p class="detail-meta">
            <span>${escapeHtml(categoryName(exercise.category))}</span>
            <span>${exercise.uses_weight ? t('ex.withWeight') : t('ex.noWeight')}</span>
            <span>${tn('plural.workouts', sessions.length)}</span>
          </p>
        </div>
        <a class="btn" href="#/workouts/new">${t('wo.new')}</a>
      </div>
      <div class="detail-layout">
        <div class="detail-main">
          ${sessions.length === 0
            ? renderEmpty(t('ex.noHistory'), `<a class="btn" href="#/workouts/new">${t('wo.new')}</a>`)
            : `
              <div class="card"${algo('records', recordSteps(sessions))}>
                <div class="card-head"><h2>${t('records.title')}</h2></div>
                <div class="scoreboard scoreboard-flush">${shownRecords.map((key) => renderRecord(key, records[key])).join('')}</div>
                <details class="explain">
                  <summary>${t('explain.numbers')}</summary>
                  <p>${t('ex.explainRecords')}</p>
                </details>
              </div>
              ${step ? `
                <div class="card next-step"${algo('nextStep', nextSteps(sessions.at(-1)))}>
                  <div class="card-head"><h2>${t('next.title')}</h2></div>
                  <p class="next-step-value">${step.text}</p>
                  <p class="stat-note">${step.why}</p>
                </div>` : ''}
              <div class="card"${algo('records', recordSteps(sessions))}>
                <div class="card-head"><h2>${metric.title}</h2></div>
                <div class="chart-box"><canvas id="exercise-chart" role="img" aria-label="${metric.title}"></canvas></div>
              </div>
              <div class="card">
                <div class="card-head"><h2>${t('ex.history')}</h2></div>
                ${renderHistory(sessions)}
              </div>`}
        </div>
        <aside class="detail-aside">
          ${muscleCard(exercise.muscles ?? [])}
          <div class="card">
            <div class="card-head"><h2>${t('ex.inPlans')}</h2></div>
            ${inPlans.length === 0
              ? `<p class="empty">${t('ex.noPlans')}</p>`
              : `<ul class="list">${inPlans.map((plan) => `
                  <li><a class="list-item list-link" href="#/plans/${plan.id}"><span class="list-item-title">${escapeHtml(plan.name)}</span></a></li>`).join('')}
                </ul>`}
          </div>
        </aside>
      </div>
    </section>
  `);

  const canvas = main.querySelector('#exercise-chart');
  if (canvas) {
    const { drawChart } = await import('../charts.js');
    if (!canvas.isConnected) {
      return;
    }
    drawChart(canvas, {
      type: 'line',
      labels: sessions.map((session) => formatShortDate(session.date)),
      values: sessions.map((session) => session[metric.key]),
      unit: metric.unit
    });
  }
}
