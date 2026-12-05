// Экран «Задать норму» для белка, жиров или углеводов (кнопка на вкладке «БЖУ»).
// Полноценные настройки целей появятся на этапе 6.
import { state } from './state.js';
import { saveSettings } from './settings.js';
import { validateGoal } from './validate.js';
import { openScreen, back } from './navigation.js';
import { showToast, showSaveError } from './toast.js';

const $ = (id) => document.getElementById(id);
const TITLES = { p: 'Норма белка', f: 'Норма жиров', c: 'Норма углеводов' };

const input = $('goal-value');
const errorLine = $('goal-value-error');
let editingKey = null;
let onSaved = () => {};

function setError(text) {
  errorLine.textContent = text ?? '';
  errorLine.hidden = !text;
  if (text) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

export function openGoalEditor(key) {
  editingKey = key;
  $('goal-title').textContent = TITLES[key];
  input.value = state.settings.goals[key].value ?? '';
  setError(null);
  openScreen('screen-goal');
  input.focus();
}

export function initGoalEditor({ onSave }) {
  onSaved = onSave;
  input.addEventListener('input', () => setError(null));

  $('goal-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const check = validateGoal(input.value, 'grams');
    if (!check.ok) {
      setError(check.error);
      input.focus();
      return;
    }

    const goals = { ...state.settings.goals, [editingKey]: { on: true, value: check.value, calc: false } };
    const settings = { ...state.settings, goals };
    try {
      await saveSettings(settings);
    } catch (error) {
      showSaveError(error);
      return;
    }
    state.settings = settings;
    back();
    onSaved();
    showToast('Норма сохранена');
  });
}
