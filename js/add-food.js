// Добавление еды: поиск продукта → граммы → запись в дневник.
// Плюс создание, правка и удаление своих продуктов.
// Тот же экран открывается из настроек как «Мои продукты»: там нажатие на продукт
// открывает его правку, а не выбор граммов.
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
let manage = false; // true — экран «Мои продукты» из настроек

function renderProduct(product) {
  const item = $('product-tpl').content.firstElementChild.cloneNode(true);
  const field = (name) => item.querySelector(`[data-field="${name}"]`);
  field('name').textContent = product.n;
  field('info').textContent =
    `${formatInt(product.k)} ккал · ${formatMacros(product, { decimals: true })} на 100 г`;
  field('pick').addEventListener('click', () => (manage ? openProductForm(product) : openPortion(product)));
  const edit = field('edit');
  edit.hidden = manage; // в «Моих продуктах» правка открывается нажатием на сам продукт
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

function openProductList(isManage) {
  manage = isManage;
  $('add-title').textContent = manage ? 'Мои продукты' : 'Добавить еду';
  search.value = '';
  renderProductList();
  openScreen('screen-add');
}

export const openAddFood = () => openProductList(false);
export const openProducts = () => openProductList(true);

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
const deleteButton = $('delete-product');
const sumError = $('pf-sum-error');
const FIELDS = ['name', 'k', 'p', 'f', 'c'];
const MACRO_FIELDS = ['p', 'f', 'c'];
const inputs = Object.fromEntries(FIELDS.map((key) => [key, $(`pf-${key}`)]));
const errorLines = Object.fromEntries(FIELDS.map((key) => [key, $(`pf-${key}-error`)]));
let editing = null; // продукт, который правим, или null для нового

// Ошибка под одним полем (text = null — убрать ошибку)
function setFieldError(key, text) {
  errorLines[key].textContent = text ?? '';
  errorLines[key].hidden = !text;
  if (text) inputs[key].setAttribute('aria-invalid', 'true');
  else inputs[key].removeAttribute('aria-invalid');
}

// Ошибка суммы БЖУ: подсвечиваем все три поля
function setSumError(text) {
  sumError.textContent = text ?? '';
  sumError.hidden = !text;
  for (const key of MACRO_FIELDS) {
    if (text) inputs[key].setAttribute('aria-invalid', 'true');
    else if (errorLines[key].hidden) inputs[key].removeAttribute('aria-invalid');
  }
}

function clearProductErrors() {
  for (const key of FIELDS) setFieldError(key, null);
  setSumError(null);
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

// Когда правишь поле, убираем ошибку только у него (и ошибку суммы, если это БЖУ)
for (const key of FIELDS) {
  inputs[key].addEventListener('input', () => {
    setFieldError(key, null);
    if (MACRO_FIELDS.includes(key)) setSumError(null);
  });
}

productForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const check = validateProduct(Object.fromEntries(FIELDS.map((key) => [key, inputs[key].value])));
  if (!check.ok) {
    for (const key of FIELDS) setFieldError(key, check.errors[key]);
    setSumError(check.errors.sum);
    // Курсор — в первое неверное поле
    const first = FIELDS.find((key) => check.errors[key]) ?? (check.errors.sum ? 'p' : null);
    if (first) inputs[first].focus();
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

  if (editing || manage) {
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
