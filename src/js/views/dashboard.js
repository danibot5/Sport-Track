import { fetchGoals, fetchWorkouts } from '../api.js';
import { loadSummary } from '../algorithm.js';
import { getDisplayName } from '../auth.js';
import { formatDate, formatNumber } from '../format.js';
import { t, tn } from '../i18n.js';
import { goalCurrentValue, goalProgress, setCount, weeklyWorkoutCounts, workoutsInWeek } from '../stats.js';
import { escapeHtml, setView } from '../ui.js';
import { goalTarget } from './goals.js';
import { renderWeekBars } from './progress.js';

function loadNote({ change, trend, previous }) {
  return t(`load.${trend}`, { percent: formatNumber(Math.abs(change ?? 0)), previous: formatNumber(previous.volume) });
}

function renderGoalCard(goal, week) {
  if (!goal) {
    return `
      <div class="card">
        <div class="card-head"><h2>${t('dash.activeGoal')}</h2></div>
        <p class="empty">${t('dash.noGoal')} <a href="#/goals">${t('dash.seeGoals')}</a>.</p>
      </div>`;
  }
  const progress = goalProgress(goal, week.workouts, week.volume);
  const target = goalTarget(goal);
  const progressHtml = progress === null
    ? `<p class="stat-note">${t('dash.target', { value: target })}</p>`
    : `
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-label="${t('dash.goalProgress')}">
        <div class="progress-bar" style="width: ${progress}%"></div>
      </div>
      <p class="stat-note">${t('dash.weekProgress', { done: formatNumber(goalCurrentValue(goal, week.workouts, week.volume)), value: target, percent: progress })}</p>`;
  return `
    <div class="card">
      <div class="card-head">
        <h2>${t('dash.activeGoal')}</h2>
        <span class="badge badge-primary">${t(`goalType.${goal.goal_type}`)}</span>
      </div>
      <p class="list-item-title">${escapeHtml(goal.title)}</p>
      ${progressHtml}
      ${goal.due_date ? `<p class="stat-note">${t('dash.due', { date: formatDate(goal.due_date) })}</p>` : ''}
    </div>`;
}

function renderRecentWorkouts(workouts) {
  if (workouts.length === 0) {
    return `<p class="empty">${t('dash.noWorkouts')}</p>`;
  }
  return `
    <ul class="list">
      ${workouts.map((workout) => `
        <li>
          <a class="list-item list-link" href="#/workouts/${workout.id}">
            <div class="list-item-main">
              <p class="list-item-title">${escapeHtml(workout.title)}</p>
              <p class="list-item-meta">${formatDate(workout.workout_date)} · ${tn('plural.sets', setCount(workout))}</p>
            </div>
            ${workout.plan ? `<span class="badge">${escapeHtml(workout.plan.name)}</span>` : ''}
          </a>
        </li>`).join('')}
    </ul>`;
}

export async function renderDashboard({ isCurrent }) {
  const [workouts, goals] = await Promise.all([fetchWorkouts(), fetchGoals()]);
  if (!isCurrent()) {
    return;
  }

  const thisWeek = workoutsInWeek(workouts);
  const setsThisWeek = thisWeek.reduce((sum, workout) => sum + setCount(workout), 0);
  const activeGoals = goals.filter((goal) => !goal.completed);
  const mainGoal = activeGoals.find((goal) => goal.goal_type !== 'custom') ?? activeGoals[0];
  const load = loadSummary(workouts);
  const weeks = weeklyWorkoutCounts(workouts, 4);

  setView(`
    <section>
      <div class="page-head">
        <div>
          <h1>${t('dash.hello', { name: escapeHtml(getDisplayName()) })}</h1>
          <p>${t('dash.summary')}</p>
        </div>
        <a class="btn" href="#/workouts/new">${t('wo.new')}</a>
      </div>

      <div class="grid grid-stats">
        <div class="card">
          <p class="stat-label">${t('dash.workoutsWeek')}</p>
          <p class="stat-value">${thisWeek.length}</p>
        </div>
        <div class="card">
          <p class="stat-label">${t('dash.setsWeek')}</p>
          <p class="stat-value">${setsThisWeek}</p>
        </div>
        <div class="card">
          <p class="stat-label">${t('dash.volumeWeek')}</p>
          <p class="stat-value">${formatNumber(load.current.volume)} <small>kg</small></p>
          <p class="stat-note">${loadNote(load)}</p>
        </div>
        <div class="card">
          <p class="stat-label">${t('dash.totalWorkouts')}</p>
          <p class="stat-value">${workouts.length}</p>
        </div>
        <div class="card">
          <p class="stat-label">${t('dash.activeGoals')}</p>
          <p class="stat-value">${activeGoals.length}</p>
        </div>
      </div>

      <div class="grid grid-two" style="margin-top: 1rem">
        ${renderGoalCard(mainGoal, load.current)}
        <div class="card">
          <div class="card-head">
            <h2>${t('dash.last4')}</h2>
            <a href="#/progress">${t('nav.progress')}</a>
          </div>
          ${renderWeekBars(weeks)}
        </div>
      </div>

      <div class="card" style="margin-top: 1rem">
        <div class="card-head">
          <h2>${t('dash.recent')}</h2>
          <a href="#/workouts">${t('common.all')}</a>
        </div>
        ${renderRecentWorkouts(workouts.slice(0, 5))}
      </div>
    </section>
  `);
}
