// Переходник хранения данных.
// Остальной код работает ТОЛЬКО через объект `storage` и не знает,
// где именно лежат данные: в Telegram Cloud Storage или в localStorage браузера.
//
// Все методы асинхронные (возвращают Promise), потому что Cloud Storage
// отвечает не сразу. Значения хранятся как JSON-строки.
//
// Структура ключей (см. SPEC.md, раздел 7):
//   settings        — цели и флаг «первый вход пройден»
//   p_<id>          — один продукт
//   d_ГГГГ-ММ-ДД    — один день: записи и выпитая вода

import { webApp, insideTelegram } from './telegram.js';

// Ограничения Telegram Cloud Storage. Сверено с core.telegram.org/bots/webapps 5.12.2026:
// до 1024 ключей на пользователя, ключ 1–128 символов (A-Z a-z 0-9 _ -), значение до 4096 символов.
export const LIMITS = {
  maxKeys: 1024,
  maxValueLength: 4096,
  maxKeyLength: 128,
};

const KEY_PATTERN = /^[A-Za-z0-9_-]+$/;

function checkKey(key) {
  if (typeof key !== 'string' || key.length === 0 || key.length > LIMITS.maxKeyLength || !KEY_PATTERN.test(key)) {
    throw new Error(`Недопустимый ключ хранилища: "${key}"`);
  }
}

// Ошибка «значение не помещается». У неё есть code, чтобы показать понятный текст.
function checkLength(key, text) {
  if (text.length > LIMITS.maxValueLength) {
    const error = new Error(`Значение для "${key}" слишком длинное: ${text.length} символов`);
    error.code = 'too_long';
    throw error;
  }
}

function parse(text) {
  // Cloud Storage возвращает пустую строку, если ключа нет
  if (text === null || text === undefined || text === '') return null;
  try {
    return JSON.parse(text);
  } catch {
    console.warn('Не удалось прочитать значение из хранилища:', text);
    return null;
  }
}

// ---------- Реализация 1: Telegram Cloud Storage ----------
function createCloudStorage(cloud) {
  // Превращаем методы с колбэком (error, result) в Promise
  const call = (method, ...args) =>
    new Promise((resolve, reject) => {
      cloud[method](...args, (error, result) => (error ? reject(new Error(String(error))) : resolve(result)));
    });

  return {
    kind: 'telegram',
    async get(key) {
      checkKey(key);
      return parse(await call('getItem', key));
    },
    async getMany(keys) {
      keys.forEach(checkKey);
      if (keys.length === 0) return {};
      const raw = await call('getItems', keys);
      const result = {};
      for (const key of keys) result[key] = parse(raw[key]);
      return result;
    },
    async set(key, value) {
      checkKey(key);
      const text = JSON.stringify(value);
      checkLength(key, text);
      await call('setItem', key, text);
    },
    async remove(key) {
      checkKey(key);
      await call('removeItem', key);
    },
    async keys() {
      return call('getKeys');
    },
  };
}

// ---------- Реализация 2: localStorage (обычный браузер на Mac) ----------
// Приставка нужна, чтобы не путаться с данными других сайтов на localhost.
const PREFIX = 'kbju:';

function createLocalStorage() {
  return {
    kind: 'local',
    async get(key) {
      checkKey(key);
      return parse(localStorage.getItem(PREFIX + key));
    },
    async getMany(keys) {
      const result = {};
      for (const key of keys) result[key] = await this.get(key);
      return result;
    },
    async set(key, value) {
      checkKey(key);
      const text = JSON.stringify(value);
      // Та же проверка, что в Telegram, чтобы ошибка ловилась ещё в браузере
      checkLength(key, text);
      localStorage.setItem(PREFIX + key, text);
    },
    async remove(key) {
      checkKey(key);
      localStorage.removeItem(PREFIX + key);
    },
    async keys() {
      const result = [];
      for (let i = 0; i < localStorage.length; i++) {
        const fullKey = localStorage.key(i);
        if (fullKey.startsWith(PREFIX)) result.push(fullKey.slice(PREFIX.length));
      }
      return result;
    },
  };
}

// ---------- Выбор реализации ----------
// Cloud Storage есть, только если приложение реально открыто внутри Telegram
// и версия Telegram его поддерживает.
const cloudAvailable = insideTelegram && webApp.CloudStorage && webApp.isVersionAtLeast?.('6.9');

export const storage = cloudAvailable ? createCloudStorage(webApp.CloudStorage) : createLocalStorage();
