// Расчёты. Только «чистые» функции: получают числа, возвращают числа,
// ничего не читают и не сохраняют. Так их легко проверить тестами.
//
// Нормы (калории, белок) — во второй половине файла.

// Округление до одного знака после запятой
export const round1 = (x) => Math.round(x * 10) / 10;

// Сколько калорий и БЖУ в порции.
// per100 — значения продукта на 100 г: { k, p, f, c }
export function portion(per100, grams) {
  const ratio = grams / 100;
  return {
    k: Math.round(per100.k * ratio),
    p: round1(per100.p * ratio),
    f: round1(per100.f * ratio),
    c: round1(per100.c * ratio),
  };
}

// Итоги дня по списку записей
export function dayTotals(entries) {
  const sum = { k: 0, p: 0, f: 0, c: 0 };
  for (const entry of entries) {
    sum.k += entry.k;
    sum.p += entry.p;
    sum.f += entry.f;
    sum.c += entry.c;
  }
  return { k: sum.k, p: round1(sum.p), f: round1(sum.f), c: round1(sum.c) };
}

// Сколько всего воды выпито за день, мл (вода хранится списком порций)
export function waterTotal(portions) {
  return portions.reduce((sum, ml) => sum + ml, 0);
}

// Доля выполнения нормы для шкалы: от 0 до 1.
// Перебор нормы — шкала просто заполнена до конца (SPEC 4.1).
export function progress(value, goal) {
  if (!goal || goal <= 0) return 0;
  return Math.min(Math.max(value / goal, 0), 1);
}

// =====================================================================
// Нормы (SPEC.md, раздел 6).
// ⚠️ ВСЁ, ЧТО ПОМЕЧЕНО «СВЕРИТЬ», АВТОР ПРОВЕРЯЕТ ПО ИСТОЧНИКУ.
// Числа вынесены в константы, чтобы поправить их в одном месте.
// =====================================================================

// СВЕРИТЬ: формула Миффлина — Сан-Жеора.
// BMR = 10 × вес(кг) + 6,25 × рост(см) − 5 × возраст + (5 мужчины / −161 женщины)
export const MIFFLIN = {
  perKg: 10,
  perCm: 6.25,
  perYear: 5,
  male: 5,
  female: -161,
};

// СВЕРИТЬ: коэффициенты и описания уровней активности
export const ACTIVITY_LEVELS = [
  { id: 'sedentary', factor: 1.2, title: 'Сидячая', hint: 'почти без тренировок' },
  { id: 'light', factor: 1.375, title: 'Лёгкая', hint: '1–3 тренировки в неделю' },
  { id: 'moderate', factor: 1.55, title: 'Средняя', hint: '3–5 тренировок в неделю' },
  { id: 'high', factor: 1.725, title: 'Высокая', hint: '6–7 тренировок в неделю' },
  { id: 'extreme', factor: 1.9, title: 'Очень высокая', hint: 'тяжёлый труд или два занятия в день' },
];

// СВЕРИТЬ: граммов белка на 1 кг веса (в макетах пример 1,4: 72 кг ≈ 100 г)
export const PROTEIN_PER_KG = 1.4;

// Округление калорий — до 50 (по SPEC).
export const KCAL_ROUND_TO = 50;

// Решение автора: расчёт для возраста 12–100
export const CALC_AGE = { min: 12, max: 100 };

const roundTo = (x, step) => Math.round(x / step) * step;

// Базовый обмен (ккал в сутки). sex: 'male' | 'female'
export function bmr({ sex, age, height, weight }) {
  return (
    MIFFLIN.perKg * weight +
    MIFFLIN.perCm * height -
    MIFFLIN.perYear * age +
    (sex === 'male' ? MIFFLIN.male : MIFFLIN.female)
  );
}

// Ориентировочная норма калорий. activity — id из ACTIVITY_LEVELS.
// Возвращает null, если возраст вне CALC_AGE или уровень активности неизвестен.
export function kcalNorm({ sex, age, height, weight, activity }) {
  const level = ACTIVITY_LEVELS.find((l) => l.id === activity);
  if (!level || age < CALC_AGE.min || age > CALC_AGE.max) return null;
  return roundTo(bmr({ sex, age, height, weight }) * level.factor, KCAL_ROUND_TO);
}

// Ориентировочная норма белка по весу, г в день.
// Решение автора: не округляем вверх — просто отбрасываем дробную часть
// (72 кг × 1,4 = 100,8 → 100 г; 80 кг × 1,4 = 112 г).
export function proteinNorm(weight) {
  // Сначала убираем «хвосты» компьютерной арифметики: 75 × 1,4 даёт 104,99999…, а не 105
  const exact = Math.round(weight * PROTEIN_PER_KG * 1000) / 1000;
  return Math.floor(exact);
}
