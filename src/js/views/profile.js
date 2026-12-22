import { deleteBodyWeight, fetchBodyWeights, fetchExercises, fetchWorkouts, saveBodyWeight, updateProfile } from '../api.js';
import { changePassword, getDisplayName, loadProfile } from '../auth.js';
import { translateError } from '../errors.js';
import { downloadText, workoutsCsv } from '../export.js';
import { figureSwitch } from '../figure.js';
import { formatDate, formatNumber, formatShortDate, toIsoDate } from '../format.js';
import { t, steady } from '../i18n.js';
import { muscleFigure } from '../muscles.js';
import { initPasswordFields, passwordField } from '../passwordField.js';
import { ask, escapeHtml, setBusy, setFormAlert, setView, showFieldErrors, showToast, showUserName } from '../ui.js';
import { validateBodyWeight, validatePasswordChange, validateProfile } from '../validation.js';

function renderWeights(weights) {
  if (weights.length === 0) {
    return `<p class="empty">${t('profile.noWeights')}</p>`;
  }
  return `
    <div class="chart-box chart-box-small"><canvas id="weight-chart" role="img" aria-label="${t('profile.weightTitle')}"></canvas></div>
    <ul class="list">
      ${[...weights].reverse().slice(0, 8).map((entry) => `
        <li class="list-item">
          <div class="list-item-main">
            <p class="list-item-title">${formatNumber(entry.weight_kg)} kg</p>
            <p class="list-item-meta">${formatDate(entry.measured_on)}</p>
          </div>
          <button class="btn btn-danger btn-small" type="button" data-delete-weight="${entry.id}">${t('common.delete')}</button>
        </li>`).join('')}
    </ul>`;
}

async function drawWeights(main, weights) {
  const canvas = main.querySelector('#weight-chart');
  if (!canvas) {
    return;
  }
  const { drawChart } = await import('../charts.js');
  if (canvas.isConnected) {
    drawChart(canvas, {
      type: 'line',
      labels: weights.map((entry) => formatShortDate(entry.measured_on)),
      values: weights.map((entry) => Number(entry.weight_kg)),
      unit: 'kg'
    });
  }
}

