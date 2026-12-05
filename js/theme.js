// Светлая или тёмная тема.
// Внутри Telegram берём тему из Telegram, в обычном браузере — из настроек системы.
import { webApp, insideTelegram } from './telegram.js';

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

function currentScheme() {
  if (insideTelegram) return webApp.colorScheme === 'dark' ? 'dark' : 'light';
  return systemDark.matches ? 'dark' : 'light';
}

function apply() {
  document.documentElement.dataset.theme = currentScheme();
}

export function initTheme() {
  apply();
  // Следим за сменой темы, пока приложение открыто
  if (insideTelegram) webApp.onEvent('themeChanged', apply);
  else systemDark.addEventListener('change', apply);
}
