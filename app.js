'use strict';
(() => {
  const items = window.MENU_ITEMS;
  const labels = {casa:'A cozinha da casa',regional:'Cozinha regional',pizzas:'Pizzas',hamburgueres:'Hambúrgueres',oriental:'Cozinha oriental',sobremesas:'Sobremesas',natal:'Ceia de Natal'};
  const storageKey = 'casagrande-menu-favorites-v1';
  const knownIds = new Set(items.map(item => item.id));
  const highlightIds = new Set(['tabua','pizza','hamburguer','sushi','pudim','pizza-chocolate']);
  let saved = [];
  try { const value = JSON.parse(localStorage.getItem(storageKey) || '[]'); if (Array.isArray(value)) saved = value.filter(id => knownIds.has(id)); } catch { /* Browsing stays available when storage is blocked. */ }
  const favorites = new Set(saved);
  const state = {category:'casa',query:'',favoritesOnly:false};
  const grid = document.querySelector('#menu-grid');
  const highlightGrid = document.querySelector('#highlights-grid');
  const search = document.querySelector('#search-input');
  const clearSearch = document.querySelector('#clear-search');
  const dishDialog = document.querySelector('#dish-dialog');
  const infoDialog = document.querySelector('#info-dialog');
  const dishPhoto = document.querySelector('#dish-image');
  const imageWrap = document.querySelector('#dish-image-wrap');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let selectedItem = null, previousFocus = null, toastTimer;
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;
  function toast(message) {
    const element = document.querySelector('#toast');
    clearTimeout(toastTimer); element.textContent = message; element.classList.add('visible');
    toastTimer = setTimeout(() => element.classList.remove('visible'), 2800);
  }
  function persistFavorites() {
    try { localStorage.setItem(storageKey,JSON.stringify([...favorites])); return true; } catch { return false; }
  }
  function syncFavorites() {
    document.querySelectorAll('.favorite-count').forEach(element => element.textContent = favorites.size);
    document.querySelectorAll('[data-save]').forEach(button => {
      const item = items.find(item => item.id === button.dataset.save);
      const active = favorites.has(item.id);
      button.setAttribute('aria-pressed',String(active));
      button.setAttribute('aria-label',`${active ? 'Remover dos' : 'Salvar nos'} favoritos: ${item.name}`);
    });
    if (selectedItem) {
      const button = document.querySelector('#save-dish'), active = favorites.has(selectedItem.id);
      button.setAttribute('aria-pressed',String(active));
      button.querySelector('span').textContent = active ? 'Salvo nos favoritos' : 'Salvar nos favoritos';
    }
  }
  function toggleFavorite(id) {
    if (!knownIds.has(id)) return;
    const wasSaved = favorites.has(id);
    if (wasSaved) favorites.delete(id); else favorites.add(id);
    const persisted = persistFavorites();
    if (state.favoritesOnly) render(); else syncFavorites();
    document.querySelectorAll(`[data-save="${id}"]`).forEach(button => {
      button.classList.remove('is-changing');
      requestAnimationFrame(() => button.classList.add('is-changing'));
    });
    toast(wasSaved ? 'Prato removido dos favoritos.' : persisted ? 'Prato salvo nos favoritos.' : 'Prato salvo apenas nesta visita.');
  }
  function bindImage(image) {
    const shell = image.closest('.card-photo');
    const finish = () => shell.classList.remove('is-loading');
    image.addEventListener('load',finish,{once:true});
    image.addEventListener('error',() => { finish(); shell.classList.add('is-error'); image.hidden = true; const note=document.createElement('span');note.textContent='Foto indisponível';shell.append(note); },{once:true});
    if (image.complete && image.naturalWidth) finish();
  }
  function renderHighlights() {
    const featured = items.filter(item => highlightIds.has(item.id));
    highlightGrid.innerHTML = featured.map((item,index) => `<article class="highlight-card" style="animation-delay:${index*50}ms">
      <button class="highlight-open" type="button" data-open="${item.id}" aria-label="Ver detalhes de ${escape(item.name)}">
        <div class="highlight-photo"><img src="assets/${item.image}-small.webp" width="520" height="390" alt="${escape(item.alt)}" loading="${index<2?'eager':'lazy'}" decoding="async"></div>
        <span class="highlight-name">${escape(item.name)}</span><span class="highlight-category">${escape(item.group)}</span>
      </button><button class="card-save highlight-save" type="button" data-save="${item.id}" aria-pressed="false">${icon('heart')}</button>
    </article>`).join('');
    highlightGrid.querySelectorAll('img').forEach(bindHighlightImage);
  }
  function bindHighlightImage(image) {
    const shell = image.closest('.highlight-photo');
    image.addEventListener('error',() => { shell.classList.add('is-error'); image.hidden = true; },{once:true});
  }
  function render() {
    const query = normalize(state.query.trim());
    const visible = items.filter(item => {
      const inCategory = state.favoritesOnly ? favorites.has(item.id)
        : state.category === 'casa' ? (query ? true : !item.tags.includes('natal')) : item.tags.includes(state.category);
      return inCategory && (!query || normalize(`${item.name} ${item.description} ${item.group} ${item.tags.join(' ')}`).includes(query));
    });
    document.querySelector('#menu-title').textContent = state.favoritesOnly ? 'Seus favoritos' : query ? 'Resultado da busca' : labels[state.category];
    document.querySelector('#menu-eyebrow').textContent = state.favoritesOnly ? 'GUARDE O QUE DEU VONTADE' : query ? 'ENCONTRE O SEU PRATO' : 'FEITO PARA ESCOLHER COM CALMA';
    document.querySelector('#result-count').textContent = `${visible.length} ${visible.length === 1 ? 'opção' : 'opções'}`;
    document.querySelector('#natal-intro').hidden = state.category !== 'natal' || state.favoritesOnly || Boolean(query);
    clearSearch.hidden = !state.query;
    grid.classList.toggle('natal-grid',visible.length > 0 && visible.every(item => !item.image));
    grid.innerHTML = visible.map((item,index) => `<article class="menu-card ${item.image ? '' : 'text-card'}" style="animation-delay:${Math.min(index,5)*45}ms">
      <button type="button" class="card-open" data-open="${item.id}" aria-label="Ver detalhes de ${escape(item.name)}">
        <div class="card-copy"><span class="card-category">${escape(item.group)}</span><h3 class="card-name">${escape(item.name)}</h3>${item.description ? `<p>${escape(item.description)}</p>` : ''}${item.price != null ? `<span class="card-price">${escape(item.price)}</span>` : ''}</div>
        ${item.image ? `<div class="card-photo is-loading"><img src="assets/${item.image}-small.webp" data-image="${item.image}" width="520" height="390" alt="${escape(item.alt)}" loading="lazy" decoding="async"></div>` : ''}
      </button><button class="card-save" type="button" data-save="${item.id}" aria-pressed="false">${icon('heart')}</button>
    </article>`).join('');
    grid.querySelectorAll('img').forEach(bindImage);
    const empty = document.querySelector('#empty-state'); empty.hidden = visible.length > 0;
    document.querySelector('#empty-title').textContent = state.favoritesOnly && !query ? 'Sua seleção começa aqui.' : 'Nenhum prato encontrado.';
    document.querySelector('#empty-description').textContent = state.favoritesOnly && !query ? 'Toque no coração dos pratos que você quer guardar para ver depois.' : 'Tente outro nome ou explore as categorias da casa.';
    document.querySelectorAll('[data-category]').forEach(button => {
      const active = !state.favoritesOnly && button.dataset.category === state.category;
      button.classList.toggle('active',active); button.setAttribute('aria-pressed',String(active));
    });
    document.querySelector('#favorites-toggle').setAttribute('aria-pressed',String(state.favoritesOnly));
    document.querySelectorAll('[data-bottom]').forEach(button => {
      const active = button.dataset.bottom === (state.favoritesOnly ? 'favorites' : 'menu');
      if (active) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
    });
    syncFavorites();
  }
  function scrollToMenu() {
    const target = document.querySelector('#cardapio');
    const top = window.scrollY + target.getBoundingClientRect().top - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header'));
    window.scrollTo({top:Math.max(0,top),behavior:reduced.matches ? 'instant' : 'smooth'});
  }
  function chooseCategory(category, scroll = false) {
    state.category = category; state.favoritesOnly = false; state.query = ''; search.value = ''; render();
    const button = document.querySelector(`[data-category="${category}"]`), row = button.parentElement;
    const left = button.getBoundingClientRect().left-row.getBoundingClientRect().left+row.scrollLeft-(row.clientWidth-button.offsetWidth)/2;
    row.scrollTo({left,behavior:reduced.matches ? 'instant' : 'smooth'});
    if (scroll) scrollToMenu();
  }
  function showFavorites() { state.favoritesOnly = true; state.query = ''; search.value = ''; render(); scrollToMenu(); }
  document.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click',() => chooseCategory(button.dataset.category,true)));
  document.querySelector('[data-hero-category]').addEventListener('click',() => chooseCategory('oriental',true));
  search.addEventListener('input',() => { state.query = search.value; render(); });
  clearSearch.addEventListener('click',() => { state.query = ''; search.value = ''; render(); search.focus(); });
  document.querySelector('#reset-menu').addEventListener('click',() => chooseCategory('casa',true));
  document.querySelector('#favorites-toggle').addEventListener('click',() => state.favoritesOnly ? chooseCategory('casa',true) : showFavorites());
  document.querySelector('[data-bottom="favorites"]').addEventListener('click',showFavorites);
  document.querySelector('[data-bottom="menu"]').addEventListener('click',() => chooseCategory('casa',true));
  function handleCardAction(event) {
    const save = event.target.closest('[data-save]'), open = event.target.closest('[data-open]');
    if (save) toggleFavorite(save.dataset.save);
    else if (open) showDish(open.dataset.open,open);
  }
  grid.addEventListener('click',handleCardAction);
  highlightGrid.addEventListener('click',handleCardAction);
  function openDialog(dialog,trigger) {
    previousFocus = trigger || document.activeElement;
    dialog.showModal(); document.body.classList.add('dialog-open'); dialog.scrollTop = 0;
  }
  function showDish(id,trigger) {
    selectedItem = items.find(item => item.id === id);
    if (!selectedItem) return;
    const item = selectedItem;
    document.querySelector('#dish-title').textContent = item.name;
    document.querySelector('#dish-category').textContent = item.group;
    document.querySelector('#dish-description').textContent = item.description || 'Uma opção da seleção de Natal do Casa Grande.';
    document.querySelector('#dish-contact').href = `https://wa.me/5587999403835?text=${encodeURIComponent(`Olá! Gostaria de saber o valor e a disponibilidade de ${item.name} no Casa Grande.`)}`;
    dishDialog.classList.toggle('no-photo',!item.image); imageWrap.hidden = !item.image;
    imageWrap.classList.remove('is-error');
    imageWrap.querySelector('.photo-error')?.remove();
    dishPhoto.hidden = false;
    if (item.image) {
      dishPhoto.alt = item.alt; dishPhoto.dataset.image = item.image; dishPhoto.src = `assets/${item.image}.webp`;
    } else dishPhoto.removeAttribute('src');
    syncFavorites(); openDialog(dishDialog,trigger);
  }
  dishPhoto.addEventListener('error',() => {
    if (!dishPhoto.getAttribute('src')) return;
    imageWrap.classList.add('is-error'); dishPhoto.hidden = true;
    const note = document.createElement('p'); note.className = 'photo-error'; note.textContent = 'Não foi possível carregar a foto.'; imageWrap.append(note);
  });
  document.querySelector('#save-dish').addEventListener('click',() => { if (selectedItem) toggleFavorite(selectedItem.id); });
  document.querySelectorAll('[data-info]').forEach(button => button.addEventListener('click',() => openDialog(infoDialog,button)));
  [dishDialog,infoDialog].forEach(dialog => {
    dialog.querySelector('.dialog-close').addEventListener('click',() => dialog.close());
    dialog.addEventListener('click',event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener('close',() => {
      document.body.classList.remove('dialog-open');
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
      else { const title=document.querySelector('#menu-title');title.tabIndex=-1;title.focus({preventScroll:true}); }
    });
  });
  document.querySelector('#share-menu').addEventListener('click',async () => {
    const url = new URL('./',location.href).href;
    try {
      if (navigator.share) await navigator.share({title:'Casa Grande Prime · Cardápio',url});
      else if (navigator.clipboard) { await navigator.clipboard.writeText(url); toast('Link do cardápio copiado.'); }
      else toast('Copie o endereço do navegador para compartilhar.');
    } catch (error) { if (error.name !== 'AbortError') toast('Copie o endereço do navegador para compartilhar.'); }
  });
  addEventListener('storage',event => {
    if (event.key !== storageKey) return;
    try { const value=JSON.parse(event.newValue || '[]');if(!Array.isArray(value))return;favorites.clear();value.filter(id=>knownIds.has(id)).forEach(id=>favorites.add(id));render(); } catch { /* Ignore malformed stored data. */ }
  });
  renderHighlights();
  render();
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) window.scrollTo({top:0,left:0,behavior:'instant'});
})();
