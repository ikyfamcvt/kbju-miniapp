// Работа с датами. День обозначаем строкой «ГГГГ-ММ-ДД» по местному времени
// (не toISOString: тот считает по Гринвичу и вечером может дать «завтра»).

const MONTHS = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];

const pad = (n) => String(n).padStart(2, '0');

export function toKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey() {
  return toKey(new Date());
}

export function addDays(key, days) {
  const date = fromKey(key);
  date.setDate(date.getDate() + days);
  return toKey(date);
}

// «Сегодня, 5 декабря», «Вчера, 4 декабря», «3 декабря», «3 декабря 2025»
export function formatDayTitle(key, today = todayKey()) {
  const date = fromKey(key);
  let text = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  if (date.getFullYear() !== fromKey(today).getFullYear()) text += ` ${date.getFullYear()}`;

  if (key === today) return `Сегодня, ${text}`;
  if (key === addDays(today, -1)) return `Вчера, ${text}`;
  return text;
}
