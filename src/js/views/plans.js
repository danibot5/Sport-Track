import { createPlan, deletePlan, fetchExercises, fetchPlan, fetchPlans, fetchTemplates, fetchWorkouts, updatePlan } from '../api.js';
import { workoutLoad } from '../stats.js';
import { translateError } from '../errors.js';
import { exerciseOptions, numberField, readRows, renumberRows, showRowErrors, uid } from '../formRows.js';
import { formatDate, formatNumber } from '../format.js';
import { steady, steadyN, t, tn } from '../i18n.js';
import { icon } from '../icons.js';
import { muscleCard, muscleFigure, musclesUsed } from '../muscles.js';
import { navigate } from '../router.js';
import { ask, escapeHtml, moreMenu, renderEmpty, setBusy, setFormAlert, setView, showFieldErrors, showToast, steadyText } from '../ui.js';
import { MAX_PLAN_ITEMS, validatePlan } from '../validation.js';
import { adminTabs } from './adminTabs.js';

// Незаписаните промени остават при смяна на езика.
let draft = null;

function describeTarget(item) {
  const parts = [`${item.target_sets} ×`];
  if (item.target_reps !== null) {
    parts.push(t('unit.reps', { n: item.target_reps }));
  }
  if (item.target_duration_minutes !== null) {
    parts.push(t('unit.minutes', { n: item.target_duration_minutes }));
  }
  if (item.target_weight_kg !== null) {
    parts.push(`@ ${formatNumber(item.target_weight_kg)} kg`);
  }
  return parts.join(' ');
}

function basePath(shared) {
  return shared ? 'admin/templates' : 'plans';
}

function renderPlanItems(plan) {
  return plan.plan_items.length === 0
    ? `<p class="empty">${t('plans.noItems')}</p>`
    : `<div class="plan-body">
        <ol class="plan-items">
          ${plan.plan_items.map((item) => `
            <li><strong>${escapeHtml(item.exercise?.name ?? '—')}</strong> <span class="list-item-meta">${describeTarget(item)}</span></li>`).join('')}
        </ol>
        ${muscleFigure(musclesUsed(plan.plan_items))}
      </div>`;
}

function renderTemplates(templates) {
  if (templates.length === 0) {
    return '';
  }
  return `
    <div class="page-head templates-head">
      <div>
        <h2>${t('plans.templates')}</h2>
        <p>${steady('plans.templatesText')}</p>
      </div>
    </div>
    <div class="grid grid-two">
      ${templates.map((template) => `
        <div class="card plan-card">
          <div class="card-head">
            <h2>${escapeHtml(template.name)}</h2>
            <span class="badge">${t('plans.template')}</span>
          </div>
          ${template.description ? `<p>${steadyText(template.description)}</p>` : ''}
          ${renderPlanItems(template)}
          <div class="item-actions card-actions">
            <button class="btn btn-small" type="button" data-copy="${template.id}">${t('plans.copyTemplate')}</button>
          </div>
        </div>`).join('')}
    </div>`;
}

