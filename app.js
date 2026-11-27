'use strict';

const $ = id => document.getElementById(id);
const steps = [...document.querySelectorAll('.progress li')];
const storageKey = 'tea-lottery-offline-round-v1';
const cardKey = name => name.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
const menus = new Map(Object.entries(teaMenus).map(([brand, items]) => [
  brand, [...new Map(items.map(item => [cardKey(item), item])).values()],
]));
const history = loadHistory();
const usedBrands = new Set(history.brands);
const usedDrinks = new Set(history.drinks);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let phase = 'brand';
let view = 'ready';
let selectedBrand = '';
let offer = '';

function loadHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return {
      brands: Array.isArray(saved?.brands) ? saved.brands.filter(brand => menus.has(brand)) : [],
      drinks: Array.isArray(saved?.drinks) ? saved.drinks.filter(drink => typeof drink === 'string') : [],
    };
  } catch {
    return { brands: [], drinks: [] };
  }
}

function saveHistory() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ brands: [...usedBrands], drinks: [...usedDrinks] }));
  } catch { /* Local file storage is browser-dependent. */ }
}

function options() {
  return phase === 'brand'
    ? [...menus.keys()].filter(brand => !usedBrands.has(brand))
    : (menus.get(selectedBrand) ?? []).filter(drink => !usedDrinks.has(cardKey(drink)));
}

function render() {
  const isBrand = phase === 'brand';
  const result = view === 'result';
  const final = view === 'final';
  const empty = view === 'empty';
  const busy = view === 'shuffling';
  const count = options().length;
  const step = isBrand ? 0 : 1;

  steps.forEach((element, index) => {
    const current = !final && index === step;
    element.classList.toggle('done', final || index < step);
    element.classList.toggle('current', current);
    if (current) element.setAttribute('aria-current', 'step');
    else element.removeAttribute('aria-current');
  });

  $('board').dataset.view = view;
  $('board').setAttribute('aria-busy', String(busy));
  $('stage').textContent = final ? '抽签完成' : isBrand ? '品牌牌堆' : '饮品牌堆';
  $('remaining').textContent = '剩余 ' + count + ' 张';
  $('remaining').hidden = final;
  $('reveal').hidden = !result && !final && !empty;
  $('result-label').textContent = empty ? '' : isBrand ? '抽中的品牌' : selectedBrand;
  $('result-title').textContent = empty ? '无可抽取的卡牌' : offer;
  $('greeting').hidden = !final;
  $('primary').disabled = busy;
  $('primary').hidden = empty && !isBrand;
  $('retry').hidden = !result && !(final && count);
  $('retry').textContent = final ? '继续抽这家饮品' : count ? '再抽一次' : '放弃这张';
  $('back').hidden = isBrand || busy || final;

  let instruction = isBrand ? '奶茶、果茶、咖啡' : selectedBrand + ' · 品牌参考菜单';
  let action = isBrand ? '抽品牌' : '抽饮品';
  if (busy) {
    instruction = '正在洗牌…'; action = '抽取中…';
  } else if (empty) {
    instruction = isBrand ? '本轮的品牌牌堆已空' : selectedBrand + '本轮的饮品牌堆已空';
    action = '开启新一轮';
  } else if (final) {
    instruction = '今天就喝这一杯'; action = '继续抽品牌';
  } else if (result) {
    if (!count) instruction = '这是最后一张';
    action = isBrand ? '选这个品牌' : '就喝这一杯';
  }
  $('instruction').textContent = instruction;
  $('primary-text').textContent = action;
}

function showResult() {
  render();
  $('result-title').focus({ preventScroll: true });
}

function ready() {
  offer = '';
  view = options().length ? 'ready' : 'empty';
  if (view === 'empty') showResult();
  else { render(); $('primary').focus({ preventScroll: true }); }
}

function backToBrands() {
  phase = 'brand';
  selectedBrand = '';
  ready();
}

function draw() {
  if (view === 'shuffling') return;
  const pool = options();
  if (!pool.length) { ready(); return; }

  offer = pool[Math.floor(Math.random() * pool.length)];
  view = 'shuffling';
  render();
  setTimeout(() => {
    if (phase === 'brand') usedBrands.add(offer);
    else usedDrinks.add(cardKey(offer));
    saveHistory();
    view = 'result';
    showResult();
  }, reducedMotion.matches ? 0 : 900);
}

$('retry').addEventListener('click', draw);
$('back').addEventListener('click', backToBrands);
$('primary').addEventListener('click', () => {
  if (view === 'shuffling') return;
  if (view === 'final') { backToBrands(); return; }
  if (view === 'empty' && phase === 'brand') {
    usedBrands.clear();
    usedDrinks.clear();
    saveHistory();
    ready();
    return;
  }
  if (view === 'result' && phase === 'brand') {
    selectedBrand = offer;
    phase = 'drink';
    ready();
    return;
  }
  if (view === 'result') {
    view = 'final';
    showResult();
    $('announcement').textContent = selectedBrand + '，' + offer + '。祝您用餐愉快';
    return;
  }
  draw();
});

if (!options().length) view = 'empty';
render();
