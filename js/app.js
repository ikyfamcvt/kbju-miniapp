// Точка входа: подключаемся к Telegram, включаем тему, загружаем данные.
import { webApp, insideTelegram } from './telegram.js';
import { initTheme } from './theme.js';
import { state } from './state.js';
import { storage } from './storage.js';
import { loadProducts } from './data.js';
import { loadSettings } from './settings.js';
import { initDiary, renderMain, reloadDay } from './diary.js';
import { openAddFood } from './add-food.js';
import { initOnboarding, openOnboarding } from './onboarding.js';
import { initGoalEditor, openGoalEditor } from './goal-editor.js';
import { initWater } from './water.js';
import { resetTo } from './navigation.js';
import { showToast } from './toast.js';

if (webApp) {
  webApp.ready();   // сообщаем Telegram, что страница загрузилась
  webApp.expand();  // разворачиваем окно на всю высоту
}
initTheme();

function showMain() {
  renderMain();
  resetTo('screen-main');
}

initDiary({ onAddFood: openAddFood, onSetGoal: openGoalEditor });
initOnboarding({ onFinish: showMain });
initGoalEditor({ onSave: renderMain });
initWater();

async function start() {
  try {
    state.settings = await loadSettings();
  } catch (error) {
    console.error(error);
    showToast('Не удалось загрузить настройки');
  }

  // Для проверки в браузере: http://localhost:8000/?onboarding снова показывает первый вход
  const forceOnboarding = !insideTelegram && new URLSearchParams(location.search).has('onboarding');

  if (!state.settings.onboarded || forceOnboarding) openOnboarding();
  else showMain();

  reloadDay();
  loadProducts()
    .then((products) => { state.products = products; })
    .catch((error) => {
      console.error(error);
      showToast('Не удалось загрузить продукты');
    });
}

start();

// Для проверки в консоли браузера: window.kbju.storage
window.kbju = { storage, state };
