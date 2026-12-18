import { fetchExercises, fetchGoals, fetchWorkouts } from '../api.js';
import { activityCalendar, exerciseSessions, personalRecords, weekStreak, weeklyLoad } from '../algorithm.js';
import { formatDate, formatNumber, formatShortDate, formatWeekday, parseIsoDate } from '../format.js';
import { t, tn } from '../i18n.js';
import { recordValue } from '../stats.js';
import { sparkline, trendValues } from '../graphics.js';
import { algo } from '../algoInspector.js';
import { namedResults, recordSteps, streakSteps, weekListSteps } from '../algoExamples.js';
import { escapeHtml, setView } from '../ui.js';

export function recordRows(exercises, workouts) {
  return exercises
    .map((exercise) => {
      const sessions = exerciseSessions(workouts, exercise.id);
      const records = personalRecords(sessions);
      const main = ['maxWeight', 'maxReps', 'minutes'].find((key) => records[key]);
      if (!main) {
        return null;
      }
      const latest = Object.values(records).filter(Boolean).map((record) => record.date).sort().at(-1);
      return { exercise, key: main, record: records[main], oneRepMax: records.bestOneRepMax, latest, trend: trendValues(sessions) };
    })
    .filter(Boolean)
    .sort((a, b) => b.latest.localeCompare(a.latest));
}

function renderRecords(rows) {
  if (rows.length === 0) {
    return `<p class="empty">${t('records.none')}</p>`;
  }
  return `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">${t('wo.exercise')}</th>
            <th scope="col" class="numeric">${t('records.best')}</th>
            <th scope="col" class="numeric">1RM</th>
            <th scope="col">${t('records.trend')}</th>
            <th scope="col" class="numeric">${t('records.latest')}</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((row) => `
            <tr>
              <td><a href="#/exercises/${row.exercise.id}">${escapeHtml(row.exercise.name)}</a></td>
              <td class="numeric">${recordValue(row.key, row.record.value)}</td>
              <td class="numeric">${row.oneRepMax ? `${formatNumber(row.oneRepMax.value)} kg` : '—'}</td>
              <td>${sparkline(row.trend, 64, 22) || '—'}</td>
              <td class="numeric nowrap">${formatDate(row.latest)}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function renderCalendar(weeks) {
  const days = weeks.flat().filter((day) => day.count > 0).length;
  const labels = weeks[0].map((day, index) => (index % 2 === 0 ? formatWeekday(parseIsoDate(day.iso)) : ''));
  return `
    <div class="calendar" role="img" aria-label="${t('progress.calendarLabel', { n: days })}">
      <div class="calendar-labels" aria-hidden="true">${labels.map((label) => `<span>${label}</span>`).join('')}</div>
      ${weeks.map((week) => `
        <div class="calendar-week">
          ${week.map((day) => `<span class="calendar-day${day.future ? ' is-future' : ''}" data-count="${Math.min(day.count, 2)}" title="${formatDate(day.iso)}: ${tn('plural.workouts', day.count)}"></span>`).join('')}
        </div>`).join('')}
    </div>`;
}

export async function renderProgress({ isCurrent }) {
  const [workouts, exercises, goals] = await Promise.all([fetchWorkouts(), fetchExercises(), fetchGoals()]);
  if (!isCurrent()) {
    return;
  }
  const weeks = weeklyLoad(workouts, 8);
  const rows = [...weeks].reverse();
  const weeklyGoal = goals.find((goal) => !goal.completed && goal.goal_type === 'workouts_per_week');
  const target = Math.max(1, Math.floor(Number(weeklyGoal?.target_value)) || 1);
  const streak = weekStreak(workouts, target);
  const records = recordRows(exercises, workouts);

  const main = setView(`
    <section>
      <div class="page-head">
        <div>
          <h1>${t('nav.progress')}</h1>
          <p>${t('progress.subtitle')}</p>
        </div>
      </div>

      <div class="card consistency"${algo('streak', streakSteps(workouts, target, streak))}>
        <div class="card-head"><h2>${t('progress.consistency')}</h2></div>
        <div class="consistency-body">
          <div class="score">
            <span class="score-label">${t('progress.streak')}</span>
            <span class="score-value">${streak} <small>${t('progress.weeks')}</small></span>
            <span class="score-note">${t('progress.streakRule', { n: target })}</span>
          </div>
          ${renderCalendar(activityCalendar(workouts, 12))}
        </div>
      </div>

      <div class="card"${algo('weeklyLoad', weekListSteps(weeks))}>
        <div class="card-head"><h2>${t('progress.volumeChart')}</h2></div>
        <p class="stat-note">${t('progress.chartHint')}</p>
        <div class="chart-box chart-box-3d"><canvas id="volume-chart" role="img" aria-label="${t('progress.volumeChart')}"></canvas></div>
      </div>

      <div class="grid grid-two progress-grid">
        <div class="card"${algo('records', namedResults(records.map(({ exercise }) => ({ name: exercise.name, steps: recordSteps(exerciseSessions(workouts, exercise.id)) }))))}>
          <div class="card-head"><h2>${t('records.title')}</h2></div>
          ${renderRecords(records)}
        </div>
        <div class="card">
          <div class="card-head"><h2>${t('progress.table')}</h2></div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th scope="col">${t('progress.weekOf')}</th><th scope="col" class="numeric">${t('nav.workouts')}</th><th scope="col" class="numeric">${t('progress.sets')}</th><th scope="col" class="numeric">${t('progress.volume')}</th></tr>
              </thead>
              <tbody>
                ${rows.map((week) => `
                  <tr>
                    <td>${formatDate(week.weekStart)}</td>
                    <td class="numeric">${week.workouts}</td>
                    <td class="numeric">${week.sets}</td>
                    <td class="numeric">${formatNumber(week.volume)}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <p class="stat-note">${t('progress.note')}</p>
    </section>
  `);

  const draw = await import('../chart3d.js')
    .then((module) => module.drawBars)
    .catch(() => import('../charts.js').then((module) => module.drawChart));
  const canvas = main.querySelector('#volume-chart');
  if (canvas?.isConnected) {
    draw(canvas, {
      type: 'bar',
      labels: weeks.map((week) => formatShortDate(week.weekStart)),
      values: weeks.map((week) => week.volume),
      unit: 'kg'
    });
  }
}
