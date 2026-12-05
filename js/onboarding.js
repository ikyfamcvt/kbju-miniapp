// Первый вход (SPEC.md, раздел 4.4) и экран «Настройки» (раздел 4.5).
//   Шаг 1 — данные о себе (пол, возраст, рост, вес, активность). Необязательно.
//   Шаг 2 — какие шкалы включить. Если данные есть, калории и белок рассчитаны.
//
// Настройки используют те же два экрана в режиме 'settings':
//   экран шага 2 → «Настройки» (шкалы и нормы, «Пересчитать норму», «Мои продукты», «Сохранить»);
//   экран шага 1 → «Пересчитать норму».
// Какие элементы видны в каком режиме, задаёт атрибут data-mode="onb" | "settings" в index.html.
//
// Данные о себе живут только в полях формы: по ним считаем нормы и сохраняем лишь нормы.
import { state } from './state.js';
import { saveSettings, GOAL_KEYS } from './settings.js';
import { kcalNorm, proteinNorm, ACTIVITY_LEVELS, CALC_AGE } from './calc.js';
import { validateGoal, validateRange, BODY_LIMITS } from './validate.js';
import { formatInt } from './format.js';
import { openScreen, resetTo, back, setLeaveGuard } from './navigation.js';
import { showToast, showSaveError } from './toast.js';
import { confirmDialog } from './telegram.js';

const $ = (id) => document.getElementById(id);
const checkedValue = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value ?? null;
const isEmpty = (id) => $(id).value.trim() === '';

let mode = 'onb';          // 'onb' — первый вход, 'settings' — экран настроек
let onDone = () => {};     // после первого входа (задаётся в initOnboarding)
let onSaved = () => {};    // после сохранения настроек
let body = null;           // данные с шага 1 или null, если их не вводили
let kcalEdited = false;    // нажали «Изменить» у рассчитанных калорий
let proteinEdited = false;
let dirty = false;         // в настройках есть несохранённые изменения

// ---------- Режим ----------
function applyMode() {
  for (const el of document.querySelectorAll('#screen-onb1 [data-mode], #screen-onb2 [data-mode]')) {
    el.hidden = el.dataset.mode !== mode;
  }
}

