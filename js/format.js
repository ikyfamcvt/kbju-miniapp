// Числа по-русски: «1 480», «1,3»
const intFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });

export const formatInt = (n) => intFormat.format(n);
export const formatDecimal = (n) => oneDecimal.format(n);

// «Б 6 · Ж 2 · У 32» (целые) или с одним знаком после запятой
export function formatMacros({ p, f, c }, { decimals = false, unit = '' } = {}) {
  const fmt = decimals ? formatDecimal : formatInt;
  return `Б ${fmt(p)}${unit} · Ж ${fmt(f)}${unit} · У ${fmt(c)}${unit}`;
}
