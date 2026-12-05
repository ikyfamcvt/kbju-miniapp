// Главный экран: шапка с датой, вкладки «Дневник» и «БЖУ», записи дня.
import { state } from './state.js';
import { todayKey, addDays, formatDayTitle } from './dates.js';
import { loadDay, updateDay, emptyDay } from './data.js';
import { dayTotals } from './calc.js';
import { formatInt, formatDecimal, formatMacros } from './format.js';
import { showToast, showSaveError } from './toast.js';
import { haptic } from './telegram.js';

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
};

// ---------- Отрисовка ----------
function renderDate() {
  const today = todayKey();
  els.dateTitle.textContent = formatDayTitle(state.date, today);
  els.nextDay.disabled = state.date >= today; // в будущее листать нельзя
}

function renderEntry(entry) {
  const item = $('entry-tpl').content.firstElementChild.cloneNode(true);
  const field = (name) => item.querySelector(`[data-field="${name}"]`);
  field('name').textContent = entry.n;
  field('grams').textContent = `${formatDecimal(entry.g)} г`;
  field('macros').textContent = formatMacros(entry);
  field('kcal').textContent = `${formatInt(entry.k)} ккал`;
  const del = field('delete');
  del.setAttribute('aria-label', `Удалить запись «${entry.n}»`);
  del.addEventListener('click', () => deleteEntry(entry));
  return item;
}

function renderDiary() {
  const totals = dayTotals(state.day.e);
  els.kcalEaten.textContent = formatInt(totals.k);
  els.macrosLine.textContent = formatMacros(totals, { unit: ' г' });
  els.waterText.textContent = `${formatDecimal(state.day.w / 1000)} л`;

  els.entries.replaceChildren(...state.day.e.map(renderEntry));
  els.entriesEmpty.hidden = state.day.e.length > 0;
}

const MACROS = [
  { key: 'p', title: 'Белок' },
  { key: 'f', title: 'Жиры' },
  { key: 'c', title: 'Углеводы' },
];

function renderMacros() {
  const totals = dayTotals(state.day.e);
  const cards = MACROS.map(({ key, title }) => {
    const card = $('macro-card-tpl').content.firstElementChild.cloneNode(true);
    card.querySelector('[data-field="title"]').textContent = title;
    card.querySelector('[data-field="amount"]').textContent = `${formatInt(totals[key])} г`;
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

export function renderMain() {
  renderDate();
  renderTabs();
  renderDiary();
  renderMacros();
}

// ---------- Данные дня ----------
export async function reloadDay() {
  const requested = state.date;
  try {
    const day = await loadDay(requested);
    if (state.date !== requested) return; // пока грузилось, пользователь ушёл на другой день
    state.day = day;
    renderMain();
  } catch (error) {
    console.error(error);
    showToast('Не удалось загрузить данные');
  }
}

// Применить изменение к дню и обновить экран, если этот день сейчас открыт
async function changeDay(date, change) {
  const updated = await updateDay(date, change);
  if (state.date === date) {
    state.day = updated;
    renderMain();
  }
}

export async function addEntry(entry) {
  await changeDay(state.date, (day) => ({ ...day, e: [...day.e, entry] }));
  haptic();
}

async function deleteEntry(entry) {
  const date = state.date;
  let index = -1;
  try {
    await changeDay(date, (day) => {
      index = day.e.findIndex((e) => e.i === entry.i);
      return { ...day, e: day.e.filter((e) => e.i !== entry.i) };
    });
  } catch (error) {
    showSaveError(error);
    return;
  }

  // Ошибочное удаление можно отменить
  showToast(`Удалено: ${entry.n}`, {
    label: 'Вернуть',
    onClick: () =>
      changeDay(date, (day) => {
        const e = [...day.e];
        e.splice(index < 0 ? e.length : Math.min(index, e.length), 0, entry);
        return { ...day, e };
      }).catch(showSaveError),
  });
}

function changeDate(days) {
  const next = addDays(state.date, days);
  if (next > todayKey()) return;
  state.date = next;
  state.day = emptyDay();
  renderMain();
  reloadDay();
}

// ---------- Нажатия ----------
export function initDiary({ onAddFood }) {
  els.prevDay.addEventListener('click', () => changeDate(-1));
  els.nextDay.addEventListener('click', () => changeDate(1));

  for (const tab of els.tabs) {
    tab.addEventListener('click', () => {
      state.tab = tab.dataset.tab;
      renderTabs();
    });
  }

  els.addFood.addEventListener('click', onAddFood);

  // Если приложение висело открытым и наступила полночь, обновим шапку
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) renderDate();
  });
}
