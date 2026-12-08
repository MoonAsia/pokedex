(function () {
  'use strict';

  const DATA = Array.isArray(window.POKEDEX_DATA) ? window.POKEDEX_DATA : [];
  const byId = new Map(DATA.map(function (p) { return [p.id, p]; }));
  const PAGE_SIZE = 60;

  const TYPES = {
    normal:   { cn: '一般', color: '#a8a878', fg: '#16203a' },
    fire:     { cn: '火',   color: '#ee6b3b', fg: '#ffffff' },
    water:    { cn: '水',   color: '#5b8def', fg: '#ffffff' },
    electric: { cn: '电',   color: '#f2c53d', fg: '#16203a' },
    grass:    { cn: '草',   color: '#66b85c', fg: '#ffffff' },
    ice:      { cn: '冰',   color: '#8fd4d4', fg: '#16203a' },
    fighting: { cn: '格斗', color: '#c4533f', fg: '#ffffff' },
    poison:   { cn: '毒',   color: '#a35aa6', fg: '#ffffff' },
    ground:   { cn: '地面', color: '#dcc06a', fg: '#16203a' },
    flying:   { cn: '飞行', color: '#9c9ae0', fg: '#ffffff' },
    psychic:  { cn: '超能力', color: '#ef6f9c', fg: '#ffffff' },
    bug:      { cn: '虫',   color: '#a8b83c', fg: '#ffffff' },
    rock:     { cn: '岩石', color: '#b9a55c', fg: '#ffffff' },
    ghost:    { cn: '幽灵', color: '#7665a8', fg: '#ffffff' },
    dragon:   { cn: '龙',   color: '#7465d8', fg: '#ffffff' },
    dark:     { cn: '恶',   color: '#6b5b52', fg: '#ffffff' },
    steel:    { cn: '钢',   color: '#b5bfd2', fg: '#16203a' },
    fairy:    { cn: '妖精', color: '#ee9db3', fg: '#16203a' }
  };

  const GEN_LABELS = ['', '第一世代', '第二世代', '第三世代', '第四世代', '第五世代', '第六世代', '第七世代', '第八世代', '第九世代'];
  const STAT_LABELS = [['hp', 'HP'], ['atk', '攻击'], ['def', '防御'], ['spAtk', '特攻'], ['spDef', '特防'], ['speed', '速度']];
  const TRIGGER_LABELS = { 'level-up': '升级', trade: '交换', 'use-item': '道具', other: '特殊', base: '' };

  const el = {
    search: document.getElementById('search'),
    genFilters: document.getElementById('genFilters'),
    typeFilters: document.getElementById('typeFilters'),
    sort: document.getElementById('sort'),
    favOnly: document.getElementById('favOnly'),
    resetBtn: document.getElementById('resetBtn'),
    resultCount: document.getElementById('resultCount'),
    grid: document.getElementById('grid'),
    empty: document.getElementById('empty'),
    emptyReset: document.getElementById('emptyReset'),
    loadMore: document.getElementById('loadMore'),
    favCount: document.getElementById('favCount'),
    themeToggle: document.getElementById('themeToggle'),
    modal: document.getElementById('modal'),
    detailContent: document.getElementById('detailContent')
  };

  const state = {
    query: '',
    gen: 'all',
    type: 'all',
    sort: 'id',
    favOnly: false,
    favorites: readFavorites(),
    filtered: [],
    shown: 0,
    currentId: null
  };

  function readFavorites() {
    try {
      const raw = JSON.parse(localStorage.getItem('pokedex:favorites') || '[]');
      return new Set(Array.isArray(raw) ? raw : []);
    } catch (e) { return new Set(); }
  }

  function saveFavorites() {
    try { localStorage.setItem('pokedex:favorites', JSON.stringify(Array.from(state.favorites))); } catch (e) { }
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad(n) { return String(n).padStart(4, '0'); }

  function typeMeta(key) { return TYPES[key] || TYPES.normal; }

  function styleVars(p) {
    const m = typeMeta(p.types && p.types[0]);
    const h = m.color.replace('#', '');
    const rgb = [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }).join(',');
    return '--t:' + m.color + ';--t-rgb:' + rgb + ';--t-fg:' + m.fg;
  }

  function totalStats(p) {
    if (!p.stats) return 0;
    return STAT_LABELS.reduce(function (sum, s) { return sum + (Number(p.stats[s[0]]) || 0); }, 0);
  }

  function typeBadges(types) {
    return (types || []).map(function (t) {
      const m = typeMeta(t);
      return '<span class="type-badge" style="--t:' + m.color + ';--t-fg:' + m.fg + '">' + esc(m.cn) + '</span>';
    }).join('');
  }

  function imageHTML(p, className) {
    if (!p.sprite) return '';
    return '<img class="' + (className || '') + '" src="' + esc(p.sprite) + '" alt="' + esc(p.cn) + '" loading="lazy">';
  }

  function cardHTML(p) {
    const fav = state.favorites.has(p.id);
    const total = totalStats(p);
    const rare = p.legendary || p.mythical
      ? '<span class="legend-mark">' + (p.legendary ? '传说' : '幻之') + '</span>' : '';
    return '<article class="card" data-id="' + p.id + '" tabindex="0" role="button" ' +
      'aria-label="查看' + esc(p.cn) + '详情" style="' + styleVars(p) + '">' +
      '<div class="card-top">' +
        '<span class="card-num">#' + pad(p.id) + '</span>' +
        '<button type="button" class="card-fav' + (fav ? ' active' : '') + '" data-fav="' + p.id + '" ' +
          'aria-label="' + (fav ? '取消收藏' : '收藏') + esc(p.cn) + '" title="' + (fav ? '取消收藏' : '收藏') + '">♥</button>' +
      '</div>' +
      '<div class="card-art">' +
        '<span class="art-fallback">#' + pad(p.id) + '</span>' +
        imageHTML(p) +
      '</div>' +
      '<div class="card-body">' +
        '<h3>' + esc(p.cn) + '</h3>' +
        '<p class="en">' + esc(p.name) + '</p>' +
        '<div class="type-list">' + typeBadges(p.types) + '</div>' +
      '</div>' +
      '<div class="card-foot"><span>种族值 ' + total + '</span>' +
        '<span class="mini-bar"><i style="width:' + Math.min(100, total / 720 * 100) + '%"></i></span></div>' +
      rare +
    '</article>';
  }

  function renderFilters() {
    const gens = ['<button type="button" class="chip active" data-gen="all">全部世代</button>'];
    for (let i = 1; i <= 9; i++) {
      gens.push('<button type="button" class="chip" data-gen="' + i + '">' + GEN_LABELS[i] + '</button>');
    }
    el.genFilters.innerHTML = gens.join('');

    const types = ['<button type="button" class="chip active" data-type="all">全部属性</button>'];
    Object.keys(TYPES).forEach(function (key) {
      const m = TYPES[key];
      types.push('<button type="button" class="chip" data-type="' + key + '" style="--t:' + m.color + '">' +
        '<span class="type-dot"></span>' + esc(m.cn) + '</button>');
    });
    el.typeFilters.innerHTML = types.join('');
  }

  function matches(p) {
    if (state.gen !== 'all' && p.gen !== state.gen) return false;
    if (state.type !== 'all' && !(p.types || []).includes(state.type)) return false;
    if (state.favOnly && !state.favorites.has(p.id)) return false;
    if (!state.query) return true;
    const searchable = [pad(p.id), String(p.id), p.name, p.cn, p.genus, GEN_LABELS[p.gen] || '']
      .concat(p.types || [])
      .concat((p.types || []).map(function (t) { return typeMeta(t).cn; }))
      .join(' ').toLowerCase();
    return searchable.includes(state.query);
  }

  function sortData(a, b) {
    switch (state.sort) {
      case 'id-desc': return b.id - a.id;
      case 'name': return String(a.cn).localeCompare(String(b.cn), 'zh-Hans-CN');
      case 'total': return totalStats(b) - totalStats(a) || a.id - b.id;
      case 'height': return (b.height || 0) - (a.height || 0) || a.id - b.id;
      case 'weight': return (b.weight || 0) - (a.weight || 0) || a.id - b.id;
      default: return a.id - b.id;
    }
  }

  function appendCards() {
    if (state.shown >= state.filtered.length) return;
    const slice = state.filtered.slice(state.shown, state.shown + PAGE_SIZE);
    const frag = document.createDocumentFragment();
    slice.forEach(function (p) {
      const holder = document.createElement('div');
      holder.innerHTML = cardHTML(p);
      frag.appendChild(holder.firstElementChild);
    });
    el.grid.appendChild(frag);
    state.shown += slice.length;
    const done = state.shown >= state.filtered.length;
    el.loadMore.hidden = done;
    el.loadMore.textContent = done
      ? '已经到底啦 · 共 ' + state.filtered.length + ' 只'
      : '已显示 ' + state.shown + ' / ' + state.filtered.length + ' · 继续向下滚动';
  }

  function applyFilters() {
    state.query = el.search.value.trim().replace(/^#/, '').toLowerCase();
    state.filtered = DATA.filter(matches).sort(sortData);
    state.shown = 0;
    el.grid.innerHTML = '';
    if (!state.filtered.length) {
      el.empty.hidden = false;
      el.loadMore.hidden = true;
    } else {
      el.empty.hidden = true;
      appendCards();
    }
    const suffix = state.filtered.length === DATA.length ? ' · 全部收录' : '';
    el.resultCount.textContent = '找到 ' + state.filtered.length + ' 只宝可梦' + suffix;
  }

  function resetFilters() {
    el.search.value = '';
    state.gen = 'all';
    state.type = 'all';
    state.sort = 'id';
    state.favOnly = false;
    el.sort.value = 'id';
    el.favOnly.checked = false;
    el.genFilters.querySelectorAll('.chip').forEach(function (b) { b.classList.toggle('active', b.dataset.gen === 'all'); });
    el.typeFilters.querySelectorAll('.chip').forEach(function (b) { b.classList.toggle('active', b.dataset.type === 'all'); });
    applyFilters();
  }

  function updateFavCount() {
    el.favCount.textContent = '收藏 ' + state.favorites.size;
  }

  function syncFavoriteUI(id) {
    const fav = state.favorites.has(id);
    el.grid.querySelectorAll('.card[data-id="' + id + '"] [data-fav]').forEach(function (btn) {
      btn.classList.toggle('active', fav);
      btn.setAttribute('aria-label', (fav ? '取消收藏' : '收藏') + (byId.get(id) || {}).cn);
    });
    const detailBtn = el.detailContent.querySelector('[data-detail-fav]');
    if (detailBtn && state.currentId === id) {
      detailBtn.classList.toggle('active', fav);
      detailBtn.innerHTML = '<span aria-hidden="true">' + (fav ? '♥' : '♡') + '</span>' + (fav ? '已收藏' : '加入收藏');
    }
    updateFavCount();
    if (state.favOnly) applyFilters();
  }

  function toggleFavorite(id) {
    if (state.favorites.has(id)) state.favorites.delete(id);
    else state.favorites.add(id);
    saveFavorites();
    syncFavoriteUI(id);
  }

  function evoLabel(e, index) {
    if (!index) return '';
    if (e.trigger === 'level-up' && e.level) return 'Lv.' + e.level + ' 升级';
    if (e.trigger === 'use-item') return '使用道具';
    if (e.trigger === 'trade') return '通信交换';
    return TRIGGER_LABELS[e.trigger] || '特殊条件';
  }

  function evolutionHTML(p) {
    const chain = p.evo || [];
    if (chain.length < 2) return '<p class="detail-desc">这只宝可梦没有进一步进化。</p>';
    return '<div class="evo-list">' + chain.map(function (e, i) {
      const target = byId.get(e.id);
      if (!target) return '';
      return '<button type="button" class="evo-item' + (e.id === p.id ? ' current' : '') + '" data-evo="' + e.id + '">' +
        imageHTML(target) +
        '<span>' + esc(target.cn) + '</span>' +
        '<small>#' + pad(e.id) + (i ? ' · ' + esc(evoLabel(e, i)) : '') + '</small>' +
      '</button>';
    }).join('') + '</div>';
  }

  function detailHTML(p) {
    const fav = state.favorites.has(p.id);
    const total = totalStats(p);
    const extra = p.legendary ? ' · 传说宝可梦' : (p.mythical ? ' · 幻之宝可梦' : '');
    const stats = STAT_LABELS.map(function (s) {
      const value = Number(p.stats[s[0]]) || 0;
      return '<div class="stat-row"><span>' + s[1] + '</span>' +
        '<span class="stat-track"><i class="stat-fill" style="width:' + Math.min(100, value / 255 * 100) + '%"></i></span>' +
        '<strong>' + value + '</strong></div>';
    }).join('');
    return '<div class="detail-hero" style="' + styleVars(p) + '">' +
        '<div class="detail-art">' +
          '<span class="detail-fallback">#' + pad(p.id) + '</span>' + imageHTML(p) +
        '</div>' +
        '<div class="detail-info">' +
          '<p class="detail-num">NO. ' + pad(p.id) + ' · ' + esc(GEN_LABELS[p.gen] || '') + '</p>' +
          '<h2 id="detailName">' + esc(p.cn) + '<small>' + esc(p.name) + '</small></h2>' +
          '<p class="detail-genus">' + esc(p.genus || '宝可梦') + extra + '</p>' +
          '<div class="type-list">' + typeBadges(p.types) + '</div>' +
          '<button type="button" class="detail-fav' + (fav ? ' active' : '') + '" data-detail-fav="' + p.id + '">' +
            '<span aria-hidden="true">' + (fav ? '♥' : '♡') + '</span>' + (fav ? '已收藏' : '加入收藏') +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="detail-body">' +
        '<div class="detail-grid">' +
          '<section class="detail-section">' +
            '<h4>图鉴介绍</h4>' +
            '<p class="detail-desc">' + esc(p.desc || '暂无图鉴介绍。') + '</p>' +
            '<div class="detail-meta">' +
              '<div class="meta-box"><span>身高</span><strong>' + esc(p.height) + ' m</strong></div>' +
              '<div class="meta-box"><span>体重</span><strong>' + esc(p.weight) + ' kg</strong></div>' +
              '<div class="meta-box"><span>属性</span><strong>' + (p.types || []).map(function (t) { return typeMeta(t).cn; }).join(' / ') + '</strong></div>' +
            '</div>' +
          '</section>' +
          '<section class="detail-section">' +
            '<h4>种族值</h4>' + stats +
            '<div class="stat-total"><span>种族值总和</span><strong>' + total + '</strong></div>' +
          '</section>' +
        '</div>' +
        '<section class="detail-section evo-section">' +
          '<h4>进化路线</h4>' + evolutionHTML(p) +
        '</section>' +
      '</div>';
  }

  function openDetail(id) {
    const p = byId.get(Number(id));
    if (!p) return;
    state.currentId = p.id;
    el.detailContent.innerHTML = detailHTML(p);
    el.modal.hidden = false;
    document.body.style.overflow = 'hidden';
    el.modal.querySelector('.modal-close').focus();
  }

  function closeModal() {
    el.modal.hidden = true;
    state.currentId = null;
    document.body.style.overflow = '';
  }

  function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('pokedex:theme', theme); } catch (e) { }
    el.themeToggle.setAttribute('aria-label', theme === 'dark' ? '切换浅色模式' : '切换深色模式');
    el.themeToggle.title = theme === 'dark' ? '切换浅色模式' : '切换深色模式';
  }

  function bindEvents() {
    el.search.addEventListener('input', applyFilters);

    el.genFilters.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-gen]');
      if (!btn) return;
      state.gen = btn.dataset.gen;
      el.genFilters.querySelectorAll('.chip').forEach(function (b) { b.classList.toggle('active', b === btn); });
      applyFilters();
    });

    el.typeFilters.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-type]');
      if (!btn) return;
      state.type = btn.dataset.type;
      el.typeFilters.querySelectorAll('.chip').forEach(function (b) { b.classList.toggle('active', b === btn); });
      applyFilters();
    });

    el.sort.addEventListener('change', function () { state.sort = el.sort.value; applyFilters(); });
    el.favOnly.addEventListener('change', function () { state.favOnly = el.favOnly.checked; applyFilters(); });
    el.resetBtn.addEventListener('click', resetFilters);
    el.emptyReset.addEventListener('click', resetFilters);

    el.grid.addEventListener('click', function (e) {
      const favBtn = e.target.closest('[data-fav]');
      if (favBtn) { e.stopPropagation(); toggleFavorite(Number(favBtn.dataset.fav)); return; }
      const card = e.target.closest('.card[data-id]');
      if (card) openDetail(Number(card.dataset.id));
    });

    el.grid.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) {
        e.preventDefault();
        openDetail(Number(e.target.dataset.id));
      }
    });

    el.grid.addEventListener('error', function (e) {
      if (e.target.tagName === 'IMG') e.target.classList.add('img-error');
    }, true);
    el.detailContent.addEventListener('error', function (e) {
      if (e.target.tagName === 'IMG') e.target.classList.add('img-error');
    }, true);

    el.detailContent.addEventListener('click', function (e) {
      const favBtn = e.target.closest('[data-detail-fav]');
      if (favBtn) { toggleFavorite(Number(favBtn.dataset.detailFav)); return; }
      const evoBtn = e.target.closest('[data-evo]');
      if (evoBtn) openDetail(Number(evoBtn.dataset.evo));
    });

    el.modal.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) closeModal();
    });

    el.themeToggle.addEventListener('click', function () {
      setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!el.modal.hidden) closeModal();
        else if (document.activeElement === el.search) el.search.blur();
      }
      if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/i.test(document.activeElement.tagName)) {
        e.preventDefault();
        el.search.focus();
      }
    });

    window.addEventListener('scroll', function () {
      if (el.modal.hidden && window.innerHeight + window.scrollY >= document.body.offsetHeight - 600) {
        appendCards();
      }
    }, { passive: true });
  }

  function init() {
    setTheme(localStorage.getItem('pokedex:theme') ||
      (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    renderFilters();
    bindEvents();
    updateFavCount();
    if (!DATA.length) {
      el.resultCount.textContent = '图鉴数据载入失败，请确认 data.js 存在。';
      return;
    }
    applyFilters();
  }

  init();
})();
