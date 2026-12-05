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

const FIELD_NAMES = { k: 'Калории', p: 'Белки', f: 'Жиры', c: 'Углеводы' };

// Проверка продукта. На входе — строки из полей формы.
// Ответ: { ok: true, value } или { ok: false, field, error }
export function validateProduct(input) {
  const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
  if (name === '') return { ok: false, field: 'name', error: 'Введи название' };
  if (name.length > RULES.maxNameLength) {
    return { ok: false, field: 'name', error: `Название не длиннее ${RULES.maxNameLength} символов` };
  }

  const value = { n: name };
  for (const key of ['k', 'p', 'f', 'c']) {
    const number = parseNumber(input[key]);
    if (Number.isNaN(number)) {
      return { ok: false, field: key, error: `${FIELD_NAMES[key]}: введи число, 0 или больше` };
    }
    value[key] = number;
  }

  if (value.k > RULES.maxKcal) {
    return { ok: false, field: 'k', error: `Не больше ${RULES.maxKcal} ккал на 100 г` };
  }
  if (value.p + value.f + value.c > RULES.maxMacroSum) {
    return { ok: false, field: 'p', error: 'Белки, жиры и углеводы вместе — не больше 100 г на 100 г продукта' };
  }
  return { ok: true, value };
}

// Проверка граммов порции
export function validateGrams(text) {
  const grams = parseNumber(text);
  if (Number.isNaN(grams) || grams < RULES.minGrams || grams > RULES.maxGrams) {
    return { ok: false, error: `Граммы: от ${RULES.minGrams} до ${RULES.maxGrams}` };
  }
  return { ok: true, value: Math.round(grams * 10) / 10 };
}
