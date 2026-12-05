// Вода: быстрые кнопки +200/+300/+500 мл, своё количество и отмена ошибочной порции.
// Вода в дне хранится списком порций (day.w), например [200, 300, 500].
import { state } from './state.js';
import { changeDay } from './diary.js';
import { validateRange, WATER_PORTION } from './validate.js';
import { formatInt } from './format.js';
import { openScreen } from './navigation.js';
import { showToast, showSaveError } from './toast.js';
import { haptic } from './telegram.js';

const $ = (id) => document.getElementById(id);
const mlInput = $('water-ml');
const mlError = $('water-ml-error');

// ---------- Изменения ----------
async function addWater(ml) {
  const date = state.date;
  try {
    await changeDay(date, (day) => ({ ...day, w: [...day.w, ml] }));
  } catch (error) {
    showSaveError(error);
    return;
  }
  haptic();
  renderWaterList();
  showToast(`Добавлено ${formatInt(ml)} мл`, {
    label: 'Отменить',
    onClick: () => removePortion(date, (w) => w.lastIndexOf(ml), { silent: true }),
  });
}

// Убрать порцию. findIndex получает список порций и возвращает номер нужной.
async function removePortion(date, findIndex, { silent = false } = {}) {
  let removed = null;
  let index = -1;
  try {
    await changeDay(date, (day) => {
      index = findIndex(day.w);
      if (index < 0) return day;
      removed = day.w[index];
      return { ...day, w: day.w.filter((_, i) => i !== index) };
    });
  } catch (error) {
    showSaveError(error);
    return;
  }
  renderWaterList();
  if (silent || removed === null) return;

  showToast(`Удалено ${formatInt(removed)} мл`, {
    label: 'Вернуть',
    onClick: () =>
      changeDay(date, (day) => {
        const w = [...day.w];
        w.splice(Math.min(index, w.length), 0, removed);
        return { ...day, w };
      })
        .then(renderWaterList)
        .catch(showSaveError),
  });
}

// ---------- Экран «Вода» ----------
function setError(text) {
  mlError.textContent = text ?? '';
  mlError.hidden = !text;
  if (text) mlInput.setAttribute('aria-invalid', 'true');
  else mlInput.removeAttribute('aria-invalid');
}

function renderWaterList() {
  const items = state.day.w.map((ml, index) => {
    const item = $('water-item-tpl').content.firstElementChild.cloneNode(true);
    item.querySelector('[data-field="amount"]').textContent = `${formatInt(ml)} мл`;
    const del = item.querySelector('[data-field="delete"]');
    del.setAttribute('aria-label', `Удалить ${formatInt(ml)} мл`);
    // Удаляем именно эту порцию: по номеру и проверяем, что там то же количество
    del.addEventListener('click', () =>
      removePortion(state.date, (w) => (w[index] === ml ? index : w.lastIndexOf(ml))),
    );
    return item;
  });
  $('water-list').replaceChildren(...items);
  $('water-empty').hidden = items.length > 0;
}

function openWaterScreen() {
  mlInput.value = '';
  setError(null);
  renderWaterList();
  openScreen('screen-water');
}

// ---------- Кнопки ----------
export function initWater() {
  for (const button of document.querySelectorAll('.water-buttons .water-btn')) {
    button.addEventListener('click', () => addWater(Number(button.dataset.ml)));
  }
  $('water-more').addEventListener('click', openWaterScreen);
  mlInput.addEventListener('input', () => setError(null));

  $('water-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const check = validateRange(mlInput.value, WATER_PORTION);
    if (!check.ok) {
      setError(check.error === 'Введи число' ? check.error : `${check.error} мл`);
      mlInput.focus();
      return;
    }
    await addWater(Math.round(check.value));
    mlInput.value = '';
  });
}
