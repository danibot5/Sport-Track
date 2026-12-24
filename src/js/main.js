import { isConfigured, supabase } from './supabaseClient.js';
import { getDisplayName, getProfile, getUser, loadProfile, loadSession, setSessionUser, signOut } from './auth.js';
import { navigate, resolveRoute } from './router.js';
import { initMenus, renderErrorPage, setView, showLoading, showToast, showUserName, switches } from './ui.js';
import { keepShape } from './shape.js';
import { needsReload, translateError } from './errors.js';
import { GLIDE_TIME, initSwitchDrag, select } from './glide.js';
import { getLang, setLang, t, translate, tx } from './i18n.js';
import { initActivity, refreshActivity } from './activity.js';
import { initFigure } from './figure.js';
import { crossFade, initTheme, setTheme } from './theme.js';
import { allowAlgorithms, initAlgorithms } from './algoInspector.js';
import { renderLogin } from './views/login.js';
import { renderRegister } from './views/register.js';
import { renderDashboard } from './views/dashboard.js';
import { renderExercises } from './views/exercises.js';
import { renderWorkouts } from './views/workouts.js';
import { renderPlans } from './views/plans.js';
import { renderGoals } from './views/goals.js';
import { renderProgress } from './views/progress.js';
import { renderProfile } from './views/profile.js';
import { renderAlgorithms } from './views/algorithms.js';
import { renderAdmin } from './views/admin.js';
import { slideTabs } from './views/adminTabs.js';
import { renderSetupNotice } from './views/setup.js';

const ROUTES = {
  login: renderLogin,
  register: renderRegister,
  dashboard: renderDashboard,
  workouts: renderWorkouts,
  plans: renderPlans,
  exercises: renderExercises,
  goals: renderGoals,
  progress: renderProgress,
  profile: renderProfile,
  algorithms: renderAlgorithms,
  admin: renderAdmin
};

const header = document.getElementById('app-header');
const nav = document.getElementById('main-nav');
const menuToggle = document.getElementById('menu-toggle');
const logoutButton = document.getElementById('logout-btn');

let renderToken = 0;
let currentRoute = 'login';

function updateTitle() {
  document.title = `${t(`nav.${currentRoute}`)} · SportTrack`;
}

function updateChrome(routeName, params = []) {
  const loggedIn = Boolean(getUser());
  header.hidden = !loggedIn;
  showUserName(getDisplayName());
  const admin = getProfile()?.role === 'admin';
  nav.querySelector('[data-route="admin"]').hidden = !admin;
  nav.querySelector('[data-route="algorithms"]').hidden = !admin;
  allowAlgorithms(admin);
  const links = [...nav.querySelectorAll('a[data-route], .nav-user-link')];
  const active = links.find((link) => link.hash === `#/${routeName}`);
  const mark = (link, on) => (on ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current'));
  const moved = select(links, active, mark);
  const tabs = [...header.querySelectorAll('.tab-bar a[data-route], .tab-bar .tab-new'), menuToggle];
  const tab = routeName === 'workouts' && params[0] === 'new' ? tabs.find((item) => item.classList.contains('tab-new')) : tabs.find((item) => item.hash === `#/${routeName}`);
  select(tabs, tab ?? menuToggle, mark);
  setTimeout(closeMenu, moved ? GLIDE_TIME * 0.7 : 0);
}

function closeMenu() {
  nav.classList.remove('is-open');
  menuToggle.setAttribute('aria-expanded', 'false');
}

async function router(quiet = false) {
  const route = resolveRoute(window.location.hash, Boolean(getUser()), Object.keys(ROUTES));
  if (route.redirect) {
    window.location.replace(`#/${route.name}`);
    return;
  }
  const token = ++renderToken;
  const render = ROUTES[route.name];
  currentRoute = route.name;
  updateTitle();
  updateChrome(route.name, route.params);
  const { scrollY } = window;
  if (!quiet) {
    showLoading(route.params.length ? 'list' : route.name);
  }
  try {
    await render({ params: route.params, isCurrent: () => token === renderToken });
  } catch (error) {
    if (token === renderToken) {
      const main = setView(renderErrorPage(translateError(error)));
      main.querySelector('[data-retry]')?.addEventListener('click', () => (needsReload(error) && navigator.onLine ? window.location.reload() : router()));
    }
  }
  if (token === renderToken && !document.querySelector('.celebrate')) {
    document.getElementById('main').focus({ preventScroll: true });
  }
  if (token === renderToken) {
    if (quiet) {
      window.scrollTo({ top: scrollY, behavior: 'instant' });
    }
    slideTabs();
    refreshActivity();
  }
}

function bindChrome() {
  menuToggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    menuToggle.setAttribute('aria-expanded', String(open));
  });

  document.addEventListener('click', (event) => {
    if (nav.classList.contains('is-open') && !nav.contains(event.target) && !menuToggle.contains(event.target)) {
      closeMenu();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      closeMenu();
      menuToggle.focus();
    }
  });

  logoutButton.addEventListener('click', async () => {
    try {
      await signOut();
      showToast(t('nav.loggedOut'));
    } catch (error) {
      showToast(translateError(error), 'error');
    }
    navigate('login');
  });

  window.addEventListener('hashchange', () => router());
  window.addEventListener('pagehide', () => keepShape(document.getElementById('main')));
}

