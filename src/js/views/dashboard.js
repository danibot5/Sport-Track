import { fetchExercises, fetchGoals, fetchPlans, fetchWorkouts } from '../api.js';
import { loadSummary, muscleLevel, muscleLoad, weekStreak } from '../algorithm.js';
import { getDisplayName } from '../auth.js';
import { formatDate, formatNumber, formatWeekRange, formatWeekday } from '../format.js';
import { bothLangs, mentions, steady, t, tn } from '../i18n.js';
import { nextPlan, setCount, weekDays, weeklyTarget, workoutLoad } from '../stats.js';
import { muscleFigure, MUSCLES, musclesUsed } from '../muscles.js';
import { escapeHtml, setBusy, setView, showToast, steadyText } from '../ui.js';
import { translateError } from '../errors.js';
import { navigate } from '../router.js';
import { countUp, progressRing } from '../graphics.js';
import { icon } from '../icons.js';
import { algo } from '../algoInspector.js';
import { changeSteps, goalSteps, muscleSteps, streakSteps, volumeSteps } from '../algoExamples.js';
import { goalDue, goalStatus } from './goals.js';
import { logPlan } from './workouts.js';

function loadNote({ change, trend, previous, baseline }) {
  if (trend === 'none' && previous.volume > 0) {
    return steady('load.early', { previous: formatNumber(previous.volume) });
  }
  const arrow = trend === 'up' || trend === 'down' ? icon(trend) : '';
  return arrow + steady(`load.${trend}`, { percent: formatNumber(Math.abs(change ?? 0)), previous: formatNumber(baseline.volume) });
}

function renderDay(day, exercises) {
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
  const titles = day.workouts.map((workout) => `${workout.title} – ${workoutLoad(workout)}`).join('\n');
  return `<a class="${classes}" href="${href}" title="${escapeHtml(titles)}"${current}${algo('volume', volumeSteps({ workout_items: day.workouts.flatMap((workout) => workout.workout_items ?? []) }, exercises))}>${body}</a>`;
}