async function renderPlanList(isCurrent, shared) {
  const base = basePath(shared);
  const [plans, templates] = await Promise.all(shared ? [fetchTemplates(), []] : [fetchPlans(), fetchTemplates()]);
  if (!isCurrent()) {
    return;
  }

  const content = plans.length === 0
    ? renderEmpty(t(shared ? 'admin.noTemplates' : 'plans.empty'), `<a class="btn" href="#/${base}/new">${steady(shared ? 'admin.newTemplate' : 'plans.new')}</a>`)
    : `
      <div class="grid grid-two">
        ${plans.map((plan) => `
          <article class="card plan-card">
            <div class="card-head">
              <h2><a href="#/${base}/${plan.id}${shared ? '/edit' : ''}">${steadyText(plan.name)}</a></h2>
              <span class="badge badge-primary">${steadyN('plural.exercises', plan.plan_items.length)}</span>
            </div>
            ${plan.description ? `<p>${steadyText(plan.description)}</p>` : ''}
            ${renderPlanItems(plan)}
            <div class="item-actions card-actions">
              ${plan.plan_items.length > 0 && !shared ? `<a class="btn btn-small" href="#/workouts/new/${plan.id}">${steady('plans.start')}</a>` : ''}
              ${plan.plan_items.length > 0 && !shared ? '' : `<a class="btn btn-ghost btn-small" href="#/${base}/${plan.id}/edit">${t('common.edit')}</a>`}
              ${moreMenu([
                ...(plan.plan_items.length > 0 && !shared ? [{ label: t('common.edit'), href: `#/${base}/${plan.id}/edit` }] : []),
                { label: t('common.delete'), attrs: `data-delete="${plan.id}" data-name="${escapeHtml(plan.name)}"`, danger: true }
              ])}
            </div>
          </article>`).join('')}
      </div>`;

  const main = setView(`
    <section>
      ${shared ? adminTabs('templates') : ''}
      <div class="page-head">
        <div>
          <h1>${t(shared ? 'admin.tab.templates' : 'nav.plans')}</h1>
          <p>${steady(shared ? 'admin.templatesText' : 'plans.subtitle')}</p>
        </div>
        <a class="btn" href="#/${base}/new">${t(shared ? 'admin.newTemplate' : 'plans.new')}</a>
      </div>
      ${content}
      ${renderTemplates(templates)}
    </section>
  `);

  const section = main.querySelector('section');
  section.addEventListener('click', async (event) => {
    const copy = event.target.closest('[data-copy]');
    if (copy) {
      const template = templates.find((item) => item.id === copy.dataset.copy);
      setBusy(copy, true);
      try {
        await createPlan({ name: template.name, description: template.description, items: itemsFromPlan(template) });
        showToast(t('plans.copied'), 'success');
        if (isCurrent()) {
          await renderPlanList(isCurrent, shared);
        }
      } catch (error) {
        setBusy(copy, false);
        showToast(translateError(error), 'error');
      }
      return;
    }
    const button = event.target.closest('[data-delete]');
    if (!button || !await ask(t(shared ? 'admin.confirmTemplate' : 'plans.confirmDelete', { name: button.dataset.name }))) {
      return;
    }
    setBusy(button, true, t('common.deleting'));
    try {
      await deletePlan(button.dataset.delete);
      showToast(t('plans.deleted'), 'success');
      button.closest('article').remove();
      if (!section.querySelector('article')) {
        await renderPlanList(isCurrent, shared);
      }
    } catch (error) {
      setBusy(button, false);
      showToast(translateError(error), 'error');
    }
  });
}

async function renderPlanDetail(id, isCurrent) {
  const [plan, workouts] = await Promise.all([fetchPlan(id), fetchWorkouts()]);
  if (!isCurrent()) {
    return;
  }
  if (!plan) {
    setView(`
      <section>
        <a class="back-link" href="#/plans">${icon('back')}${t('common.back')}</a>
        ${renderEmpty(t('plans.notFound'))}
      </section>`);
    return;
  }
  const done = workouts.filter((workout) => workout.plan_id === plan.id);
  const muscles = musclesUsed(plan.plan_items);

  setView(`
    <section>
      <a class="back-link" href="#/plans">${icon('back')}${t('plans.back')}</a>
      <div class="page-head">
        <div>
          <h1>${escapeHtml(plan.name)}</h1>
          ${plan.description ? `<p>${steadyText(plan.description)}</p>` : ''}
        </div>
        <div class="item-actions">
          ${plan.plan_items.length > 0 ? `<a class="btn" href="#/workouts/new/${plan.id}">${steady('plans.start')}</a>` : ''}
          <a class="btn btn-ghost" href="#/plans/${plan.id}/edit">${t('common.edit')}</a>
        </div>
      </div>
      <div class="detail-layout">
        <div class="detail-main">
          <div class="card">
            <div class="card-head">
              <h2>${t('nav.exercises')}</h2>
              <span class="badge badge-primary">${steadyN('plural.exercises', plan.plan_items.length)}</span>
            </div>
            ${plan.plan_items.length === 0
              ? `<p class="empty">${t('plans.noItems')}</p>`
              : `<div class="table-wrap">
                  <table>
                    <thead><tr><th scope="col">#</th><th scope="col">${t('wo.exercise')}</th><th scope="col">${t('plans.target')}</th></tr></thead>
                    <tbody>
                      ${plan.plan_items.map((item, index) => `<tr><td>${index + 1}</td><td>${item.exercise ? `<a href="#/exercises/${item.exercise.id}">${escapeHtml(item.exercise.name)}</a>` : '—'}</td><td>${describeTarget(item)}</td></tr>`).join('')}
                    </tbody>
                  </table>
                </div>`}
          </div>
          <div class="card">
            <div class="card-head">
              <h2>${t('plans.workouts')}</h2>
              <span class="badge">${tn('plural.workouts', done.length)}</span>
            </div>
            ${done.length === 0
              ? `<p class="empty">${t('plans.noWorkouts')}</p>`
              : `<ul class="list">
                  ${done.map((workout) => `
                    <li>
                      <a class="list-item list-link" href="#/workouts/${workout.id}">
                        <div class="list-item-main">
                          <p class="list-item-title">${steadyText(workout.title)}</p>
                          <p class="list-item-meta">${formatDate(workout.workout_date)}</p>
                        </div>
                        <span class="log-volume">${workoutLoad(workout)}</span>
                      </a>
                    </li>`).join('')}
                </ul>`}
          </div>
        </div>
        <aside class="detail-aside">
          ${muscleCard(muscles)}
        </aside>
      </div>
    </section>
  `);
}

