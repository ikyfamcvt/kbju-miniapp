// Первый вход: два шага настройки целей (SPEC.md, раздел 4.4).
// Пол, возраст, рост, вес и активность живут только в полях формы:
// мы считаем по ним норму и сохраняем лишь саму норму.
import { state } from './state.js';
import { saveSettings } from './settings.js';
import { kcalNorm, proteinNorm, ACTIVITY_LEVELS, CALC_AGE } from './calc.js';
import { validateGoal, validateRange, BODY_LIMITS } from './validate.js';
import { formatInt } from './format.js';
import { openScreen, resetTo } from './navigation.js';
import { showSaveError } from './toast.js';

const $ = (id) => document.getElementById(id);
const checkedValue = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value ?? null;

let onDone = () => {};   // что сделать после завершения (задаётся в initOnboarding)
let kcalEdited = false;  // нажали «Изменить» у рассчитанных калорий
let proteinEdited = false;
let knownWeight = null;  // вес с шага 1 (если считали калории), для белка
let draft = null;        // цели с шага 1, ждут шага 2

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

// ================= Шаг 1: калории и вода =================

// Проверка данных для расчёта калорий. Ответ: { errors, values }
function checkBody() {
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

  return {
    errors,
    values: { sex, age: age.value, height: height.value, weight: weight.value, activity },
  };
}

function updateStep1() {
  const kcalOn = $('kcal-on').checked;
  const mode = checkedValue('kcal-mode');
  $('kcal-body').hidden = !kcalOn;
  $('water-body').hidden = !$('water-on').checked;

  $('kcal-calc').hidden = mode !== 'calc';
  $('kcal-manual').hidden = !(mode === 'manual' || kcalEdited);

  // Ориентир показываем, когда все данные введены правильно
  const { errors, values } = checkBody();
  const ready = Object.keys(errors).length === 0;
  $('kcal-result').hidden = !ready || kcalEdited;
  $('kcal-result-hint').hidden = ready || kcalEdited;
  if (ready) $('kcal-result-value').textContent = `≈ ${formatInt(kcalNorm(values))} ккал в день`;

  // Отдельная подсказка, если возраст вне рамок расчёта
  const age = Number($('body-age').value);
  const ageOutside = $('body-age').value.trim() !== '' && (age < CALC_AGE.min || age > CALC_AGE.max);
  $('kcal-result-hint').textContent = ageOutside
    ? `Расчёт подходит для возраста от ${CALC_AGE.min} до ${CALC_AGE.max} лет. Можно выбрать «Ввести самому».`
    : 'Заполни данные выше, и здесь появится ориентир.';
}

function submitStep1() {
  const errors = {};
  const goals = {};

  if ($('kcal-on').checked) {
    const mode = checkedValue('kcal-mode');
    if (mode === 'calc' && !kcalEdited) {
      const body = checkBody();
      Object.assign(errors, body.errors);
      if (Object.keys(body.errors).length === 0) {
        goals.kcal = { on: true, value: kcalNorm(body.values), calc: true };
      }
    } else {
      const check = validateGoal($('kcal-value').value, 'kcal');
      if (check.ok) goals.kcal = { on: true, value: check.value, calc: false };
      else errors['kcal-value'] = check.error;
    }
  } else {
    goals.kcal = { on: false, value: null };
  }

  if ($('water-on').checked) {
    const check = validateGoal($('water-value').value, 'water');
    if (check.ok) goals.water = { on: true, value: check.value };
    else errors['water-value'] = check.error;
  } else {
    goals.water = { on: false, value: null };
  }

  if (Object.keys(errors).length > 0) {
    showErrors(errors);
    return;
  }

  // Вес для белка берём с шага 1, только если по нему считали калории
  const weight = validateRange($('body-weight').value, BODY_LIMITS.weight);
  const usedCalc = $('kcal-on').checked && checkedValue('kcal-mode') === 'calc';
  knownWeight = usedCalc && weight.ok ? weight.value : null;

  draft = goals;
  updateStep2();
  openScreen('screen-onb2');
}

// ================= Шаг 2: белок, жиры, углеводы =================

function currentWeight() {
  if (knownWeight !== null) return knownWeight;
  const check = validateRange($('p-weight').value, BODY_LIMITS.weight);
  return check.ok ? check.value : null;
}

// Норму белка вводят вручную: выбрали «Ввести самому» или нажали «Изменить»
function proteinManual() {
  return proteinEdited || (knownWeight === null && checkedValue('p-mode') === 'manual');
}

