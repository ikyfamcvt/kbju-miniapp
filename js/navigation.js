// Переходы между экранами. Главный экран — «screen-main», остальные
// открываются поверх него стопкой: «Назад» возвращает на предыдущий.
import { setBackButton } from './telegram.js';

const stack = ['screen-main'];

function show(id) {
  for (const screen of document.querySelectorAll('.screen')) {
    screen.hidden = screen.id !== id;
  }
  // В Telegram показываем системную кнопку «Назад» на вложенных экранах
  setBackButton(stack.length > 1, back);
  document.getElementById(id).querySelector('.content')?.scrollTo(0, 0);
}

export function openScreen(id) {
  stack.push(id);
  show(id);
}

// Заменить текущий экран другим (например, после создания продукта сразу к граммам)
export function replaceScreen(id) {
  stack[stack.length - 1] = id;
  show(id);
}

// Экран может попросить подтверждение перед уходом «Назад»
// (например, настройки с несохранёнными изменениями). guard возвращает true — можно уходить.
const guards = {};
export function setLeaveGuard(id, guard) {
  guards[id] = guard;
}

export async function back() {
  const current = stack[stack.length - 1];
  if (guards[current] && !(await guards[current]())) return;
  if (stack.length > 1) stack.pop();
  show(stack[stack.length - 1]);
}

// Начать стопку заново с указанного экрана (например, с первого входа)
export function resetTo(id) {
  stack.length = 0;
  stack.push(id);
  show(id);
}

export function currentScreen() {
  return stack[stack.length - 1];
}

export function backToMain() {
  resetTo('screen-main');
}