function bindErrorHandlers() {
  window.addEventListener('offline', () => showToast(t('err.offline'), 'error'));
  window.addEventListener('online', () => showToast(t('common.online'), 'success'));
  // Неуловена грешка не трябва да оставя бял екран – показваме съобщение.
  window.addEventListener('unhandledrejection', (event) => {
    showToast(translateError(event.reason), 'error');
  });
  window.addEventListener('error', (event) => {
    showToast(translateError(event.error ?? event.message), 'error');
  });
}

function readForms() {
  return [...document.querySelectorAll('#main form[id]')].map((form) => [
    form.id,
    [...form.elements].filter((field) => field.name).map((field) => [field.name, field.type === 'checkbox' ? field.checked : field.value])
  ]);
}

function restoreForms(saved) {
  saved.forEach(([id, fields]) => {
    const form = document.getElementById(id);
    fields.forEach(([name, value]) => {
      const field = form?.elements[name];
      if (field?.type === 'checkbox') {
        field.checked = value;
      } else if (field) {
        field.value = tx(value);
      }
    });
  });
}

async function switchLanguage(lang) {
  if (lang === getLang()) {
    return;
  }
  document.querySelectorAll('[data-lang-pick]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.langPick === lang));
  });
  const swap = async () => {
    const forms = readForms();
    setLang(lang);
    if (isConfigured) {
      await router(true);
    } else {
      renderSetupNotice();
    }
    translate();
    restoreForms(forms);
  };
  const transition = crossFade(swap);
  await (transition ? transition.updateCallbackDone : swap());
}

async function start() {
  setLang(getLang());
  document.getElementById('nav-switches').innerHTML = switches();
  translate();
  initTheme();
  initFigure();
  initSwitchDrag();
  initAlgorithms();
  initMenus();
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((error) => console.warn('SW', error));
  import('./figure3d.js').catch((error) => {
    console.warn('3D', error);
    document.documentElement.classList.add('no-3d');
  });
  bindErrorHandlers();
  document.addEventListener('click', (event) => {
    const { langPick, themePick } = event.target.closest('[data-lang-pick], [data-theme-pick]')?.dataset ?? {};
    if (langPick) {
      switchLanguage(langPick);
    }
    if (themePick) {
      setTheme(themePick);
    }
  });

  if (!isConfigured) {
    renderSetupNotice();
    return;
  }

  try {
    await loadSession();
  } catch (error) {
    showToast(translateError(error), 'error');
  }

  supabase.auth.onAuthStateChange((event, session) => {
    const previousUserId = getUser()?.id;
    setSessionUser(session?.user ?? null);
    if (event === 'SIGNED_OUT' || (event === 'SIGNED_IN' && previousUserId !== session?.user?.id)) {
      setTimeout(async () => {
        await loadProfile().catch(() => null);
        router();
      }, 0);
    }
  });

  bindChrome();
  initActivity();
  router();
}

start();