// ---------- Ошибки под полями ----------
// id — id поля; строка ошибки имеет id «<id>-error»
function setError(id, text) {
  const line = $(`${id}-error`);
  line.textContent = text ?? '';
  line.hidden = !text;
  const input = $(id);
  if (!input) return;
  if (text) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

// Показать ошибки и поставить курсор в первое неверное поле
function showErrors(errors) {
  for (const [id, text] of Object.entries(errors)) setError(id, text);
  const firstId = Object.keys(errors)[0];
  const target = $(firstId) ?? document.querySelector(`input[name="${firstId}"]`);
  target?.focus();
}

function clearErrors(selector) {
  for (const line of document.querySelectorAll(`${selector} .field-error`)) line.hidden = true;
  for (const input of document.querySelectorAll(`${selector} [aria-invalid]`)) input.removeAttribute('aria-invalid');
}

// ================= Шаг 1: данные о себе =================

const BODY_INPUTS = ['body-age', 'body-height', 'body-weight'];

function bodyIsBlank() {
  return !checkedValue('sex') && BODY_INPUTS.every(isEmpty) && !$('body-activity').value;
}

function submitStep1() {
  // Первый вход: ничего не заполнили и нажали «Дальше» — то же самое, что «Пропустить».
  // В настройках данные нужны: без них пересчитывать нечего.
  if (mode === 'onb' && bodyIsBlank()) {
    goToStep2(null);
    return;
  }

  const errors = {};
  const sex = checkedValue('sex');
  if (!sex) errors.sex = 'Выбери пол';
  const age = validateRange($('body-age').value, CALC_AGE);
  if (!age.ok) errors['body-age'] = age.error;
  const height = validateRange($('body-height').value, BODY_LIMITS.height);
  if (!height.ok) errors['body-height'] = height.error;
  const weight = validateRange($('body-weight').value, BODY_LIMITS.weight);
  if (!weight.ok) errors['body-weight'] = weight.error;
  const activity = $('body-activity').value;
  if (!activity) errors['body-activity'] = 'Выбери уровень';

  if (Object.keys(errors).length > 0) {
    showErrors(errors);
    return;
  }
  const data = { sex, age: age.value, height: height.value, weight: weight.value, activity };
  if (mode === 'onb') goToStep2(data);
  else applyRecalc(data);
}

function goToStep2(data) {
  body = data;
  // Данные могли поменяться — снова показываем свежий расчёт
  kcalEdited = false;
  proteinEdited = false;
  updateStep2();
  openScreen('screen-onb2');
}

// «Пересчитать норму» в настройках: включаем калории и белок с новым расчётом
// и возвращаемся в настройки. Сохранится по кнопке «Сохранить».
function applyRecalc(data) {
  body = data;
  kcalEdited = false;
  proteinEdited = false;
  $('kcal-on').checked = true;
  $('p-on').checked = true;
  setError('kcal-value', null);
  setError('p-value', null);
  updateStep2();
  dirty = true;
  back();
  showToast('Норма пересчитана. Нажми «Сохранить»');
}

function openRecalc() {
  $('onb1-form').reset();
  clearErrors('#screen-onb1');
  openScreen('screen-onb1');
}

// ================= Шаг 2: шкалы (он же «Настройки») =================

function updateStep2() {
  for (const key of GOAL_KEYS) $(`${key}-body`).hidden = !$(`${key}-on`).checked;

  // Калории и белок: есть данные — показываем расчёт, нет или нажали «Изменить» — поле
  const kcalManual = body === null || kcalEdited;
  $('kcal-result').hidden = kcalManual;
  $('kcal-manual').hidden = !kcalManual;
  if (body) $('kcal-result-value').textContent = `≈ ${formatInt(kcalNorm(body))} ккал в день`;

  const proteinManual = body === null || proteinEdited;
  $('p-result').hidden = proteinManual;
  $('p-manual').hidden = !proteinManual;
  if (body) $('p-result-value').textContent = `≈ ${formatInt(proteinNorm(body.weight))} г в день`;
}

const KINDS = { kcal: 'kcal', water: 'water', p: 'grams', f: 'grams', c: 'grams' };

// Цель, введённая вручную (шкала включена). Пустое поле — ошибка: иначе шкала
// молча пропала бы, хотя переключатель включён (решение автора).
// При ошибке пишет её в errors.
function manualGoal(key, errors) {
  const id = `${key}-value`;
  if (isEmpty(id)) {
    errors[id] = 'Введи норму или выключи шкалу';
    return { on: false, value: null };
  }
  const check = validateGoal($(id).value, KINDS[key]);
  if (check.ok) return { on: true, value: check.value };
  errors[id] = check.error;
  return { on: false, value: null };
}

async function submitStep2() {
  const errors = {};
  const saved = state.settings.goals;
  const goals = {};

  for (const key of GOAL_KEYS) {
    if (!$(`${key}-on`).checked) {
      // Выключенная шкала помнит прежнюю норму: включишь снова — число уже на месте
      goals[key] = { on: false, value: saved[key].value ?? null };
      continue;
    }
    const calculated = (key === 'kcal' && body && !kcalEdited) || (key === 'p' && body && !proteinEdited);
    if (calculated) {
      goals[key] = { on: true, value: key === 'kcal' ? kcalNorm(body) : proteinNorm(body.weight), calc: true };
      continue;
    }
    goals[key] = manualGoal(key, errors);
    if (key === 'kcal' || key === 'p') {
      // Число не трогали — норма так и остаётся «ориентировочной»
      goals[key].calc = Boolean(saved[key].calc && saved[key].value === goals[key].value);
    }
  }

  if (Object.keys(errors).length > 0) {
    showErrors(errors);
    return;
  }
  await finish({ ...state.settings, onboarded: true, goals });
}

// ================= Завершение =================

async function finish(settings) {
  try {
    await saveSettings(settings);
  } catch (error) {
    showSaveError(error);
    return;
  }
  state.settings = settings;
  dirty = false;
  resetForms(); // данные о себе больше не нужны — стираем их из полей
  if (mode === 'onb') onDone();
  else onSaved();
}

function resetForms() {
  $('onb1-form').reset();
  $('onb2-form').reset();
  body = null;
  kcalEdited = false;
  proteinEdited = false;
  clearErrors('.onb');
  updateStep2();
}

export function openOnboarding() {
  mode = 'onb';
  applyMode();
  resetForms();
  resetTo('screen-onb1');
}

// Экран «Настройки»: переключатели и нормы из сохранённых настроек
export function openSettings() {
  mode = 'settings';
  applyMode();
  resetForms();
  for (const key of GOAL_KEYS) {
    const goal = state.settings.goals[key];
    $(`${key}-on`).checked = goal.on;
    $(`${key}-value`).value = goal.value ?? '';
  }
  updateStep2();
  dirty = false;
  openScreen('screen-onb2');
}

// ================= Подключение кнопок и полей =================

export function initOnboarding({ onFinish, onSettingsSaved, onOpenProducts }) {
  onDone = onFinish;
  onSaved = onSettingsSaved;

  // Уровни активности — из calc.js, чтобы описания были в одном месте
  for (const level of ACTIVITY_LEVELS) {
    const option = document.createElement('option');
    option.value = level.id;
    option.textContent = `${level.title}: ${level.hint}`;
    $('body-activity').append(option);
  }

  // Любое изменение поля убирает его ошибку
  for (const line of document.querySelectorAll('.onb .field-error')) {
    const id = line.id.replace(/-error$/, '');
    const targets = $(id) ? [$(id)] : document.querySelectorAll(`input[name="${id}"]`);
    for (const target of targets) {
      target.addEventListener('input', () => setError(id, null));
      target.addEventListener('change', () => setError(id, null));
    }
  }

  // Шаг 1
  $('onb1-form').addEventListener('submit', (event) => {
    event.preventDefault();
    submitStep1();
  });
  $('onb-skip').addEventListener('click', () => goToStep2(null));

  // Шаг 2 / настройки
  $('onb2-form').addEventListener('change', () => {
    dirty = true;
    updateStep2();
  });
  $('onb2-form').addEventListener('input', () => {
    dirty = true;
  });
  $('kcal-edit').addEventListener('click', () => {
    $('kcal-value').value = String(kcalNorm(body));
    kcalEdited = true;
    updateStep2();
    $('kcal-value').focus();
  });
  $('p-edit').addEventListener('click', () => {
    $('p-value').value = String(proteinNorm(body.weight));
    proteinEdited = true;
    updateStep2();
    $('p-value').focus();
  });
  $('onb2-form').addEventListener('submit', (event) => {
    event.preventDefault();
    submitStep2();
  });

  // Только в настройках
  $('recalc').addEventListener('click', openRecalc);
  $('open-products').addEventListener('click', onOpenProducts);

  // Уходим из настроек, не сохранив, — переспрашиваем
  setLeaveGuard('screen-onb2', async () => {
    if (mode !== 'settings' || !dirty) return true;
    const leave = await confirmDialog('Выйти без сохранения? Изменения пропадут.');
    if (leave) {
      dirty = false;
      resetForms();
    }
    return leave;
  });
}