function itemRow(item, exercises) {
  const selectId = uid('plan-exercise');
  return `
    <div class="row-editor-row" data-row>
      <span class="row-number" data-row-number aria-hidden="true"></span>
      <div class="field row-editor-wide">
        <label for="${selectId}">${t('wo.exercise')}</label>
        <select id="${selectId}" data-field="exerciseId">${exerciseOptions(exercises, item.exerciseId)}</select>
      </div>
      ${numberField({ field: 'targetSets', label: t('plans.targetSets'), value: item.targetSets ?? 3, min: '1' })}
      ${numberField({ field: 'targetReps', label: t('wo.reps'), value: item.targetReps, min: '1' })}
      ${numberField({ field: 'targetWeightKg', label: t('wo.weight'), value: item.targetWeightKg, step: '0.25' })}
      ${numberField({ field: 'targetDurationMinutes', label: t('wo.minutes'), value: item.targetDurationMinutes, min: '1' })}
      <button class="btn btn-ghost btn-small row-remove" type="button" data-remove-row>${icon('close')}</button>
      <p class="field-error row-error" data-row-error></p>
    </div>`;
}

function itemsFromPlan(plan) {
  return plan.plan_items.map((item) => ({
    exerciseId: item.exercise?.id ?? '',
    targetSets: item.target_sets,
    targetReps: item.target_reps ?? '',
    targetWeightKg: item.target_weight_kg ?? '',
    targetDurationMinutes: item.target_duration_minutes ?? ''
  }));
}

function readPlanForm(form, rows) {
  return {
    name: form.elements.name.value,
    description: form.elements.description.value,
    items: readRows(rows)
  };
}

