import { fetchExercises, fetchGoals, fetchPlans, fetchWorkouts } from '../api.js';
import { loadSummary, muscleLevel, muscleLoad, weekStreak } from '../algorithm.js';
import { getDisplayName } from '../auth.js';
import { formatDate, formatNumber, formatWeekRange, formatWeekday } from '../format.js';
import { t, tn } from '../i18n.js';
import { bestWeightFor, goalCurrentValue, goalProgress, setCount, weekDays, workoutLoad } from '../stats.js';
import { muscleFigure, MUSCLES } from '../muscles.js';
import { escapeHtml, setView } from '../ui.js';
import { goalTarget } from './goals.js';

function loadNote({ change, trend, previous }) {
  return t(`load.${trend}`, { percent: formatNumber(Math.abs(change ?? 0)), previous: formatNumber(previous.volume) });
}

function renderDay(day) {
  const count = day.workouts.length;
  let load = '';
  if (count > 1) {
    load = tn('plural.workouts', count);
  } else if (count === 1) {
    load = workoutLoad(day.workouts[0]);
  }
  const classes = ['day', count ? 'has-workout' : '', day.isToday ? 'is-today' : ''].filter(Boolean).join(' ');
  const current = day.isToday ? ' aria-current="date"' : '';
  const body = `
    <span class="day-name">${formatWeekday(day.date)}</span>
    <span class="day-num">${day.date.getDate()}</span>
    ${load ? `<span class="day-load">${load}</span>` : ''}`;
  if (count === 0) {
    return `<div class="${classes}"${current}>${body}</div>`;
  }
  const href = count === 1 ? `#/workouts/${day.workouts[0].id}` : '#/workouts';
  return `<a class="${classes}" href="${href}"${current}>${body}</a>`;
}

function renderMuscleCard(counts) {
  const levels = Object.fromEntries(MUSCLES.map((muscle) => [muscle, muscleLevel(counts[muscle] ?? 0)]));
  const missed = MUSCLES.filter((muscle) => !counts[muscle]);
  const trained = MUSCLES.length - missed.length;
  return `
    <div class="card muscle-week">
      <div class="card-head"><h2>${t('dash.muscles')}</h2></div>
      <div class="muscle-week-body">
        ${muscleFigure([], levels)}
        <div>
          <ul class="level-legend">
            ${[1, 2, 3].map((level) => `<li><span class="swatch" data-level="${level}"></span>${t(`dash.level${level}`)}</li>`).join('')}
          </ul>
          ${trained === 0
            ? `<p class="empty">${t('dash.noMuscles')}</p>`
            : missed.length === 0
              ? `<p class="stat-note">${t('dash.allMuscles')}</p>`
              : `<p class="stat-note">${t('dash.missed')}</p><ul class="muscle-list muscle-list-muted">${missed.map((muscle) => `<li>${t(`muscle.${muscle}`)}</li>`).join('')}</ul>`}
        </div>
      </div>
    </div>`;
}

function renderGoalCard(goal, week, workouts) {
  if (!goal) {
    return `
      <div class="card">
        <div class="card-head"><h2>${t('dash.activeGoal')}</h2></div>
        <p class="empty">${t('dash.noGoal')}</p>
        <div class="card-actions"><a class="btn btn-ghost btn-small" href="#/goals">${t('goals.new')}</a></div>
      </div>`;
  }
  const best = bestWeightFor(goal, workouts);
  const progress = goalProgress(goal, week.workouts, week.volume, best);
  const target = goalTarget(goal);
  const progressHtml = progress === null
    ? `<p class="stat-note">${t('dash.target', { value: target })}</p>`
    : `
      <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}" aria-label="${t('dash.goalProgress')}">
        <div class="progress-bar" style="width: ${progress}%"></div>
      </div>
      <p class="stat-note">${t(goal.goal_type === 'exercise_weight' ? 'goals.recordProgress' : 'dash.weekProgress', { done: formatNumber(goalCurrentValue(goal, week.workouts, week.volume, best)), value: target, percent: progress })}</p>`;
  return `
    <div class="card">
      <div class="card-head">
        <h2>${t('dash.activeGoal')}</h2>
        <a href="#/goals">${t('dash.seeGoals')}</a>
      </div>
      <p class="goal-title">${escapeHtml(goal.title)}</p>
      <span class="badge badge-primary">${t(`goalType.${goal.goal_type}`)}</span>
      ${progressHtml}
      ${goal.due_date ? `<p class="stat-note">${t('dash.due', { date: formatDate(goal.due_date) })}</p>` : ''}
    </div>`;
}

function renderPlansCard(plans) {
  const ready = plans.filter((plan) => plan.plan_items.length > 0).slice(0, 4);
  const body = ready.length === 0
    ? `<p class="empty">${t('dash.noPlans')}</p><div class="card-actions"><a class="btn btn-ghost btn-small" href="#/plans/new">${t('plans.new')}</a></div>`
    : ready.map((plan) => `
      <div class="plan-start">
        <div class="list-item-main">
          <a href="#/plans/${plan.id}">${escapeHtml(plan.name)}</a>
          <p class="list-item-meta">${tn('plural.exercises', plan.plan_items.length)}</p>
        </div>
        <a class="btn btn-small" href="#/workouts/new/${plan.id}">${t('plans.start')}</a>
      </div>`).join('');
  return `
    <div class="card">
      <div class="card-head">
        <h2>${t('dash.plans')}</h2>
        <a href="#/plans">${t('common.all')}</a>
      </div>
      ${body}
    </div>`;
}

