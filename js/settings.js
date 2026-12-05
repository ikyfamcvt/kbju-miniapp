// Настройки: какие цели включены и их значения. Ключ хранилища — «settings».
//
// {
//   onboarded: true,                // первый вход пройден (или пропущен)
//   goals: {
//     kcal:  { on, value, calc },   // калории в день; calc — норма рассчитана, а не введена
//     water: { on, value },         // вода, мл в день
//     p:     { on, value, calc },   // белок, г в день
//     f:     { on, value },         // жиры, г в день
//     c:     { on, value },         // углеводы, г в день
//   }
// }
//
// Пол, возраст, рост, вес и активность здесь НЕ хранятся: они нужны только для расчёта.
import { storage } from './storage.js';

const KEY = 'settings';

export const GOAL_KEYS = ['kcal', 'water', 'p', 'f', 'c'];

const off = () => ({ on: false, value: null });

export function defaultSettings() {
  return {
    onboarded: false,
    goals: Object.fromEntries(GOAL_KEYS.map((key) => [key, off()])),
  };
}

export async function loadSettings() {
  const saved = await storage.get(KEY);
  const settings = defaultSettings();
  if (!saved) return settings;
  // Аккуратно накладываем сохранённое на значения по умолчанию,
  // чтобы новые поля в будущих версиях не ломали старые настройки
  settings.onboarded = Boolean(saved.onboarded);
  for (const key of GOAL_KEYS) {
    if (saved.goals?.[key]) settings.goals[key] = { ...off(), ...saved.goals[key] };
  }
  return settings;
}

export async function saveSettings(settings) {
  await storage.set(KEY, settings);
}

// Норма цели или null, если цель выключена
export function goalValue(settings, key) {
  const goal = settings.goals[key];
  return goal.on && goal.value ? goal.value : null;
}
