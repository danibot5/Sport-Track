import { BarController, BarElement, CategoryScale, Chart, LineController, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';
import { formatNumber } from './format.js';
import { getLocale } from './i18n.js';

Chart.register(BarController, BarElement, CategoryScale, LineController, LineElement, LinearScale, PointElement, Tooltip);

const active = new Map();

function themeColors() {
  const styles = getComputedStyle(document.documentElement);
  const read = (name) => styles.getPropertyValue(name).trim();
  return { primary: read('--color-primary'), soft: read('--color-primary-soft'), muted: read('--color-muted'), border: read('--color-border'), font: read('--font') };
}

function buildConfig({ type, labels, values, unit }) {
  const colors = themeColors();
  const ticks = { color: colors.muted, font: { family: colors.font } };
  return {
    type,
    data: {
      labels,
      datasets: [{
        data: values,
        borderColor: colors.primary,
        backgroundColor: type === 'bar' ? colors.primary : colors.soft,
        pointBackgroundColor: colors.primary,
        borderWidth: 2,
        borderRadius: 6,
        tension: 0.25,
        fill: type === 'line',
        pointRadius: 3
      }]
    },
    options: {
      locale: getLocale(),
      responsive: true,
      maintainAspectRatio: false,
      animation: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? false : { duration: 400 },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (item) => `${formatNumber(item.parsed.y)} ${unit}` } }
      },
      scales: {
        x: { grid: { display: false }, ticks },
        y: { beginAtZero: type === 'bar', grace: '10%', ticks: { ...ticks, precision: 0 }, grid: { color: colors.border } }
      }
    }
  };
}

function redraw(chart, input) {
  const canvas = chart.canvas;
  chart.destroy();
  active.delete(chart);
  active.set(new Chart(canvas.getContext('2d'), buildConfig(input)), input);
}

new MutationObserver(() => {
  [...active.entries()].forEach(([chart, input]) => redraw(chart, input));
}).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

export function drawChart(canvas, input) {
  [...active.keys()].forEach((chart) => {
    if (!chart.canvas?.isConnected) {
      chart.destroy();
      active.delete(chart);
    }
  });
  const context = canvas?.getContext?.('2d');
  if (!context) {
    return null;
  }
  const chart = new Chart(context, buildConfig(input));
  active.set(chart, input);
  return chart;
}
