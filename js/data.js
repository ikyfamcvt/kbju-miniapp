// Чтение и запись продуктов и дней. Работает только через переходник storage.
//
// Короткие имена полей экономят место (у Telegram лимит 4096 символов на значение):
//   продукт  p_<id>        { n: название, k: ккал, p: белки, f: жиры, c: углеводы } — на 100 г
//   день     d_ГГГГ-ММ-ДД  { e: [записи], w: [порции воды в мл] }
//   запись                 { i: id, n: название, g: граммы, k, p, f, c } — уже на порцию
//
// Запись хранит свою копию значений, поэтому правка или удаление продукта
// не меняет то, что уже записано в дневник.
import { storage } from './storage.js';

export const emptyDay = () => ({ e: [], w: [] });

// Короткий уникальный id: время + немного случайности
export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
}

// ---------- Продукты ----------
const byName = (a, b) => a.n.localeCompare(b.n, 'ru', { sensitivity: 'base' });

export async function loadProducts() {
  const keys = (await storage.keys()).filter((key) => key.startsWith('p_'));
  const values = await storage.getMany(keys);
  return keys
    .filter((key) => values[key])
    .map((key) => ({ id: key.slice(2), ...values[key] }))
    .sort(byName);
}

export async function saveProduct({ id, n, k, p, f, c }) {
  await storage.set(`p_${id}`, { n, k, p, f, c });
}

export async function deleteProduct(id) {
  await storage.remove(`p_${id}`);
}

export { byName };

// ---------- Дни ----------
export async function loadDay(date) {
  const day = await storage.get(`d_${date}`);
  if (!day) return emptyDay();
  // Вода — список порций (чтобы ошибочную можно было отменить).
  // В старых записях этапов 1–3 вода хранилась одним числом — переводим.
  let w = day.w ?? [];
  if (typeof w === 'number') w = w > 0 ? [w] : [];
  return { e: day.e ?? [], w };
}

async function saveDay(date, day) {
  // Пустой день не храним: экономим ключи (их всего 1024)
  if (day.e.length === 0 && day.w.length === 0) await storage.remove(`d_${date}`);
  else await storage.set(`d_${date}`, day);
}

// Изменения дня выполняем строго по очереди: прочитали свежую версию,
// поменяли, сохранили. Так два быстрых нажатия не затрут друг друга.
let queue = Promise.resolve();

export function updateDay(date, change) {
  const task = queue.then(async () => {
    const day = await loadDay(date);
    const updated = change(day);
    await saveDay(date, updated);
    return updated;
  });
  queue = task.catch(() => {}); // ошибка одной задачи не ломает следующие
  return task;
}
