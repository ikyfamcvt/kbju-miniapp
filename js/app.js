// Главный файл: состояние приложения, отрисовка, обработка нажатий.
import { storage } from './storage.js';
import { initTheme } from './theme.js';
import { todayKey, addDays, formatDayTitle } from './dates.js';

// ---------- Подключение к Telegram ----------
const webApp = window.Telegram?.WebApp;
if (webApp) {
  webApp.ready();   // сообщаем Telegram, что страница загрузилась
  webApp.expand();  // разворачиваем окно на всю высоту
}
initTheme();

// ---------- Состояние ----------
const EMPTY_DAY = { e: [], w: 0 }; // e — записи, w — вода в мл

const state = {
  date: todayKey(),  // выбранный день, общий для обеих вкладок
  tab: 'diary',      // 'diary' или 'macros'
  day: EMPTY_DAY,    // данные выбранного дня
};

// ---------- Форматирование чисел по-русски («1 480», «1,3») ----------
const intFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const litreFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

// ---------- Элементы страницы ----------
const $ = (id) => document.getElementById(id);
const els = {
  prevDay: $('prev-day'),
  nextDay: $('next-day'),
  dateTitle: $('date-title'),
  kcalEaten: $('kcal-eaten'),
  macrosLine: $('macros-line'),
  waterText: $('water-text'),
  entries: $('entries'),
  entriesEmpty: $('entries-empty'),
  panelDiary: $('panel-diary'),
  panelMacros: $('panel-macros'),
  addFood: $('add-food'),
  tabs: document.querySelectorAll('.tab'),
  toast: $('toast'),
};

// ---------- Подсчёт итогов дня ----------
function dayTotals(day) {
  const sum = { kcal: 0, p: 0, f: 0, c: 0 };
  for (const entry of day.e) {
    sum.kcal += entry.k;
    sum.p += entry.p;
    sum.f += entry.f;
    sum.c += entry.c;
  }
  return sum;
}

// ---------- Отрисовка ----------
function renderDate() {
  const today = todayKey();
  els.dateTitle.textContent = formatDayTitle(state.date, today);
  // В будущее листать нельзя
  els.nextDay.disabled = state.date >= today;
}

function renderDiary() {
  const totals = dayTotals(state.day);
  els.kcalEaten.textContent = intFormat.format(totals.kcal);
  els.macrosLine.textContent =
    `Б ${intFormat.format(totals.p)} г · Ж ${intFormat.format(totals.f)} г · У ${intFormat.format(totals.c)} г`;
  els.waterText.textContent = `${litreFormat.format(state.day.w / 1000)} л`;

  // Список записей появится на этапе 2; пока только пустое состояние
  els.entries.replaceChildren();
  els.entriesEmpty.hidden = state.day.e.length > 0;
}

const MACROS = [
  { key: 'p', title: 'Белок' },
  { key: 'f', title: 'Жиры' },
  { key: 'c', title: 'Углеводы' },
];

function renderMacros() {
  const totals = dayTotals(state.day);
  const template = $('macro-card-tpl');
  const cards = MACROS.map(({ key, title }) => {
    const card = template.content.firstElementChild.cloneNode(true);
    card.querySelector('[data-field="title"]').textContent = title;
    card.querySelector('[data-field="amount"]').textContent = `${intFormat.format(totals[key])} г`;
    card.querySelector('[data-field="set-goal"]').addEventListener('click', () =>
      showToast('Нормы можно будет задать на следующих этапах'),
    );
    return card;
  });
  els.panelMacros.replaceChildren(...cards);
}

function renderTabs() {
  for (const tab of els.tabs) {
    tab.setAttribute('aria-selected', String(tab.dataset.tab === state.tab));
  }
  els.panelDiary.hidden = state.tab !== 'diary';
  els.panelMacros.hidden = state.tab !== 'macros';
  els.addFood.hidden = state.tab !== 'diary';
}

function render() {
  renderDate();
  renderTabs();
  renderDiary();
  renderMacros();
}

// ---------- Загрузка данных ----------
async function loadDay() {
  const requested = state.date;
  let day = null;
  try {
    day = await storage.get(`d_${requested}`);
  } catch (error) {
    console.error(error);
    showToast('Не удалось загрузить данные');
  }
  // Пока грузилось, пользователь мог уйти на другой день
  if (state.date !== requested) return;
  state.day = day ?? EMPTY_DAY;
  render();
}

function changeDate(days) {
  const next = addDays(state.date, days);
  if (next > todayKey()) return;
  state.date = next;
  state.day = EMPTY_DAY;
  render();
  loadDay();
}

// ---------- Подсказка внизу экрана ----------
let toastTimer;
function showToast(text) {
  els.toast.textContent = text;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2500);
}

// ---------- Нажатия ----------
els.prevDay.addEventListener('click', () => changeDate(-1));
els.nextDay.addEventListener('click', () => changeDate(1));

for (const tab of els.tabs) {
  tab.addEventListener('click', () => {
    state.tab = tab.dataset.tab;
    renderTabs();
  });
}

els.addFood.addEventListener('click', () => showToast('Добавление еды появится на этапе 2'));

// Если приложение висело открытым и наступила полночь, обновим шапку
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) renderDate();
});

// ---------- Старт ----------
render();
loadDay();

// Для проверки в консоли браузера: window.kbju.storage
window.kbju = { storage, state };
