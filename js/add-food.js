// Добавление еды: поиск продукта → граммы → запись в дневник.
// Плюс создание, правка и удаление своих продуктов.
import { state } from './state.js';
import { saveProduct, deleteProduct, newId, byName } from './data.js';
import { portion } from './calc.js';
import { validateProduct, validateGrams } from './validate.js';
import { formatInt, formatDecimal, formatMacros } from './format.js';
import { openScreen, replaceScreen, back, backToMain } from './navigation.js';
import { showToast, showSaveError } from './toast.js';
import { confirmDialog } from './telegram.js';
import { addEntry } from './diary.js';

const $ = (id) => document.getElementById(id);

// ================= Экран «Добавить еду» =================
const search = $('product-search');
const list = $('product-list');
const productsEmpty = $('products-empty');

function renderProduct(product) {
  const item = $('product-tpl').content.firstElementChild.cloneNode(true);
  const field = (name) => item.querySelector(`[data-field="${name}"]`);
  field('name').textContent = product.n;
  field('info').textContent =
    `${formatInt(product.k)} ккал · ${formatMacros(product, { decimals: true })} на 100 г`;
  field('pick').addEventListener('click', () => openPortion(product));
  const edit = field('edit');
  edit.setAttribute('aria-label', `Изменить продукт «${product.n}»`);
  edit.addEventListener('click', () => openProductForm(product));
  return item;
}

function renderProductList() {
  // Поиск по подстроке без учёта регистра
  const query = search.value.trim().toLocaleLowerCase('ru');
  const found = state.products.filter((p) => p.n.toLocaleLowerCase('ru').includes(query));
  list.replaceChildren(...found.map(renderProduct));

  if (state.products.length === 0) {
    productsEmpty.textContent = 'Продуктов пока нет. Нажми «Новый продукт», чтобы добавить первый.';
  } else if (found.length === 0) {
    productsEmpty.textContent = 'Ничего не нашлось. Можно создать новый продукт.';
  }
  productsEmpty.hidden = found.length > 0;
}

export function openAddFood() {
  search.value = '';
  renderProductList();
  openScreen('screen-add');
}

// ================= Экран «Сколько граммов» =================
const portionForm = $('portion-form');
const gramsInput = $('portion-grams');
const portionError = $('portion-error');
const chips = portionForm.querySelectorAll('.chip');
let selected = null; // выбранный продукт

function renderPortion() {
  const check = validateGrams(gramsInput.value);
  const values = portion(selected, check.ok ? check.value : 0);
  $('portion-kcal').textContent = `${formatInt(values.k)} ккал`;
  $('portion-macros').textContent = formatMacros(values);
  for (const chip of chips) {
    chip.setAttribute('aria-pressed', String(check.ok && Number(chip.dataset.grams) === check.value));
  }
  portionError.hidden = true;
  gramsInput.removeAttribute('aria-invalid');
}

function openPortion(product, { replace = false } = {}) {
  selected = product;
  $('portion-title').textContent = product.n;
  $('portion-per100').textContent =
    `На 100 г: ${formatInt(product.k)} ккал · ${formatMacros(product, { decimals: true })}`;
  gramsInput.value = '100';
  renderPortion();
  if (replace) replaceScreen('screen-portion');
  else openScreen('screen-portion');
}

gramsInput.addEventListener('input', renderPortion);

for (const chip of chips) {
  chip.addEventListener('click', () => {
    gramsInput.value = chip.dataset.grams;
    renderPortion();
  });
}

portionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const check = validateGrams(gramsInput.value);
  if (!check.ok) {
    portionError.textContent = check.error;
    portionError.hidden = false;
    gramsInput.setAttribute('aria-invalid', 'true');
    gramsInput.focus();
    return;
  }

  // Запись хранит копию значений на момент добавления
  const entry = { i: newId(), n: selected.n, g: check.value, ...portion(selected, check.value) };
  try {
    await addEntry(entry);
  } catch (error) {
    showSaveError(error);
    return;
  }
  backToMain();
  showToast(`Добавлено: ${entry.n}`);
});

// ================= Экран «Новый продукт» / «Изменить продукт» =================
const productForm = $('product-form');
const productError = $('product-error');
const deleteButton = $('delete-product');
const inputs = {
  name: $('pf-name'),
  k: $('pf-k'),
  p: $('pf-p'),
  f: $('pf-f'),
  c: $('pf-c'),
};
let editing = null; // продукт, который правим, или null для нового

function clearProductErrors() {
  productError.hidden = true;
  for (const input of Object.values(inputs)) input.removeAttribute('aria-invalid');
}

function openProductForm(product = null, prefillName = '') {
  editing = product;
  $('product-form-title').textContent = product ? 'Изменить продукт' : 'Новый продукт';
  inputs.name.value = product ? product.n : prefillName;
  for (const key of ['k', 'p', 'f', 'c']) {
    inputs[key].value = product ? formatDecimal(product[key]).replace(/\s/g, '') : '';
  }
  deleteButton.hidden = !product;
  clearProductErrors();
  openScreen('screen-product');
}

productForm.addEventListener('input', clearProductErrors);

productForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const check = validateProduct({
    name: inputs.name.value,
    k: inputs.k.value,
    p: inputs.p.value,
    f: inputs.f.value,
    c: inputs.c.value,
  });
  if (!check.ok) {
    productError.textContent = check.error;
    productError.hidden = false;
    inputs[check.field].setAttribute('aria-invalid', 'true');
    inputs[check.field].focus();
    return;
  }

  const product = { id: editing ? editing.id : newId(), ...check.value };
  try {
    await saveProduct(product);
  } catch (error) {
    showSaveError(error);
    return;
  }

  state.products = [...state.products.filter((p) => p.id !== product.id), product].sort(byName);
  renderProductList();

  if (editing) {
    back();
    showToast('Продукт сохранён');
  } else {
    // Новый продукт — сразу переходим к выбору граммов
    openPortion(product, { replace: true });
  }
});

deleteButton.addEventListener('click', async () => {
  const product = editing;
  const ok = await confirmDialog(`Удалить продукт «${product.n}»? Записи в дневнике останутся.`);
  if (!ok) return;
  try {
    await deleteProduct(product.id);
  } catch (error) {
    showSaveError(error);
    return;
  }
  state.products = state.products.filter((p) => p.id !== product.id);
  renderProductList();
  back();
  showToast('Продукт удалён');
});

// ================= Кнопки =================
$('new-product').addEventListener('click', () => openProductForm(null, search.value.trim()));
search.addEventListener('input', renderProductList);

for (const button of document.querySelectorAll('.back-btn')) {
  button.addEventListener('click', back);
}
