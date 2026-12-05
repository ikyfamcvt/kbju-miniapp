// Короткая подсказка внизу экрана. Можно добавить кнопку (например, «Вернуть»).
const toast = document.getElementById('toast');
let timer;

export function showToast(text, action) {
  const message = document.createElement('span');
  message.textContent = text;
  toast.replaceChildren(message);

  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'toast-action';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      hideToast();
      action.onClick();
    });
    toast.append(button);
  }

  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(hideToast, action ? 5000 : 2500);
}

export function hideToast() {
  clearTimeout(timer);
  toast.hidden = true;
}

// Понятный текст для ошибок сохранения
export function showSaveError(error) {
  console.error(error);
  if (error?.code === 'too_long') showToast('В этом дне слишком много записей, новая не помещается');
  else showToast('Не удалось сохранить. Попробуй ещё раз');
}
