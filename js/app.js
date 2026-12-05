// Точка входа: подключаемся к Telegram, включаем тему, загружаем данные.
import { webApp } from './telegram.js';
import { initTheme } from './theme.js';
import { state } from './state.js';
import { storage } from './storage.js';
import { loadProducts } from './data.js';
import { initDiary, renderMain, reloadDay } from './diary.js';
import { openAddFood } from './add-food.js';
import { showToast } from './toast.js';

if (webApp) {
  webApp.ready();   // сообщаем Telegram, что страница загрузилась
  webApp.expand();  // разворачиваем окно на всю высоту
}
initTheme();

initDiary({ onAddFood: openAddFood });
renderMain();
reloadDay();

loadProducts()
  .then((products) => { state.products = products; })
  .catch((error) => {
    console.error(error);
    showToast('Не удалось загрузить продукты');
  });

// Для проверки в консоли браузера: window.kbju.storage
window.kbju = { storage, state };
