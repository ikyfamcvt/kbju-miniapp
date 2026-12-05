// Всё, что связано с Telegram, в одном месте.
// В обычном браузере объект window.Telegram.WebApp тоже есть (его создаёт скрипт),
// но initData там пустая. По ней и понимаем, открыты ли мы внутри Telegram.

export const webApp = window.Telegram?.WebApp ?? null;
export const insideTelegram = Boolean(webApp && webApp.initData);

const supports = (version) => insideTelegram && webApp.isVersionAtLeast?.(version);

// Лёгкая вибрация (при добавлении записи или воды)
export function haptic() {
  if (supports('6.1')) webApp.HapticFeedback.impactOccurred('light');
}

// Вопрос «Да / Нет». Возвращает Promise<boolean>.
export function confirmDialog(text) {
  if (supports('6.2')) return new Promise((resolve) => webApp.showConfirm(text, resolve));
  return Promise.resolve(window.confirm(text));
}

// Системная кнопка «Назад» в шапке Telegram (на вложенных экранах)
export function setBackButton(visible, onClick) {
  if (!supports('6.1')) return;
  webApp.BackButton.offClick(onClick);
  if (visible) {
    webApp.BackButton.onClick(onClick);
    webApp.BackButton.show();
  } else {
    webApp.BackButton.hide();
  }
}

// Пункт «Настройки» в меню «⋯» самого Telegram (Bot API 7.0+)
let settingsHandler = null;
export function setSettingsButton(visible, onClick) {
  if (!supports('7.0') || !webApp.SettingsButton) return;
  if (settingsHandler) webApp.SettingsButton.offClick(settingsHandler);
  settingsHandler = null;
  if (visible) {
    settingsHandler = onClick;
    webApp.SettingsButton.onClick(onClick);
    webApp.SettingsButton.show();
  } else {
    webApp.SettingsButton.hide();
  }
}
