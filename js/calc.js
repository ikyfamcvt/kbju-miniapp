// Расчёты. Только «чистые» функции: получают числа, возвращают числа,
// ничего не читают и не сохраняют. Так их легко проверить тестами.
//
// Нормы (Миффлин — Сан-Жеор, активность, белок) добавим на этапе 3.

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
