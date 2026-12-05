// Первый вход: два шага (SPEC.md, раздел 4.4).
//   Шаг 1 — данные о себе (пол, возраст, рост, вес, активность). Необязательно.
//   Шаг 2 — какие шкалы включить. Если данные есть, калории и белок рассчитаны.
// Данные о себе живут только в полях формы: по ним считаем нормы и сохраняем лишь нормы.
import { state } from './state.js';
import { saveSettings } from './settings.js';
import { kcalNorm, proteinNorm, ACTIVITY_LEVELS, CALC_AGE } from './calc.js';
import { validateGoal, validateRange, BODY_LIMITS } from './validate.js';
import { formatInt } from './format.js';
import { openScreen, resetTo } from './navigation.js';
import { showSaveError } from './toast.js';

const $ = (id) => document.getElementById(id);
const checkedValue = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value ?? null;
const isEmpty = (id) => $(id).value.trim() === '';

let onDone = () => {};    // что сделать после завершения (задаётся в initOnboarding)
let body = null;          // данные с шага 1 или null, если их пропустили
let kcalEdited = false;   // нажали «Изменить» у рассчитанных калорий
let proteinEdited = false;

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

// ================= Шаг 1: данные о себе =================

const BODY_INPUTS = ['body-age', 'body-height', 'body-weight'];

function bodyIsBlank() {
  return !checkedValue('sex') && BODY_INPUTS.every(isEmpty) && !$('body-activity').value;
}

function submitStep1() {
  // Ничего не заполнили и нажали «Дальше» — то же самое, что «Пропустить»
  if (bodyIsBlank()) {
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
  goToStep2({ sex, age: age.value, height: height.value, weight: weight.value, activity });
}

function goToStep2(data) {
  body = data;
  // Данные могли поменяться — снова показываем свежий расчёт
  kcalEdited = false;
  proteinEdited = false;
  updateStep2();
  openScreen('screen-onb2');
}

// ================= Шаг 2: шкалы =================

function updateStep2() {
  for (const key of ['kcal', 'water', 'p', 'f', 'c']) $(`${key}-body`).hidden = !$(`${key}-on`).checked;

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

// Цель, введённая вручную (шкала включена). Пустое поле — ошибка: иначе шкала
// молча пропала бы, хотя переключатель включён (решение автора).
// kind — 'kcal' | 'water' | 'grams'. При ошибке пишет её в errors.
function manualGoal(id, kind, errors) {
  if (isEmpty(id)) {
    errors[id] = 'Введи норму или выключи шкалу';
    return { on: false, value: null };
  }
  const check = validateGoal($(id).value, kind);
  if (check.ok) return { on: true, value: check.value };
  errors[id] = check.error;
  return { on: false, value: null };
}

async function submitStep2() {
  const errors = {};
  const off = { on: false, value: null };
  const goals = {};

  if (!$('kcal-on').checked) goals.kcal = off;
  else if (body && !kcalEdited) goals.kcal = { on: true, value: kcalNorm(body), calc: true };
  else goals.kcal = { ...manualGoal('kcal-value', 'kcal', errors), calc: false };

  goals.water = $('water-on').checked ? manualGoal('water-value', 'water', errors) : off;

  if (!$('p-on').checked) goals.p = off;
  else if (body && !proteinEdited) goals.p = { on: true, value: proteinNorm(body.weight), calc: true };
  else goals.p = { ...manualGoal('p-value', 'grams', errors), calc: false };

  for (const key of ['f', 'c']) {
    goals[key] = $(`${key}-on`).checked ? manualGoal(`${key}-value`, 'grams', errors) : off;
  }

  if (Object.keys(errors).length > 0) {
    showErrors(errors);
    return;
  }
  await finish({ onboarded: true, goals });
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
  resetForms(); // данные о себе больше не нужны — стираем их из полей
  onDone();
}

function resetForms() {
  $('onb1-form').reset();
  $('onb2-form').reset();
  body = null;
  kcalEdited = false;
  proteinEdited = false;
  for (const line of document.querySelectorAll('.onb .field-error')) line.hidden = true;
  for (const input of document.querySelectorAll('.onb [aria-invalid]')) input.removeAttribute('aria-invalid');
  updateStep2();
}

export function openOnboarding() {
  resetForms();
  resetTo('screen-onb1');
}

// ================= Подключение кнопок и полей =================

export function initOnboarding({ onFinish }) {
  onDone = onFinish;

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

  // Шаг 2
  $('onb2-form').addEventListener('change', updateStep2);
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
}
