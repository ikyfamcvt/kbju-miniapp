// Общее состояние приложения. Один объект, который читают все экраны.
import { todayKey } from './dates.js';
import { emptyDay } from './data.js';
import { defaultSettings } from './settings.js';

export const state = {
  date: todayKey(),  // выбранный день, общий для обеих вкладок
  tab: 'diary',      // 'diary' или 'macros'
  day: emptyDay(),   // данные выбранного дня
  products: [],      // список своих продуктов
  settings: defaultSettings(), // цели и их нормы
};