function updateStep2() {
  for (const key of ['p', 'f', 'c']) $(`${key}-body`).hidden = !$(`${key}-on`).checked;

  const weight = currentWeight();
  const manual = proteinManual();
  const askMode = knownWeight === null; // веса с шага 1 нет — даём выбор

  $('p-ask').hidden = !askMode;
  $('p-weight-field').hidden = !askMode || checkedValue('p-mode') !== 'calc';
  $('p-result').hidden = weight === null || manual;
  $('p-manual').hidden = !manual;
  if (weight !== null) $('p-result-value').textContent = `≈ ${formatInt(proteinNorm(weight))} г в день`;
}

// Решение автора: «Готово» на шаге 2 работает и как пропуск.
// Цель, у которой поле осталось пустым, просто выключается — без ошибки.
// Ошибку показываем, только если введено что-то неправильное (например, 5000 г).
async function submitStep2() {
  const errors = {};
  const goals = { ...draft };
  const isEmpty = (id) => $(id).value.trim() === '';
  const offGoal = { on: false, value: null };

  goals.p = offGoal;
  if ($('p-on').checked) {
    if (proteinManual()) {
      if (!isEmpty('p-value')) {
        const check = validateGoal($('p-value').value, 'grams');
        if (check.ok) goals.p = { on: true, value: check.value, calc: false };
        else errors['p-value'] = check.error;
      }
    } else {
      const weight = currentWeight();
      if (weight !== null) goals.p = { on: true, value: proteinNorm(weight), calc: true };
      else if (!isEmpty('p-weight')) errors['p-weight'] = validateRange($('p-weight').value, BODY_LIMITS.weight).error;
    }
  }

  for (const key of ['f', 'c']) {
    goals[key] = offGoal;
    if ($(`${key}-on`).checked && !isEmpty(`${key}-value`)) {
      const check = validateGoal($(`${key}-value`).value, 'grams');
      if (check.ok) goals[key] = { on: true, value: check.value };
      else errors[`${key}-value`] = check.error;
    }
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
  resetForms(); // данные о теле больше не нужны — стираем их из полей
  onDone();
}

// «Пропустить» на шаге 1 (решение автора): калории и вода выключены,
// переходим к шагу 2, чтобы человек всё равно увидел белок, жиры и углеводы.
function skipStep1() {
  draft = { kcal: { on: false, value: null }, water: { on: false, value: null } };
  knownWeight = null; // калории не считали — веса для белка нет
  proteinEdited = false;
  updateStep2();
  openScreen('screen-onb2');
}

function resetForms() {
  $('onb1-form').reset();
  $('onb2-form').reset();
  kcalEdited = false;
  proteinEdited = false;
  knownWeight = null;
  draft = null;
  for (const line of document.querySelectorAll('.onb .field-error')) line.hidden = true;
  for (const input of document.querySelectorAll('.onb [aria-invalid]')) input.removeAttribute('aria-invalid');
  updateStep1();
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
  const onb1 = $('onb1-form');
  onb1.addEventListener('change', updateStep1);
  for (const id of ['body-age', 'body-height', 'body-weight']) {
    $(id).addEventListener('input', () => {
      kcalEdited = false; // данные поменялись — снова показываем расчёт
      updateStep1();
    });
  }
  for (const radio of document.querySelectorAll('input[name="kcal-mode"], input[name="sex"], #body-activity')) {
    radio.addEventListener('change', () => {
      kcalEdited = false;
      updateStep1();
    });
  }
  $('kcal-edit').addEventListener('click', () => {
    const { values } = checkBody();
    $('kcal-value').value = String(kcalNorm(values));
    kcalEdited = true;
    updateStep1();
    $('kcal-value').focus();
  });
  onb1.addEventListener('submit', (event) => {
    event.preventDefault();
    submitStep1();
  });
  $('onb-skip').addEventListener('click', skipStep1);

  // Шаг 2
  const onb2 = $('onb2-form');
  onb2.addEventListener('change', updateStep2);
  $('p-weight').addEventListener('input', () => {
    proteinEdited = false; // вес поменялся — снова показываем расчёт
    updateStep2();
  });
  for (const radio of document.querySelectorAll('input[name="p-mode"]')) {
    radio.addEventListener('change', () => {
      proteinEdited = false;
      updateStep2();
    });
  }
  $('p-edit').addEventListener('click', () => {
    $('p-value').value = String(proteinNorm(currentWeight()));
    proteinEdited = true;
    updateStep2();
    $('p-value').focus();
  });
  onb2.addEventListener('submit', (event) => {
    event.preventDefault();
    submitStep2();
  });
}
