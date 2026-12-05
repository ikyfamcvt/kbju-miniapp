// Проверка того, что ввёл пользователь (SPEC.md, раздел 4.3).

export const RULES = {
  maxNameLength: 60,
  maxKcal: 900,      // ккал на 100 г
  maxMacroSum: 100,  // Б + Ж + У на 100 г, в граммах
  minGrams: 1,
  maxGrams: 5000,
};

// Число из поля ввода. Понимает и точку, и запятую («2,5»).
// Отрицательные числа и мусор превращаются в NaN.
export function parseNumber(text) {
  const clean = String(text ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(clean)) return NaN;
  return Number(clean);
}

// Проверка продукта. На входе — строки из полей формы.
// Проверяем ВСЕ поля сразу, чтобы показать ошибку под каждым неверным полем.
// Ответ: { ok: true, value } или { ok: false, errors }
//   errors — { name?, k?, p?, f?, c?, sum? }: текст ошибки для каждого поля,
//   sum — ошибка суммы белков, жиров и углеводов (касается всех трёх полей).
export function validateProduct(input) {
  const errors = {};
  const value = {};

  const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
  if (name === '') errors.name = 'Введи название';
  else if (name.length > RULES.maxNameLength) errors.name = `Не длиннее ${RULES.maxNameLength} символов`;
  value.n = name;

  for (const key of ['k', 'p', 'f', 'c']) {
    const number = parseNumber(input[key]);
    if (Number.isNaN(number)) {
      errors[key] = 'Введи число, 0 или больше';
    } else if (key === 'k' && number > RULES.maxKcal) {
      errors[key] = `Не больше ${RULES.maxKcal} ккал`;
    } else if (key !== 'k' && number > RULES.maxMacroSum) {
      errors[key] = `Не больше ${RULES.maxMacroSum} г`;
    }
    value[key] = number;
  }

  // Сумму проверяем, только если сами три числа в порядке
  if (!errors.p && !errors.f && !errors.c) {
    const sum = value.p + value.f + value.c;
    if (sum > RULES.maxMacroSum) {
      errors.sum = `Белки, жиры и углеводы вместе: ${String(Math.round(sum * 10) / 10).replace('.', ',')} г. ` +
        `В 100 г продукта их может быть не больше ${RULES.maxMacroSum} г.`;
    }
  }

  return Object.keys(errors).length === 0 ? { ok: true, value } : { ok: false, errors };
}

// Проверка граммов порции
export function validateGrams(text) {
  const grams = parseNumber(text);
  if (Number.isNaN(grams) || grams < RULES.minGrams || grams > RULES.maxGrams) {
    return { ok: false, error: `Граммы: от ${RULES.minGrams} до ${RULES.maxGrams}` };
  }
  return { ok: true, value: Math.round(grams * 10) / 10 };
}

// Допустимые значения норм и данных для расчёта.
// В SPEC их нет — это наши разумные рамки от опечаток, их можно поменять.
export const GOAL_LIMITS = {
  kcal: { min: 300, max: 10000, unit: 'ккал' },
  water: { min: 100, max: 10000, unit: 'мл' },
  grams: { min: 1, max: 1000, unit: 'г' },  // белки, жиры, углеводы
};

// Одна порция воды, мл
export const WATER_PORTION = { min: 1, max: 5000 };

export const BODY_LIMITS = {
  height: { min: 100, max: 250 },  // см
  weight: { min: 30, max: 300 },   // кг
};

// Проверка нормы. kind — 'kcal' | 'water' | 'grams'
export function validateGoal(text, kind) {
  const { min, max, unit } = GOAL_LIMITS[kind];
  const value = parseNumber(text);
  if (Number.isNaN(value)) return { ok: false, error: 'Введи число' };
  if (value < min || value > max) return { ok: false, error: `От ${min} до ${max} ${unit}` };
  return { ok: true, value: Math.round(value) };
}

// Проверка числа в рамках { min, max }
export function validateRange(text, { min, max }) {
  const value = parseNumber(text);
  if (Number.isNaN(value)) return { ok: false, error: 'Введи число' };
  if (value < min || value > max) return { ok: false, error: `От ${min} до ${max}` };
  return { ok: true, value };
}