function renderMuscleCard(counts) {
  const levels = Object.fromEntries(MUSCLES.map((muscle) => [muscle, muscleLevel(counts[muscle] ?? 0)]));
  const missed = MUSCLES.filter((muscle) => !counts[muscle]);
  const trained = MUSCLES.length - missed.length;
  return `
    <div class="card muscle-week"${algo('muscleLoad', muscleSteps(counts))}>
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
  const { progress, text } = goalStatus(goal, week, workouts);
  return `
    <div class="card">
      <div class="card-head">
        <h2>${t('dash.activeGoal')}</h2>
        <a href="#/goals">${t('dash.seeGoals')}</a>
      </div>
      <div class="goal-ring-row">
        ${progressRing(progress, t('dash.goalProgress'), 88, algo('goalProgress', goalSteps(goal, week, workouts)))}
        <div>
          <p class="goal-title">${steadyText(goal.title)}</p>
          ${mentions(goal.title, bothLangs(`goalType.${goal.goal_type}`)) ? '' : `<span class="badge badge-primary">${t(`goalType.${goal.goal_type}`)}</span>`}
          <p class="stat-note">${text}</p>
          ${goal.due_date ? `<p class="stat-note">${goalDue(goal)}</p>` : ''}
        </div>
      </div>
    </div>`;
}

function renderPlansCard(plans) {
  const ready = plans.filter((plan) => plan.plan_items.length > 0).slice(0, 4);
  const body = ready.length === 0
    ? `<p class="empty">${t('dash.noPlans')}</p><div class="card-actions"><a class="btn btn-ghost btn-small" href="#/plans/new">${t('plans.new')}</a></div>`
    : ready.map((plan) => `
      <div class="plan-start">
        <div class="list-item-main">
          <a href="#/plans/${plan.id}">${steadyText(plan.name)}</a>
          <p class="list-item-meta">${tn('plural.exercises', plan.plan_items.length)}</p>
        </div>
        <a class="btn btn-ghost btn-small" href="#/workouts/new/${plan.id}">${steady('plans.start')}</a>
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

function renderToday(today, plans, workouts, previous) {
  const next = nextPlan(plans, workouts);
  if (!next && today.length === 0) {
    return '';
  }
  const done = today[0];
  const main = done
    ? `
      <h2 class="today-label">${t('today.done')}</h2>
      <p class="today-name"><a href="#/workouts/${done.id}">${steadyText(done.title)}</a></p>
      <p class="stat-note">${tn('plural.sets', setCount(done))}, ${workoutLoad(done)}</p>
      <p class="stat-note">${t('today.doneText')}</p>`
    : `
      <h2 class="today-label">${t('today.title')}</h2>
      <p class="today-name"><a href="#/plans/${next.plan.id}">${steadyText(next.plan.name)}</a></p>
      <p class="stat-note">${tn('plural.exercises', next.plan.plan_items.length)} · ${next.last ? t('today.last', { date: formatDate(next.last) }) : t('today.never')}</p>
      <p class="stat-note">${steady('today.why')}</p>
      <div class="card-actions">
        <a class="btn" href="#/workouts/new/${next.plan.id}">${steady('plans.start')}</a>
        <button class="btn btn-ghost" type="button" data-log-plan="${next.plan.id}" title="${t('today.logTitle')}">${icon('check')}${steady('today.logIt')}</button>
      </div>`;
  const muscles = done ? musclesUsed(done.workout_items) : musclesUsed(next.plan.plan_items);
  return `
    <div class="card today-card">
      <div class="today-main">${main}</div>
      <div class="today-figure">${muscleFigure(muscles)}</div>
      <div class="today-week">
        <h3>${steady('today.lastWeek')}</h3>
        <ul>
          <li>${tn('plural.workouts', previous.workouts)}</li>
          <li>${formatNumber(previous.volume)} kg</li>
          <li>${tn('plural.sets', previous.sets)}</li>
        </ul>
      </div>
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
              <p class="list-item-title">${steadyText(workout.title)}</p>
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
  const target = weeklyTarget(goals);
  const streak = weekStreak(workouts, target);
  const counts = muscleLoad(workouts, Object.fromEntries(exercises.map((exercise) => [exercise.id, exercise.muscles ?? []])));

  const main = setView(`
    <section>
      <div class="page-head">
        <div>
          <h1>${t('dash.hello', { name: escapeHtml(getDisplayName()) })}</h1>
          <p>${formatWeekRange(days[0].date, days[6].date)}</p>
        </div>
      </div>

      ${renderStart(workouts, plans, goals)}

      ${renderToday(days.find((day) => day.isToday)?.workouts ?? [], plans, workouts, load.previous)}

      <div class="card week-card">
        <div class="card-head">
          <h2>${t('dash.week')}</h2>
          <a href="#/progress">${t('nav.progress')}</a>
        </div>
        <div class="week-strip">${days.map((day) => renderDay(day, exercises)).join('')}</div>
        <div class="scoreboard">
          <a class="score" href="#/workouts"${algo('streak', streakSteps(workouts, target, streak))}>
            <span class="score-label">${steady('dash.workoutsWeek')}</span>
            <span class="score-value" data-count="${load.current.workouts}">${load.current.workouts}</span>
            <span class="score-note${streak > 0 ? ' is-streak' : ''}">${steady('dash.streakNote', { n: streak })}</span>
          </a>
          <a class="score" href="#/progress"${algo('weeklyLoad', changeSteps(load))}>
            <span class="score-label">${steady('dash.volumeWeek')}</span>
            <span class="score-value" data-count="${load.current.volume}">${formatNumber(load.current.volume)} <small>kg</small></span>
            <span class="score-note">${loadNote(load)}</span>
          </a>
          <a class="score" href="#/progress">
            <span class="score-label">${steady('dash.setsWeek')}</span>
            <span class="score-value" data-count="${load.current.sets}">${load.current.sets}</span>
            <span class="score-note">${steady('dash.minutesNote', { n: formatNumber(load.current.minutes) })}</span>
          </a>
          <a class="score" href="#/goals">
            <span class="score-label">${steady('dash.activeGoals')}</span>
            <span class="score-value" data-count="${activeGoals.length}">${activeGoals.length}</span>
            <span class="score-note">${steady('dash.doneNote', { n: goals.length - activeGoals.length })}</span>
          </a>
        </div>
        <details class="explain">
          <summary>${t('explain.numbers')}</summary>
          <p>${steady('dash.explain')}</p>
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
  countUp(main, formatNumber);
  main.querySelector('[data-log-plan]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const plan = plans.find((item) => item.id === button.dataset.logPlan);
    setBusy(button, true, t('common.saving'));
    try {
      const saved = await logPlan(plan, { exercises, history: workouts, goals });
      if (!saved) {
        navigate('workouts', 'new', plan.id);
        return;
      }
      showToast(t('today.logged', { name: plan.name }), 'success');
      if (isCurrent()) {
        await renderDashboard({ isCurrent });
      }
    } catch (error) {
      setBusy(button, false);
      showToast(translateError(error), 'error');
    }
  });
}