async function renderPlanForm(planId, isCurrent, shared) {
  const key = window.location.hash;
  const base = basePath(shared);
  const [allExercises, plan] = await Promise.all([fetchExercises(), planId ? fetchPlan(planId) : null]);
  if (!isCurrent()) {
    return;
  }
  const exercises = shared ? allExercises.filter((exercise) => !exercise.user_id) : allExercises;
  if (planId && !plan) {
    setView(`
      <section>
        <a class="back-link" href="#/${base}">${icon('back')}${t('common.back')}</a>
        ${renderEmpty(t('plans.notFound'))}
      </section>
    `);
    return;
  }

  let values;
  if (draft?.key === key) {
    values = draft.values;
  } else if (plan) {
    values = { name: plan.name, description: plan.description ?? '', items: itemsFromPlan(plan) };
  } else {
    values = { name: '', description: '', items: [{}] };
  }
  draft = { key, values };

  const main = setView(`
    <section>
      <a class="back-link" href="#/${base}">${icon('back')}${t('common.back')}</a>
      <div class="page-head">
        <div>
          <h1>${shared ? t(plan ? 'admin.editTemplate' : 'admin.newTemplate') : t(plan ? 'plans.edit' : 'plans.new')}</h1>
          <p>${t('plans.formHint')}</p>
        </div>
      </div>
      <form class="form card" id="plan-form" novalidate>
        <div class="alert" role="alert"></div>
        <div class="field">
          <label for="plan-name">${t('plans.name')}</label>
          <input id="plan-name" name="name" type="text" maxlength="60" required value="${escapeHtml(values.name)}">
          <p class="field-error" data-error-for="name"></p>
        </div>
        <div class="field">
          <label for="plan-description">${t('plans.description')}</label>
          <textarea id="plan-description" name="description" rows="2" maxlength="500">${escapeHtml(values.description)}</textarea>
          <p class="field-error" data-error-for="description"></p>
        </div>

        <fieldset class="row-editor">
          <legend>${t('nav.exercises')}</legend>
          <p class="field-hint">${t('plans.itemsHint')}</p>
          <div id="plan-rows">${values.items.map((item) => itemRow(item, exercises)).join('')}</div>
          <p class="field-error" data-error-for="items"></p>
          <button class="btn btn-ghost btn-small" type="button" data-add-row>${t('plans.addItem')}</button>
        </fieldset>

        <div class="form-actions">
          <button class="btn" type="submit">${t(plan ? 'common.saveChanges' : shared ? 'admin.saveTemplate' : 'plans.save')}</button>
          <a class="btn btn-ghost" href="#/${base}">${t('common.cancel')}</a>
        </div>
      </form>
    </section>
  `);

  const form = main.querySelector('#plan-form');
  const rows = main.querySelector('#plan-rows');

  function refresh() {
    renumberRows(rows, 'plans.removeItem');
    draft = { key, values: readPlanForm(form, rows) };
  }

  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);

  main.querySelector('[data-add-row]').addEventListener('click', () => {
    if (rows.querySelectorAll('[data-row]').length >= MAX_PLAN_ITEMS) {
      showToast(t('val.itemsTooMany', { n: MAX_PLAN_ITEMS }), 'error');
      return;
    }
    rows.insertAdjacentHTML('beforeend', itemRow({}, exercises));
    refresh();
    rows.querySelector('[data-row]:last-child select')?.focus();
  });

  rows.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-remove-row]');
    if (remove) {
      remove.closest('[data-row]').remove();
      refresh();
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const current = readPlanForm(form, rows);
    const { valid, errors, itemErrors } = validatePlan(current);
    setFormAlert(form, '');
    showFieldErrors(form, errors);
    const firstRowError = showRowErrors(rows, itemErrors);
    if (!valid) {
      if (Object.keys(errors).length === 0) {
        firstRowError?.focus();
      }
      return;
    }
    const button = form.querySelector('button[type="submit"]');
    setBusy(button, true, t('common.saving'));
    try {
      if (plan) {
        await updatePlan(plan.id, current, plan.plan_items.map((item) => item.id));
      } else {
        await createPlan(current, shared ? null : undefined);
      }
      draft = null;
      showToast(shared ? t('admin.templateSaved') : t(plan ? 'plans.updated' : 'plans.created'), 'success');
      navigate(...base.split('/'));
    } catch (error) {
      setBusy(button, false);
      setFormAlert(form, translateError(error));
    }
  });

  refresh();
}

export async function renderPlans({ params, isCurrent, shared = false }) {
  const [first, second] = params;
  if (first === 'new') {
    await renderPlanForm(null, isCurrent, shared);
    return;
  }
  if (first && second === 'edit') {
    await renderPlanForm(first, isCurrent, shared);
    return;
  }
  draft = null;
  if (first && !shared) {
    await renderPlanDetail(first, isCurrent);
    return;
  }
  await renderPlanList(isCurrent, shared);
}