function renderStart(workouts, plans, goals) {
  const steps = [
    { done: workouts.length > 0, href: '#/workouts/new', title: t('start.workout'), text: t('start.workoutText') },
    { done: plans.some((plan) => plan.plan_items.length > 0), href: '#/plans/new', title: t('start.plan'), text: t('start.planText') },
    { done: goals.length > 0, href: '#/goals', title: t('start.goal'), text: t('start.goalText') }
  ];
  const done = steps.filter((step) => step.done).length;
  if (done === steps.length) {
    return '';
  }
  return `
    <div class="card start-card">
      <div class="card-head">
        <h2>${t('start.title')}</h2>
        <span class="badge badge-primary">${t('start.count', { done, total: steps.length })}</span>
      </div>
      <p class="stat-note">${t('start.intro')}</p>
      <ol class="start-steps">
        ${steps.map((step) => `
          <li class="${step.done ? 'is-done' : ''}">
            <a href="${step.href}">
              <span class="start-title">${step.title}</span>
              <span class="start-text">${step.text}</span>
            </a>
          </li>`).join('')}
      </ol>
    </div>`;
}

function renderRecentWorkouts(workouts) {
  if (workouts.length === 0) {
    return `
      <p class="empty">${t('dash.noWorkouts')}</p>
      <div class="card-actions"><a class="btn btn-small" href="#/workouts/new">${t('wo.new')}</a></div>`;
  }
  return `
    <ul class="list">
      ${workouts.map((workout) => `
        <li>
          <a class="list-item list-link" href="#/workouts/${workout.id}">
            <div class="list-item-main">
              <p class="list-item-title">${escapeHtml(workout.title)}</p>
              <p class="list-item-meta">${formatDate(workout.workout_date)}, ${tn('plural.sets', setCount(workout))}</p>
            </div>
            <span class="log-volume">${workoutLoad(workout)}</span>
          </a>
        </li>`).join('')}
    </ul>`;
}

export async function renderDashboard({ isCurrent }) {
  const [workouts, goals, plans, exercises] = await Promise.all([fetchWorkouts(), fetchGoals(), fetchPlans(), fetchExercises()]);
  if (!isCurrent()) {
    return;
  }

  const days = weekDays(workouts);
  const load = loadSummary(workouts);
  const activeGoals = goals.filter((goal) => !goal.completed);
  const mainGoal = activeGoals.find((goal) => goal.goal_type !== 'custom') ?? activeGoals[0];
  const weeklyGoal = activeGoals.find((goal) => goal.goal_type === 'workouts_per_week');
  const streak = weekStreak(workouts, weeklyGoal?.target_value ?? 1);
  const counts = muscleLoad(workouts, Object.fromEntries(exercises.map((exercise) => [exercise.id, exercise.muscles ?? []])));

  setView(`
    <section>
      <div class="page-head">
        <div>
          <h1>${t('dash.hello', { name: escapeHtml(getDisplayName()) })}</h1>
          <p>${formatWeekRange(days[0].date, days[6].date)}</p>
        </div>
        <a class="btn" href="#/workouts/new">${t('wo.new')}</a>
      </div>

      ${renderStart(workouts, plans, goals)}

      <div class="card week-card">
        <div class="card-head">
          <h2>${t('dash.week')}</h2>
          <a href="#/progress">${t('nav.progress')}</a>
        </div>
        <div class="week-strip">${days.map(renderDay).join('')}</div>
        <div class="scoreboard">
          <a class="score" href="#/workouts">
            <span class="score-label">${t('dash.workoutsWeek')}</span>
            <span class="score-value">${load.current.workouts}</span>
            <span class="score-note">${t('dash.streakNote', { n: streak })}</span>
          </a>
          <a class="score" href="#/progress">
            <span class="score-label">${t('dash.volumeWeek')}</span>
            <span class="score-value">${formatNumber(load.current.volume)} <small>kg</small></span>
            <span class="score-note">${loadNote(load)}</span>
          </a>
          <a class="score" href="#/progress">
            <span class="score-label">${t('dash.setsWeek')}</span>
            <span class="score-value">${load.current.sets}</span>
            <span class="score-note">${t('dash.minutesNote', { n: formatNumber(load.current.minutes) })}</span>
          </a>
          <a class="score" href="#/goals">
            <span class="score-label">${t('dash.activeGoals')}</span>
            <span class="score-value">${activeGoals.length}</span>
            <span class="score-note">${t('dash.doneNote', { n: goals.length - activeGoals.length })}</span>
          </a>
        </div>
        <details class="explain">
          <summary>${t('explain.numbers')}</summary>
          <p>${t('dash.explain')}</p>
        </details>
      </div>

      <div class="dash-grid">
        <div class="dash-side">
          <div class="card">
            <div class="card-head">
              <h2>${t('dash.recent')}</h2>
              <a href="#/workouts">${t('common.all')}</a>
            </div>
            ${renderRecentWorkouts(workouts.slice(0, 5))}
          </div>
          ${renderMuscleCard(counts)}
        </div>
        <div class="dash-side">
          ${renderGoalCard(mainGoal, load.current, workouts)}
          ${renderPlansCard(plans)}
        </div>
      </div>
    </section>
  `);
}