export async function renderProfile({ isCurrent }) {
  let weights = await fetchBodyWeights();
  if (!isCurrent()) {
    return;
  }

  const main = setView(`
    <section>
      <div class="page-head">
        <div>
          <h1>${t('nav.profile')}</h1>
          <p>${steady('profile.subtitle')}</p>
        </div>
      </div>

      <div class="grid grid-two">
        <div class="dash-side">
          <div class="card">
            <div class="card-head"><h2>${t('profile.nameTitle')}</h2></div>
            <form class="form" id="profile-form" novalidate>
              <div class="alert" role="alert"></div>
              <div class="field">
                <label for="profile-name">${t('register.name')}</label>
                <input id="profile-name" name="displayName" type="text" maxlength="50" required value="${escapeHtml(getDisplayName())}">
                <p class="field-error" data-error-for="displayName"></p>
              </div>
              <div class="form-actions">
                <button class="btn" type="submit">${t('common.saveChanges')}</button>
              </div>
            </form>
          </div>

          <div class="card figure-card">
            <div>
              <div class="card-head"><h2>${t('figure.title')}</h2></div>
              <p class="stat-note">${steady('figure.text')}</p>
              ${figureSwitch()}
            </div>
            ${muscleFigure()}
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h2>${t('profile.passwordTitle')}</h2></div>
          <form class="form" id="password-form" novalidate>
            <div class="alert" role="alert"></div>
            <div class="field">
              <label for="password-current">${t('profile.currentPassword')}</label>
              ${passwordField('password-current', 'currentPassword', 'autocomplete="current-password"')}
              <p class="field-error" data-error-for="currentPassword"></p>
            </div>
            <div class="field">
              <label for="password-new">${t('profile.newPassword')}</label>
              ${passwordField('password-new', 'newPassword', 'autocomplete="new-password" aria-describedby="password-new-hint"')}
              <p class="field-hint" id="password-new-hint">${t('register.passwordHint')}</p>
              <p class="field-error" data-error-for="newPassword"></p>
            </div>
            <div class="field">
              <label for="password-confirm">${t('profile.confirmPassword')}</label>
              ${passwordField('password-confirm', 'confirmPassword', 'autocomplete="new-password"')}
              <p class="field-error" data-error-for="confirmPassword"></p>
            </div>
            <div class="form-actions">
              <button class="btn" type="submit">${t('profile.changePassword')}</button>
            </div>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h2>${t('profile.weightTitle')}</h2></div>
        <form class="form weight-form" id="weight-form" novalidate>
          <div class="alert" role="alert"></div>
          <div class="field">
            <label for="weight-date">${t('wo.date')}</label>
            <input id="weight-date" name="measuredOn" type="date" required min="2000-01-01" max="${toIsoDate(new Date())}" value="${toIsoDate(new Date())}">
            <p class="field-error" data-error-for="measuredOn"></p>
          </div>
          <div class="field">
            <label for="weight-kg">${t('profile.weight')}</label>
            <input id="weight-kg" name="weightKg" type="number" inputmode="decimal" min="20" max="400" step="0.1" required>
            <p class="field-error" data-error-for="weightKg"></p>
          </div>
          <div class="form-actions">
            <button class="btn" type="submit">${t('profile.saveWeight')}</button>
          </div>
        </form>
        <p class="field-hint">${t('profile.weightHint')}</p>
        <div id="weight-list">${renderWeights(weights)}</div>
      </div>

      <div class="card">
        <div class="card-head"><h2>${t('profile.exportTitle')}</h2></div>
        <p class="stat-note">${t('profile.exportText')}</p>
        <div class="card-actions">
          <button class="btn btn-ghost" type="button" data-export>${t('profile.export')}</button>
        </div>
      </div>
    </section>
  `);

  const list = main.querySelector('#weight-list');
  async function refreshWeights() {
    weights = await fetchBodyWeights();
    list.innerHTML = renderWeights(weights);
    await drawWeights(main, weights);
  }

  const profileForm = main.querySelector('#profile-form');
  profileForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = { displayName: profileForm.elements.displayName.value };
    const { valid, errors } = validateProfile(values);
    showFieldErrors(profileForm, errors);
    setFormAlert(profileForm, '');
    if (!valid) {
      return;
    }
    const button = profileForm.querySelector('button[type="submit"]');
    setBusy(button, true, t('common.saving'));
    try {
      await updateProfile(values.displayName);
      await loadProfile();
      showUserName(getDisplayName());
      showToast(t('profile.saved'), 'success');
    } catch (error) {
      setFormAlert(profileForm, translateError(error));
    }
    setBusy(button, false);
  });

  const passwordForm = main.querySelector('#password-form');
  initPasswordFields(passwordForm);
  passwordForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = {
      currentPassword: passwordForm.elements.currentPassword.value,
      newPassword: passwordForm.elements.newPassword.value,
      confirmPassword: passwordForm.elements.confirmPassword.value
    };
    const { valid, errors } = validatePasswordChange(values);
    showFieldErrors(passwordForm, errors);
    setFormAlert(passwordForm, '');
    if (!valid) {
      return;
    }
    const button = passwordForm.querySelector('button[type="submit"]');
    setBusy(button, true, t('profile.passwordBusy'));
    try {
      await changePassword(values.currentPassword, values.newPassword);
      passwordForm.reset();
      showToast(t('profile.passwordChanged'), 'success');
    } catch (error) {
      setFormAlert(passwordForm, translateError(error));
    }
    setBusy(button, false);
  });

  const weightForm = main.querySelector('#weight-form');
  weightForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = { measuredOn: weightForm.elements.measuredOn.value, weightKg: weightForm.elements.weightKg.value };
    const { valid, errors } = validateBodyWeight(values);
    showFieldErrors(weightForm, errors);
    setFormAlert(weightForm, '');
    if (!valid) {
      return;
    }
    const button = weightForm.querySelector('button[type="submit"]');
    setBusy(button, true, t('common.saving'));
    try {
      await saveBodyWeight(values);
      weightForm.elements.weightKg.value = '';
      showToast(t('profile.weightSaved'), 'success');
      await refreshWeights();
    } catch (error) {
      setFormAlert(weightForm, translateError(error));
    }
    setBusy(button, false);
  });

  list.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-delete-weight]');
    if (!button || !await ask(t('profile.confirmDelete'))) {
      return;
    }
    setBusy(button, true, t('common.deleting'));
    try {
      await deleteBodyWeight(button.dataset.deleteWeight);
      showToast(t('profile.weightDeleted'), 'success');
      await refreshWeights();
    } catch (error) {
      setBusy(button, false);
      showToast(translateError(error), 'error');
    }
  });

  main.querySelector('[data-export]').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    setBusy(button, true);
    try {
      const [workouts, exercises] = await Promise.all([fetchWorkouts(), fetchExercises()]);
      downloadText(`sporttrack-${toIsoDate(new Date())}.csv`, workoutsCsv(workouts, exercises));
    } catch (error) {
      showToast(translateError(error), 'error');
    }
    setBusy(button, false);
  });

  await drawWeights(main, weights);
}
