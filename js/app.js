/* ==========================================================================
   玄境 25 · Application controller
   Hash-routed SPA. All computation and persistence happen locally.
   ========================================================================== */
(function () {
  'use strict';

  const { Storage, Bazi, Yijing, Tarot, TarotArt, MBTI, Share, Memory, AIReport } = window.Xuanjing;
  const DATA = window.XUANJING_DATA;
  const CONFIG = window.XUANJING_CONFIG;
  const app = document.getElementById('app-main');
  const modalRoot = document.getElementById('modal-root');
  const toastRoot = document.getElementById('toast-root');
  const sidebar = document.getElementById('sidebar');
  const drawerBackdrop = document.getElementById('drawer-backdrop');
  const menuButton = document.querySelector('.menu-toggle');

  const ROUTES = {
    home: { label: '玄境总览', eyebrow: 'ORIENTAL COSMOLOGY · TAROT · AI', title: '玄境总览' },
    bazi: { label: '生辰八字', eyebrow: '01 / CALENDRICAL MIRROR', title: '四柱与五行' },
    yijing: { label: '周易六十四卦', eyebrow: '02 / BOOK OF CHANGES', title: '卦象与变化' },
    tarot: { label: '塔罗七十八牌', eyebrow: '03 / SYMBOLIC MIRROR', title: '图像与象征' },
    mbti: { label: 'MBTI 十六人格', eyebrow: '04 / PSYCHOLOGICAL MIRROR', title: '性格与倾向' },
    report: { label: 'AI 融合报告', eyebrow: '05 / MULTI MIRRORS', title: '融合报告' },
    memory: { label: '个人记忆', eyebrow: '06 / LOCAL MEMORY', title: '个人记忆' },
    history: { label: '历史报告', eyebrow: '07 / LOCAL ARCHIVE', title: '历史报告' },
    share: { label: '抽卡结果', eyebrow: 'SHARED DRAW / 分享', title: '抽卡结果' }
  };
  const ELEMENT_CLASS = { 木: 'el-wood', 火: 'el-fire', 土: 'el-earth', 金: 'el-metal', 水: 'el-water' };
  const ELEMENT_BG = { 木: 'el-bg-wood', 火: 'el-bg-fire', 土: 'el-bg-earth', 金: 'el-bg-metal', 水: 'el-bg-water' };
  const SUIT_ICON = { wands: '♣', cups: '♡', swords: '†', pentacles: '✦' };
  const TOPIC_OPTIONS = [
    { key: 'career', label: '事业与选择' }, { key: 'relationship', label: '关系与连接' },
    { key: 'growth', label: '自我成长' }, { key: 'decision', label: '重要抉择' },
    { key: 'learning', label: '学习与创作' }, { key: 'wealth', label: '财富与资源' },
    { key: 'body', label: '身心节律' }, { key: 'family', label: '家庭与归属' }
  ];

  const state = {
    route: 'home',
    bazi: null,
    baziSample: false,
    baziForm: { date: '', hour: '', minute: '', timezone: '8', rule: 'zi00' },
    baziErrors: [],
    yijing: null,
    yijingSample: false,
    yijingQuestion: '',
    yijingDrawing: false,
    yijingTimer: null,
    tarot: null,
    tarotSample: false,
    tarotSpread: 'three',
    tarotFilter: 'all',
    tarotQuery: '',
    tarotDrawing: false,
    tarotRevealing: false,
    tarotTimer: null,
    mbti: null,
    mbtiSample: false,
    mbtiQuiz: { EI: '', SN: '', TF: '', JP: '' },
    report: null,
    reportSaved: false,
    reportDraft: { question: '', style: '', length: '' },
    hexQuery: '',
    memoryDraft: null,
    lastFocused: null,
    pendingConfirm: null,
    shareModel: null,
    shareIncludeQuestion: false,
    shareQuestion: '',
    shareRevealed: false
  };

  /* ---------------------------------------------------------------------
     Utilities
     --------------------------------------------------------------------- */
  function $(selector, root = document) { return root.querySelector(selector); }
  function $$(selector, root = document) { return Array.from(root.querySelectorAll(selector)); }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }
  function icon(name, className = '') {
    return `<svg class="icon ${className}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }
  function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
  function elClass(element) { return ELEMENT_CLASS[element] || ''; }
  function elBg(element) { return ELEMENT_BG[element] || ''; }
  function safeStorage() {
    try { return Storage.isPersistent(); } catch (err) { return false; }
  }
  function formatDateLong(date = new Date()) {
    return `${date.getFullYear()} / ${String(date.getMonth() + 1).padStart(2, '0')} / ${String(date.getDate()).padStart(2, '0')}`;
  }
  function formatDateCN(date = new Date()) {
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${weekdays[date.getDay()]}`;
  }
  function formatDateTime(iso) {
    const d = iso ? new Date(iso) : new Date();
    if (Number.isNaN(d.getTime())) return { date: '—', time: '—', full: '—' };
    return {
      date: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`,
      time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      full: `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
    };
  }
  function relativeTime(iso) {
    const d = new Date(iso).getTime();
    if (!Number.isFinite(d)) return '';
    const diff = Date.now() - d;
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)} 天前`;
    return formatDateTime(iso).date;
  }
  function unicodeHex(id) {
    try { return String.fromCodePoint(0x4DC0 + Number(id) - 1); } catch (err) { return '䷀'; }
  }
  function hexMini(binary, extraClass = '') {
    const lines = [];
    for (let i = 5; i >= 0; i -= 1) {
      lines.push(`<i class="${binary[i] === '1' ? 'is-yang' : 'is-yin'}"></i>`);
    }
    return `<span class="hex-mini ${extraClass}" aria-hidden="true">${lines.join('')}</span>`;
  }
  function castLineRows(lines, opts = {}) {
    if (!lines || !lines.length) {
      const empty = [];
      for (let i = 0; i < 6; i += 1) {
        empty.push(`<div class="cast-line is-empty"><span class="cast-line__pos">${6 - i}</span><span class="cast-line__bar"><i></i></span><span class="cast-line__mark"></span></div>`);
      }
      return empty.join('');
    }
    // DOM in bottom-to-top order; .cast-lines uses column-reverse to display 上爻 on top.
    return lines.map((line, index) => {
      const yang = line.polarity === 'yang';
      const bar = yang ? '<i></i>' : '<i></i><i></i>';
      const changed = line.isChanging || line.changing;
      return `<div class="cast-line is-on ${yang ? 'is-yang' : 'is-yin'} ${changed ? 'is-changing' : ''}" title="${esc(line.label || '')}">
        <span class="cast-line__pos">${index + 1}</span>
        <span class="cast-line__bar">${bar}</span>
        <span class="cast-line__mark">${changed ? '○' : ''}</span>
      </div>`;
    }).join('');
  }
  function castResultLines(hex) {
    if (!hex) return castLineRows(null);
    const lines = hex.binary.split('').map((bit, index) => ({
      polarity: bit === '1' ? 'yang' : 'yin',
      label: hex.lines && hex.lines[index] ? hex.lines[index].name : '',
      isChanging: false
    }));
    return castLineRows(lines);
  }
  function chipHTML(items, type = '') {
    return (items || []).map((item) => `<span class="chip ${type}">${esc(item)}</span>`).join('');
  }
  function pageHead({ index, eyebrow, title, description, aside }) {
    return `<header class="page-head">
      <div class="page-head__main">
        <span class="eyebrow">${esc(eyebrow)}</span>
        <h1>${title}</h1>
        <p>${description}</p>
      </div>
      <div class="page-head__aside">
        <span class="page-head__index">${esc(index)}</span>
        <span class="page-head__meta">${aside}</span>
      </div>
    </header>`;
  }
  function trendLabel(value) {
    return value === 'upright' ? '正位' : '逆位';
  }
  function reportStyleLabel(style) { return AIReport.STYLE_LABELS[style] || '理性分析'; }
  function reportLengthLabel(length) { return AIReport.LENGTH_LABELS[length] || '标准'; }

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `${icon(type === 'error' ? 'info' : type === 'info' ? 'sparkle' : 'check')}<span>${esc(message)}</span>`;
    toastRoot.appendChild(toast);
    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 260);
    }, 3600);
  }

  function setDrawer(open) {
    sidebar.classList.toggle('is-open', open);
    drawerBackdrop.hidden = !open;
    document.body.classList.toggle('is-locked', open || !modalRoot.hidden);
    if (menuButton) menuButton.setAttribute('aria-expanded', String(open));
  }

  function closeDrawer() {
    if (sidebar.classList.contains('is-open')) setDrawer(false);
  }

  /* ---------------------------------------------------------------------
     Modal + confirm system
     --------------------------------------------------------------------- */
  function openModal({ title, subtitle = '', content = '', footer = '', wide = false, narrow = false, flush = false, onMount = null, dismissible = true }) {
    state.lastFocused = document.activeElement;
    modalRoot.innerHTML = `<div class="modal ${wide ? 'modal--wide' : ''} ${narrow ? 'modal--narrow' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal__head">
        <div><h2>${esc(title)}</h2>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div>
        ${dismissible ? `<button class="modal__close" type="button" data-modal-close aria-label="关闭弹窗">${icon('close')}</button>` : ''}
      </div>
      <div class="modal__body ${flush ? 'modal__body--flush' : ''}">${content}</div>
      ${footer ? `<div class="modal__foot">${footer}</div>` : ''}
    </div>`;
    modalRoot.hidden = false;
    document.body.classList.add('is-locked', 'modal-open');
    const focusTarget = modalRoot.querySelector('.modal__close, button, input, textarea, select, [tabindex]');
    if (focusTarget) setTimeout(() => focusTarget.focus(), 30);
    if (onMount) onMount(modalRoot);
  }

  function closeModal(restore = true) {
    if (modalRoot.hidden) return;
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
    if (drawerBackdrop.hidden && !sidebar.classList.contains('is-open')) {
      document.body.classList.remove('is-locked');
    }
    if (restore && state.lastFocused && typeof state.lastFocused.focus === 'function') {
      try { state.lastFocused.focus(); } catch (err) { /* noop */ }
    }
  }

  function confirmAction({ title, message, confirmLabel = '确认', cancelLabel = '取消', danger = true }) {
    return new Promise((resolve) => {
      state.pendingConfirm = resolve;
      openModal({
        title,
        narrow: true,
        content: `<div class="confirm-copy">
          <div class="confirm-icon">${icon(danger ? 'trash' : 'info')}</div>
          <h2>${esc(title)}</h2>
          <p>${message}</p>
        </div>`,
        footer: `<div class="confirm-actions">
          <button class="btn btn--small" type="button" data-confirm-choice="no">${esc(cancelLabel)}</button>
          <button class="btn btn--small ${danger ? 'btn--danger' : 'btn--primary'}" type="button" data-confirm-choice="yes">${esc(confirmLabel)}</button>
        </div>`
      });
    });
  }

  function resolveConfirm(choice) {
    const resolver = state.pendingConfirm;
    state.pendingConfirm = null;
    closeModal(false);
    if (resolver) resolver(choice === 'yes');
  }

  /* ---------------------------------------------------------------------
     Shared artwork helpers
     --------------------------------------------------------------------- */
  function starPattern(id, width = 200, height = 300) {
    let seed = Number(id || 1) * 7919 + 17;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const stars = [];
    for (let i = 0; i < 9; i += 1) {
      const x = 20 + rnd() * (width - 40);
      const y = 24 + rnd() * (height * 0.56);
      const r = 0.6 + rnd() * 1.2;
      stars.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="rgba(240,217,172,.65)"/>`);
    }
    const lines = [];
    for (let i = 0; i < 4; i += 1) {
      const a = stars[i].match(/cx="([\d.]+)" cy="([\d.]+)"/);
      const b = stars[i + 1].match(/cx="([\d.]+)" cy="([\d.]+)"/);
      if (a && b) lines.push(`<line x1="${a[1]}" y1="${a[2]}" x2="${b[1]}" y2="${b[2]}" stroke="rgba(240,217,172,.18)" stroke-width=".5"/>`);
    }
    return `<svg class="tcard-stars" viewBox="0 0 ${width} ${height}" aria-hidden="true">${lines.join('')}${stars.join('')}</svg>`;
  }

  function cardBackHTML() {
    return `<div class="card-back"><span class="card-back__stars"></span></div>`;
  }

  function tarotFace(card, options = {}) {
    if (!card) return '';
    const reversed = Boolean(options.reversed);
    const top = card.roman || '';
    const layers = TarotArt ? TarotArt.buildCardLayers(card) : null;

    if (layers && layers.customImage) {
      return `<div class="tarot-card-face tarot-card-face--relief tarot-card-face--custom holo-surface tone-${esc(card.tone || 'gold')}" data-holo data-holo-tilt="12">
        <div class="tcard-3d-stage ${reversed ? 'is-reversed' : ''}">
          <img class="tcard-custom-img" src="${esc(layers.customImage)}" alt="${esc(card.name)}" loading="lazy">
        </div>
        <div class="holo-foil" aria-hidden="true"></div>
        <div class="holo-glare" aria-hidden="true"></div>
      </div>`;
    }

    return `<div class="tarot-card-face tarot-card-face--relief holo-surface tone-${esc(card.tone || 'gold')}" data-holo data-holo-tilt="12">
      <div class="tcard-3d-stage ${reversed ? 'is-reversed' : ''}">
        <div class="tcard-3d-layer tcard-3d-bg">${layers ? layers.bgSVG : starPattern(card.id)}</div>
        <div class="tcard-3d-layer tcard-3d-hero">${layers ? layers.heroSVG : ''}</div>
      </div>
      <div class="tcard-3d-layer tcard-3d-frame">
        ${layers ? layers.frameSVG : ''}
        <div class="tcard-relief-top">${esc(top)}</div>
        <div class="tcard-relief-title">
          <span>${esc(card.nameEn)}</span>
          <strong>${esc(card.name)}</strong>
        </div>
      </div>
      <div class="holo-foil" aria-hidden="true"></div>
      <div class="holo-glare" aria-hidden="true"></div>
    </div>`;
  }

  function elementRadar(counts) {
    const order = ['木', '火', '土', '金', '水'];
    const colors = { 木: '#89b9a0', 火: '#d98f74', 土: '#c8ad7a', 金: '#b7c4ca', 水: '#86aebd' };
    const cx = 140, cy = 143, r = 88;
    const max = Math.max(4, ...order.map((e) => counts[e] || 0));
    const angle = (i) => (-90 + i * 72) * Math.PI / 180;
    const point = (i, ratio) => [cx + Math.cos(angle(i)) * r * ratio, cy + Math.sin(angle(i)) * r * ratio];
    const rings = [0.25, 0.5, 0.75, 1].map((ratio) => {
      const points = order.map((_, i) => point(i, ratio).map((n) => n.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${points}" fill="none" stroke="rgba(215,188,137,.13)" stroke-width=".6"/>`;
    }).join('');
    const axes = order.map((_, i) => {
      const [x, y] = point(i, 1);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(215,188,137,.11)" stroke-width=".6"/>`;
    }).join('');
    const valuePoints = order.map((e, i) => point(i, Math.max(0.05, (counts[e] || 0) / max))).map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' ');
    const points = order.map((e, i) => {
      const [x, y] = point(i, Math.max(0.05, (counts[e] || 0) / max));
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="${colors[e]}" stroke="rgba(7,13,22,.8)" stroke-width="1"/>`;
    }).join('');
    const labels = order.map((e, i) => {
      const [x, y] = point(i, 1.27);
      return `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" class="radar-label" style="fill:${colors[e]}">${e}<tspan class="radar-value" dx="5">${counts[e] || 0}</tspan></text>`;
    }).join('');
    return `<svg viewBox="0 0 280 286" role="img" aria-label="五行分布雷达图">${rings}${axes}
      <polygon points="${valuePoints}" fill="rgba(215,188,137,.14)" stroke="rgba(215,188,137,.68)" stroke-width="1.2"/>
      ${points}${labels}</svg>`;
  }

  /* ---------------------------------------------------------------------
     Home
     --------------------------------------------------------------------- */
  function renderHome() {
    const now = new Date();
    const todayHex = Yijing.daily(now);
    const todayCard = Tarot.daily(now);
    const history = Storage.getHistory();
    const recent = history.slice(0, 2);
    const memory = Memory.summarize();
    const memoryData = Memory.getAll();
    const week = ['日', '一', '二', '三', '四', '五', '六'][now.getDay()];

    return `<div class="view home-view">
      <section class="hero">
        <div class="hero__copy">
          <div class="hero__kicker">东方智慧 · 西方象征 · AI PERSONAL REFLECTION</div>
          <h1 class="hero__title"><span>在符号之间</span><em>看见自己</em></h1>
          <p class="hero__lead">玄境 25 把<strong>生辰八字</strong>、<strong>周易卦象</strong>与<strong>塔罗象征</strong>并置，不替你预言结果，而是提供三种文化语言，帮助你把一个问题看得更深。</p>
          <div class="hero__actions">
            <button class="btn btn--primary btn--lg" type="button" data-nav="bazi">${icon('sparkle')}开始一次探索</button>
            <button class="btn btn--ghost btn--lg" type="button" data-nav="report">${icon('report')}直接生成融合报告</button>
          </div>
          <div class="hero__meta">
            <div class="hero__meta-item"><b>08</b><span>四柱 / 五行</span></div>
            <div class="hero__meta-item"><b>64</b><span>卦象 / 爻辞</span></div>
            <div class="hero__meta-item"><b>78</b><span>塔罗 / 正逆位</span></div>
            <div class="hero__meta-item"><b>100%</b><span>本地 / 无需联网</span></div>
          </div>
        </div>
        <div class="hero__visual" aria-label="玄境 25 主视觉，Joker 25 塔罗牌">
          <div class="hero__halo"></div>
          <div class="hero__orbit"></div>
          <figure class="hero-card">
            <img src="assets/images/xuanjing-bg.jpg" alt="Joker 25 塔罗牌，紫金配色，牌面绘有太阳、星空、小丑与山峰" width="896" height="1195">
            <figcaption><span><strong>JOKER 25</strong>ORIGINAL TAROT MOTIF</span><span>XXII / 25</span></figcaption>
          </figure>
          <div class="hero__stamp">玄境<br>XXV</div>
          <div class="hero-daily">
            <div class="hero-daily__head"><span>TODAY'S MIRROR</span><span>${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}</span></div>
            <h3>${esc(todayHex.name)}卦 · ${esc(todayHex.summary)}</h3>
            <p>${esc(todayHex.advice)}</p>
            <div class="hero-daily__footer">${icon('sparkle')}今日文化探索 · 非预测</div>
          </div>
        </div>
      </section>

      <section class="daily-strip" aria-label="今日文化探索">
        <div class="daily-intro">
          <span class="eyebrow">DAILY CULTURAL EXPLORATION</span>
          <h2>今日文化探索</h2>
          <p>每日从六十四卦与七十八张塔罗中取一组文化切片。它不预测今日吉凶，只提供一个可以带回生活的观察角度。</p>
          <div class="daily-intro__meta"><span>${esc(formatDateCN(now))}</span><span>第 ${now.getDate()} 日</span><span>星期${week}</span></div>
        </div>
        <button class="daily-item" type="button" data-hex-id="${todayHex.id}">
          <div class="daily-item__label"><span>今日一卦 / HEXAGRAM</span><span>NO. ${String(todayHex.id).padStart(2, '0')}</span></div>
          <div class="daily-item__main">
            <span class="daily-item__glyph">${esc(todayHex.name)}</span>
            <div><h3>${esc(todayHex.fullName)}</h3><p>${esc(todayHex.reading)}</p></div>
          </div>
          <span class="link-arrow">查看卦象 ${icon('arrow')}</span>
        </button>
        <button class="daily-item" type="button" data-card-id="${todayCard.card.id}" data-orientation="${todayCard.orientation}">
          <div class="daily-item__label"><span>今日一牌 / TAROT</span><span>${esc(todayCard.orientationLabel)}</span></div>
          <div class="daily-item__main">
            <span class="daily-item__glyph">${esc(todayCard.card.glyph)}</span>
            <div><h3>${esc(todayCard.card.name)}</h3><p>${esc(todayCard.meaning)}</p></div>
          </div>
          <span class="link-arrow">查看牌义 ${icon('arrow')}</span>
        </button>
      </section>

      <section aria-labelledby="portal-heading">
        <div class="section-head">
          <div>
            <span class="eyebrow">THREE LANGUAGES, ONE QUESTION</span>
            <h2 id="portal-heading">从哪里开始？</h2>
          </div>
          <p>三条路径各自独立，又可以在最后汇入一份融合报告。你可以从任意一个入口开始，数据只保留在当前会话。</p>
        </div>
        <div class="portal-grid">
          <button class="portal portal--bazi" type="button" data-nav="bazi">
            <div class="portal__top"><span class="portal__num">01 / BAZI</span><span class="portal__icon">${icon('bazi')}</span></div>
            <div class="portal__body">
              <span class="portal__eyebrow">CALENDRICAL MIRROR</span>
              <h3>生辰八字</h3>
              <p>输入出生日期，时间可选。生成四柱干支、五行分布与节令结构；没有时间也能生成基础三柱。</p>
            </div>
            <div class="portal__foot">
              <span class="link-arrow">生成排盘 ${icon('arrow')}</span>
              <span class="portal__motif"><span class="mini-pillars"><span class="mini-pillar"><b>甲</b><span>子</span></span><span class="mini-pillar"><b>丙</b><span>寅</span></span><span class="mini-pillar"><b>戊</b><span>辰</span></span><span class="mini-pillar"><b>庚</b><span>午</span></span></span></span>
            </div>
          </button>
          <button class="portal portal--yijing" type="button" data-nav="yijing">
            <div class="portal__top"><span class="portal__num">02 / YIJING</span><span class="portal__icon">${icon('yijing')}</span></div>
            <div class="portal__body">
              <span class="portal__eyebrow">BOOK OF CHANGES</span>
              <h3>周易六十四卦</h3>
              <p>浏览八卦与六十四卦，读卦辞、爻辞，或通过三枚铜钱起一卦，查看动爻与变卦。</p>
            </div>
            <div class="portal__foot">
              <span class="link-arrow">进入卦境 ${icon('arrow')}</span>
              <span class="portal__motif">${hexMini(todayHex.binary, 'home-hex-mini')}</span>
            </div>
          </button>
          <button class="portal portal--tarot" type="button" data-nav="tarot">
            <div class="portal__top"><span class="portal__num">03 / TAROT</span><span class="portal__icon">${icon('tarot')}</span></div>
            <div class="portal__body">
              <span class="portal__eyebrow">SYMBOLIC MIRROR</span>
              <h3>塔罗七十八牌</h3>
              <p>完整 78 张塔罗图鉴，支持单张与三张牌阵、正逆位、翻牌动画与原创程序化卡面。</p>
            </div>
            <div class="portal__foot">
              <span class="link-arrow">抽取一张 ${icon('arrow')}</span>
              <span class="portal__motif"><span class="mini-tarot"></span></span>
            </div>
          </button>
          <button class="portal portal--wide" type="button" data-nav="report">
            <div class="portal__body">
              <span class="portal__eyebrow">THE FUSION REPORT / LOCAL SIMULATION</span>
              <h3>把三条线，编成一份报告</h3>
              <p>将本次的八字、卦象与塔罗并置，生成一份包含文化视角、异同比较、综合反思与行动建议的杂志式报告。当前版本为本地模拟 AI，明确标注，不伪装真实模型。</p>
              <div class="portal__wide-cta"><span class="btn btn--primary">生成 AI 融合报告 ${icon('arrow')}</span><span class="badge badge--live">模拟引擎</span></div>
            </div>
            <div class="portal__bigmark">25</div>
          </button>
        </div>
      </section>

      <section class="home-lower">
        <div class="panel recent-panel">
          <div class="section-head" style="margin-bottom:12px">
            <div><span class="eyebrow">RECENT ARCHIVE</span><h2 style="font-size:24px">最近报告</h2></div>
            <button class="text-button" type="button" data-nav="history">全部历史 ${icon('arrow')}</button>
          </div>
          ${recent.length ? `<div class="recent-list">${recent.map((item) => {
            const dt = formatDateTime(item.createdAt);
            return `<button class="recent-item" type="button" data-history-id="${esc(item.id)}">
              <span class="recent-item__date">${dt.date}<br>${dt.time}</span>
              <span class="recent-item__main"><strong>${esc(item.title)}</strong><span>${item.questionRedacted ? '原始提问已隐藏' : '包含完整报告'} · ${reportStyleLabel(item.style)}</span></span>
              ${icon('chevron')}
            </button>`;
          }).join('')}</div>` : `<div class="recent-empty">还没有保存过报告。完成一次三体系探索后，报告可以在你确认后保存到本地历史。<br><button class="text-button mt-8" type="button" data-nav="report">去生成第一份 ${icon('arrow')}</button></div>`}
        </div>
        <div class="panel memory-teaser">
          <div>
            <span class="memory-teaser__orb">${icon('memory')}</span>
            <span class="eyebrow">PERSONAL MEMORY</span>
            <h3>你的阅读镜像</h3>
            <p>只保存你主动确认的解读风格、报告长度与主题偏好。出生信息与原始问题默认不进入本地记忆。</p>
          </div>
          <div>
            <div class="memory-teaser__status"><span class="status-dot"></span>${esc(memory.text)}</div>
            <button class="btn btn--ghost btn--block mt-16" type="button" data-nav="memory">${memoryData.configured ? '编辑阅读记忆' : '建立阅读记忆'} ${icon('arrow')}</button>
          </div>
        </div>
      </section>

      <section class="manifesto">
        <div class="manifesto__seal">玄</div>
        <p>不是把三种体系混成一种答案，而是让它们并置、互相照亮，最后把决定权交还给你。</p>
        <span>XUANJING / MANIFESTO<br>LOCAL · CULTURAL · REFLECTIVE</span>
      </section>
    </div>`;
  }

  /* ---------------------------------------------------------------------
     Bazi
     --------------------------------------------------------------------- */
  function renderBazi() {
    const f = state.baziForm;
    return `<div class="view">
      ${pageHead({
        index: '02',
        eyebrow: 'CALENDRICAL MIRROR / 生辰结构',
        title: '四柱 · 五行的<em>节律</em>',
        description: '以出生日期与可选出生时间为入口，用年、月、日、时四柱与五行分布建立一种传统文化模型。没有时间也可以生成基础排盘；计算在本地完成，方法与不确定性都会被明示。',
        aside: 'LOCAL ENGINE<br>SOLAR TERMS · GANZHI<br>NOT A PREDICTION'
      })}
      <div class="bazi-layout">
        <aside class="panel form-panel">
          <div class="form-panel__head">
            <div><span class="tiny-caps">INPUT / 出生信息</span><h2>生成你的四柱</h2></div>
            <span class="badge">本地</span>
          </div>
          <form id="bazi-form" novalidate>
            <div class="field-row">
              <div class="field">
                <label for="bazi-date">出生日期 <span>公历</span></label>
                <input id="bazi-date" name="date" type="date" min="1900-01-01" max="2100-12-31" value="${esc(f.date)}" required>
              </div>
              <div class="field">
                <span class="field__label" id="bazi-time-label">出生时间（选填）<span>24h</span></span>
                <div class="time-pair" role="group" aria-labelledby="bazi-time-label">
                  <select id="bazi-hour" name="hour" aria-label="出生小时（选填）">
                    <option value="">时</option>
                    ${Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((h) => `<option value="${h}" ${f.hour === h ? 'selected' : ''}>${h}</option>`).join('')}
                  </select>
                  <span class="time-pair__colon" aria-hidden="true">:</span>
                  <select id="bazi-minute" name="minute" aria-label="出生分钟（选填）">
                    <option value="">分</option>
                    ${Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((m) => `<option value="${m}" ${f.minute === m ? 'selected' : ''}>${m}</option>`).join('')}
                  </select>
                </div>
              </div>
            </div>
            <div class="birth-time-hint">${icon('info')}<span>不知道具体出生时间？可以留空，仍然可以生成基础八字报告。</span></div>
            <div class="field">
              <label for="bazi-timezone">时区 <span>固定标准时</span></label>
              <select id="bazi-timezone" name="timezone">
                ${Bazi.TIMEZONES.map((tz) => `<option value="${tz.value}" ${String(tz.value) === String(f.timezone) ? 'selected' : ''}>${esc(tz.label)}</option>`).join('')}
              </select>
              <span class="field__hint">固定偏移 · 不自动处理夏令时，请按出生地标准时选择。</span>
            </div>
            <div class="field">
              <span class="field__label">排盘规则 <span>日界</span></span>
              <div class="option-grid option-grid--2">
                ${Bazi.RULES.map((rule) => `<label class="option-card">
                  <input type="radio" name="rule" value="${rule.key}" ${f.rule === rule.key ? 'checked' : ''}>
                  <span class="option-card__inner"><span class="option-card__title">${esc(rule.label)}</span><span class="option-card__desc">${esc(rule.hint)}</span></span>
                </label>`).join('')}
              </div>
            </div>
            <div id="bazi-errors" class="form-errors ${state.baziErrors.length ? 'is-visible' : ''}">${state.baziErrors.map(esc).join('<br>')}</div>
            <button class="btn btn--primary btn--block" type="submit">${icon('bazi')}生成排盘</button>
            ${state.bazi ? `<button class="btn btn--holo btn--block mt-8" type="button" data-action="import-bazi-report">${icon('report')}直接导入融合报告 ${icon('arrow')}</button>` : ''}
            <div class="form-panel__foot">
              <button class="text-button text-button--muted" type="button" data-action="bazi-sample">载入示例</button>
              <span class="tiny-caps">LOCAL ONLY</span>
            </div>
            <div class="form-note mt-16">${icon('shield')}<span>出生日期与时间仅保留在本次页面内存，不写入 LocalStorage。保存报告时也不会保存出生信息，只保存派生出的柱摘要。</span></div>
          </form>
        </aside>

        <section class="panel result-panel" aria-live="polite">
          ${state.bazi ? renderBaziResult(state.bazi) : renderBaziEmpty()}
        </section>
      </div>
    </div>`;
  }

  function renderBaziEmpty() {
    return `<div class="oracle-empty">
      <div class="oracle-empty__rings"><span></span><span></span><span></span><i></i><i></i><i></i></div>
      <span class="eyebrow">AWAITING THE MOMENT</span>
      <h2>等待一个时刻</h2>
      <p>四柱不是命运判决书，而是一种把时间、季节与能量配置放在一起观察的文化语言。填写左侧信息，或先载入一组示例；不知道出生时间时，也可以只填写出生日期。</p>
      <div class="oracle-empty__method"><span class="chip">立春换年</span><span class="chip">节气定月</span><span class="chip">儒略日定日</span><span class="chip">时柱可选</span></div>
    </div>`;
  }

  function renderBaziResult(result) {
    const b = result;
    const counts = b.elements.counts;
    const phases = b.elements.phases || {};
    const maxCount = Math.max(1, ...Object.values(counts));
    const strong = b.elements.strongest.map((e) => `${e} ${counts[e]}`).join(' / ');
    const weak = b.elements.weakest.map((e) => `${e} ${counts[e]}`).join(' / ');
    const timeKnown = b.timeKnown !== false;
    const monthKnown = Boolean(b.month && b.month.branch && b.elements.monthElement && !(b.uncertainty && b.uncertainty.month));
    const seasonLabel = b.season ? `${b.season}季` : '季节待定';
    const termLabel = monthKnown ? `${b.month.termName}起月` : '月柱待定';
    return `<div>
      <div class="result-head">
        <div>
          <span class="eyebrow">LOCAL CALCULATION · ${esc(b.method.confidence === 'partial' ? '日期级排盘' : '近似天文')}</span>
          <h2>${esc(b.dayMaster.stem)}${esc(b.dayMaster.element)} <em>日主</em></h2>
          <p class="result-head__sub">${esc(b.display.ganzhi)} · ${esc(seasonLabel)} · ${esc(termLabel)}</p>
          <div class="chip-row mt-8">
            <span class="chip chip--gold">${esc(b.input.timezoneLabel)}</span>
            <span class="chip">${timeKnown ? esc(b.method.rule) : '未提供时间 · 日界规则未应用'}</span>
            <span class="chip">${esc(b.method.label)}</span>
            ${timeKnown ? '' : '<span class="chip chip--cinnabar">时柱未提供</span>'}
          </div>
        </div>
        <div class="result-head__actions">
          <button class="btn btn--small btn--primary" type="button" data-action="import-bazi-report">${icon('report')}直接导入融合报告 ${icon('arrow')}</button>
          <button class="btn btn--small" type="button" data-action="open-result-card" data-scope="all">${icon('sparkle')}生成镭射卡片</button>
          <button class="btn btn--small btn--quiet" type="button" data-action="bazi-sample">${icon('refresh')}示例</button>
        </div>
      </div>
      ${!timeKnown ? `<div class="result-alert result-alert--info">${icon('info')}<span><strong>出生时间未提供。</strong>时柱显示为「未提供」，不参与五行、十神或命局统计；以下结果只基于${monthKnown ? '年、月、日三柱' : '出生日期可确定的柱'}。${b.uncertainty && (b.uncertainty.year || b.uncertainty.month) ? ' 该日期恰逢节气交接，年柱或月柱无法唯一确定。' : ''}</span></div>` : ''}
      ${b.boundaryWarning ? `<div class="result-alert">${icon('info')}<span>${esc(b.warningText)}</span></div>` : ''}

      <div class="pillar-grid">
        ${b.pillars.map((p) => p.unknown ? `<article class="pillar pillar--unknown">
          <span class="pillar__label">${esc(p.label)}</span>
          <div class="pillar__unknown"><b>${esc(p.ganzhi)}</b><small>${esc(p.reason || '需要更多信息')}</small></div>
          <span class="pillar__meta">${p.label === '时柱' ? '不参与统计' : '未参与统计'}</span>
        </article>` : `<article class="pillar holo-surface" data-holo data-holo-tilt="7">
          <div class="holo-foil" aria-hidden="true"></div>
          <div class="holo-glare" aria-hidden="true"></div>
          <span class="pillar__label">${esc(p.label)}</span>
          <div class="pillar__ganzhi">
            <span class="pillar__char"><b class="${elClass(p.stemElement)}">${esc(p.stem)}</b><small>${esc(p.stemElement)} · ${esc(p.stemYinYang)}</small></span>
            <span class="pillar__char"><b class="${elClass(p.branchElement)}">${esc(p.branch)}</b><small>${esc(p.branchElement)} · ${esc(p.branchYinYang)}</small></span>
          </div>
          <span class="pillar__meta">藏干</span>
          <div class="pillar__hidden">${p.hiddenStems.map((s) => `<span>${esc(s)}</span>`).join('')}</div>
        </article>`).join('')}
      </div>

      <div class="element-board">
        <div>
          <div class="section-label"><span class="section-label__num">五行 / FIVE PHASES</span><span class="tiny-caps">VISIBLE ${b.elements.total} CHARACTERS${timeKnown ? '' : ' · 时柱未提供'}</span></div>
          <div class="element-bars">
            ${b.elements.order.map((element) => `<div class="element-bar ${elClass(element)}">
              <span class="element-bar__name">${esc(element)}</span>
              <span class="element-bar__track"><span class="element-bar__fill" style="--value:${Math.round((counts[element] / maxCount) * 100)}%"></span></span>
              <span class="element-bar__value">${counts[element]} <span class="element-bar__phase">${esc(phases[element] || '')}</span></span>
            </div>`).join('')}
          </div>
          <div class="element-summary">
            <div class="element-summary__item"><strong>${esc(strong)}</strong><span>相对集中</span><p>${esc(phases[b.elements.strongest[0]] || '')}</p></div>
            <div class="element-summary__item"><strong>${esc(weak)}</strong><span>相对少见</span><p>不是‘缺什么就要补什么’的处方。</p></div>
            <div class="element-summary__item"><strong>${b.yinYang.阳} / ${b.yinYang.阴}</strong><span>阳 / 阴</span><p>${timeKnown ? '四柱八字的阴阳计数。' : '已知柱的阴阳计数；时柱未计入。'}</p></div>
          </div>
        </div>
        <div class="radar-wrap">
          ${elementRadar(counts)}
        </div>
      </div>

      <div class="insight-grid">
        <article class="insight-card">
          <span class="insight-card__label">${icon('sparkle')} DAY MASTER</span>
          <h4>${esc(b.dayMaster.stem)}${esc(b.dayMaster.element)} · ${esc(b.dayMaster.yinYang)}</h4>
          <p>${esc(b.dayMaster.profile)}</p>
        </article>
        <article class="insight-card">
          <span class="insight-card__label">${icon('moon')} MONTH COMMAND</span>
          <h4>${monthKnown ? `${esc(b.month.branch)}月 · ${esc(b.season)}` : '月柱 · 待定'}</h4>
          <p>${monthKnown ? `${esc(b.month.termName)}起月，${esc(b.month.nextTermName)}前。月令${esc(b.elements.monthElement)}，五行气势按旺相休囚死作简化呈现。` : '出生日期恰逢节气交接，且未提供出生时间，无法唯一确定月柱与月令；相关柱不参与统计。'}</p>
        </article>
        ${timeKnown ? '' : `<article class="insight-card">
          <span class="insight-card__label">${icon('info')} TIME COLUMN</span>
          <h4>时柱未提供</h4>
          <p>不会默认使用 00:00、12:00 或其他时间，也不推断依赖时辰的十神、子女或晚年信息。补充出生时间后可重新排盘。</p>
        </article>`}
        <article class="insight-card">
          <span class="insight-card__label">${icon('sun')} SEASONAL WINDOW</span>
          <h4>${monthKnown && b.month.startLocal ? `${esc(b.month.startLocal)} — ${esc(b.month.endLocal)}` : '节气交接日 · 需出生时间'}</h4>
          <p>${monthKnown && b.month.startLocal ? '节气时刻按所选时区显示。出生时刻接近边界时，算法误差会放大，请以专业历书复核。' : '当日的节气交接时刻无法仅凭日期确定月柱；请补充出生时间以完成精确排盘。'}</p>
        </article>
        <article class="insight-card">
          <span class="insight-card__label">${icon('shield')} READING BOUNDARY</span>
          <h4>结构，而非判决</h4>
          <p>${esc(b.disclaimer)}</p>
        </article>
      </div>

      <details class="method-details">
        <summary>计算规则与不确定性 <span>${icon('chevron')}</span></summary>
        <div class="method-details__body">
          <ul>${b.method.notes.map((note) => `<li>${esc(note)}</li>`).join('')}</ul>
          <p class="mt-8">引擎：${esc(b.method.id)} · 生成于本次会话 · 不写入出生信息。</p>
        </div>
      </details>

      <div class="bazi-import-bar">
        <div>
          <strong>已就绪 · ${esc(b.dayMaster.stem)}${esc(b.dayMaster.element)}日主（${esc(b.display.ganzhi)}）</strong>
          <span>可直接带入 AI 融合报告，或生成你的实体镭射收藏卡片。</span>
        </div>
        <div class="bazi-import-bar__actions">
          <button class="btn btn--small btn--primary" type="button" data-action="import-bazi-report">${icon('report')}直接导入融合报告 ${icon('arrow')}</button>
          <button class="btn btn--small" type="button" data-action="open-result-card" data-scope="all">${icon('sparkle')}生成镭射卡片</button>
        </div>
      </div>
    </div>`;
  }

  /* ---------------------------------------------------------------------
     Yijing
     --------------------------------------------------------------------- */
  function renderYijing() {
    return `<div class="view">
      ${pageHead({
        index: '03',
        eyebrow: 'BOOK OF CHANGES / 周易',
        title: '观变 · 在<em>卦象</em>中定位',
        description: '六十四卦不是六十四条命令，而是六十四种处境与变化的结构。浏览经典卦爻辞，或用三枚铜钱起一卦，观察本卦、动爻与变卦之间的关系。',
        aside: '64 HEXAGRAMS<br>THREE-COIN METHOD<br>CLASSICAL TEXT'
      })}
      <div class="yijing-top">
        ${renderCastPanel()}
        ${renderCastResult()}
      </div>
      <div class="trigram-strip" aria-label="八卦">
        ${Yijing.trigrams().map((t) => `<div class="trigram" title="${esc(t.meaning)}"><span class="trigram__symbol">${esc(t.symbol)}</span><span class="trigram__name">${esc(t.name)}</span><span class="trigram__nature">${esc(t.nature)} · ${esc(t.pinyin)}</span></div>`).join('')}
      </div>
      <section aria-labelledby="hex-gallery-heading">
        <div class="section-head">
          <div><span class="eyebrow">THE SIXTY-FOUR</span><h2 id="hex-gallery-heading">六十四卦<em>图鉴</em></h2></div>
          <p>点击任一卦象查看卦辞、象辞、六爻爻辞与现代文化阐释。经典文本为公开电子整理参考本，未经逐字校勘；现代释义为项目编辑。</p>
        </div>
        <div class="gallery-toolbar">
          <div class="search-box">${icon('search')}<input id="hex-search" type="search" placeholder="搜索卦名、卦象或关键词…" value="${esc(state.hexQuery)}" aria-label="搜索六十四卦"></div>
          <span class="tarot-gallery-count" id="hex-count">${filterHexagrams(state.hexQuery).length} / 64</span>
        </div>
        <div class="hex-grid" id="hex-grid">${renderHexCards(state.hexQuery)}</div>
      </section>
    </div>`;
  }

  function renderCastPanel() {
    const lines = state.yijing ? state.yijing.lines : null;
    return `<section class="panel cast-panel ${state.yijingDrawing ? 'is-casting' : ''}" aria-label="铜钱起卦">
      <div class="cast-panel__head">
        <div>
          <span class="eyebrow">THE ORACLE STATION</span>
          <h2>铜钱起卦</h2>
          <p>静心片刻，把问题放在心里。三枚铜钱投掷六次，自下而上成卦；老阴与老阳为动爻，阴阳翻转后得到变卦。</p>
        </div>
        <span class="badge badge--live">${state.yijingDrawing ? 'CASTING' : 'READY'}</span>
      </div>
      <div class="cast-board">
        <div class="cast-lines" aria-label="六爻">
          ${castLineRows(lines)}
        </div>
        <div class="cast-coins">
          <div class="coin-stack" aria-hidden="true"><span class="coin">乾</span><span class="coin">坤</span><span class="coin">易</span></div>
          <button class="btn btn--primary" type="button" data-action="cast-yijing" ${state.yijingDrawing ? 'disabled' : ''}>${icon('coins')}${state.yijingDrawing ? '铜钱落定中…' : '静心 · 起一卦'}</button>
          <span class="tiny-caps">THREE COINS · SIX LINES</span>
        </div>
      </div>
      <div class="cast-question">
        <input id="cast-question-input" type="text" maxlength="160" placeholder="可选：把此刻的问题写在这里（仅本次会话）" value="${esc(state.yijingQuestion)}" aria-label="起卦前的问题">
      </div>
      <div class="cast-actions mt-16">
        <span class="muted-block">可先浏览下方图鉴；起卦不会写入 LocalStorage。</span>
      </div>
    </section>`;
  }

  function renderCastResult() {
    if (state.yijingDrawing) {
      return `<section class="panel cast-result-panel" aria-live="polite">
        <span class="tiny-caps">CASTING / 六爻落定</span>
        <div class="cast-empty"><div class="generating-sigil" style="margin:0 0 18px">易</div><h3>让铜钱落定</h3><p>六次投掷正在形成一卦。请保持呼吸，不必急着解释结果。</p></div>
      </section>`;
    }
    if (!state.yijing) {
      return `<section class="panel cast-result-panel">
        <span class="tiny-caps">THE RESULT / 本卦与变卦</span>
        <div class="cast-empty"><span class="eyebrow">NO CAST YET</span><h3>一卦未起</h3><p>起卦后，这里会呈现本卦、动爻、变卦，以及一段不替你做决定的现代文化解读。</p><div class="chip-row mt-16"><span class="chip">本卦</span><span class="chip">动爻</span><span class="chip">变卦</span><span class="chip">文化阅读</span></div></div>
      </section>`;
    }
    const y = state.yijing;
    return `<section class="panel cast-result-panel" aria-live="polite">
      <span class="tiny-caps">THE RESULT / ${esc(y.methodLabel)}</span>
      <div class="cast-result__names">
        <div class="cast-result__hex" aria-hidden="true">${castResultLines(y.primary)}</div>
        <div><h3>${esc(y.primary.fullName)}</h3><p>第 ${y.primary.id} 卦 · ${esc(y.primary.summary)}</p></div>
      </div>
      <p class="desc">${esc(y.primary.reading)}</p>
      <div class="cast-result__meta">
        <span class="chip chip--gold">本卦 ${esc(y.primary.name)}</span>
        ${y.hasMoving ? `<span class="chip chip--cinnabar">动爻 ${y.movingPositions.length}</span>` : '<span class="chip">静卦</span>'}
        ${y.changed ? `<span class="chip chip--jade">变卦 ${esc(y.changed.name)}</span>` : ''}
      </div>
      ${y.movingLines.length ? `<p class="desc"><strong style="color:var(--gold)">动爻：</strong>${y.movingLines.map((l) => esc(l.text)).join(' ')}</p>` : ''}
      <div class="draw-summary__actions">
        <button class="btn btn--small btn--primary" type="button" data-action="open-result-card" data-scope="all">${icon('sparkle')}生成镭射卡片</button>
        <button class="btn btn--small" type="button" data-hex-id="${y.primary.id}">查看完整卦辞 ${icon('arrow')}</button>
        <button class="btn btn--small" type="button" data-nav="report">带入融合报告</button>
        <button class="btn btn--small btn--quiet" type="button" data-action="cast-yijing">${icon('refresh')}再起一卦</button>
      </div>
    </section>`;
  }

  function filterHexagrams(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return Yijing.all();
    return Yijing.all().filter((h) => [h.name, h.fullName, h.summary, h.pinyin, h.keywords.join(' '), h.reading].join(' ').toLowerCase().includes(q));
  }

  function renderHexCards(query) {
    const items = filterHexagrams(query);
    if (!items.length) return `<div class="hex-empty">没有找到匹配的卦象。试试「乾」「水」「屯」或更短的关键词。</div>`;
    return items.map((h) => `<button class="hex-card holo-surface" data-holo data-holo-tilt="7" type="button" data-hex-id="${h.id}" aria-label="查看第 ${h.id} 卦 ${esc(h.fullName)}">
      <div class="holo-foil" aria-hidden="true"></div>
      <div class="holo-glare" aria-hidden="true"></div>
      <span class="hex-card__uni" aria-hidden="true">${unicodeHex(h.id)}</span>
      <span class="hex-card__top"><span class="hex-card__id">NO.${String(h.id).padStart(2, '0')}</span><span class="hex-card__summary">${esc(h.summary)}</span></span>
      ${hexMini(h.binary)}
      <h3>${esc(h.name)} <span style="font-size:10px;color:var(--muted-2);font-family:var(--font-mono)">${esc(h.pinyin)}</span></h3>
      <p>${esc(h.fullName)} · ${esc(h.keywords.join(' / '))}</p>
      <span class="hex-card__arrow">${icon('arrow-up')}</span>
    </button>`).join('');
  }

  function openHexModal(id) {
    const h = Yijing.getById(id);
    if (!h) return;
    const lineItems = h.lines.slice().reverse().map((l) => `<div class="hex-line-item">
      <span class="hex-line-item__name">${esc(l.name)}</span>
      <span class="hex-line-item__text">${esc(l.text)}${l.xiang ? `<span class="hex-line-item__xiang">${esc(l.xiang)}</span>` : ''}</span>
    </div>`).join('');
    const content = `<div class="hex-detail">
      <div class="hex-detail__head">
        <div class="hex-detail__symbol">${unicodeHex(h.id)}</div>
        <div><h2>${esc(h.fullName)}</h2><p>第 ${h.id} 卦 · ${esc(h.upper)}上${esc(h.lower)}下 · ${esc(h.summary)} · ${esc(h.pinyin)}</p><div class="chip-row mt-8">${h.keywords.map((k) => `<span class="chip chip--gold">${esc(k)}</span>`).join('')}<span class="chip">${esc(h.upperNature)} / ${esc(h.lowerNature)}</span></div></div>
      </div>
      <div class="hex-detail__body">
        <div>
          <div class="hex-detail__diagram"><div class="cast-lines">${castResultLines(h)}</div></div>
          <div class="hex-detail__classic mt-16"><h3>卦辞 <span class="badge" style="margin-left:6px">参考文本</span></h3><div class="classic-quote">${esc(h.guaci)}</div><div class="classic-quote classic-quote--small mt-8">${esc(h.xiang)}</div></div>
          <div class="hex-detail__source">经典文本为公开电子整理参考本，未经逐字校勘；异体字、句读与个别字句可能与其他版本不同。现代阐释为本项目编辑，不等同于传统注疏定本。</div>
        </div>
        <div class="hex-detail__reading">
          <h3>文化阐释</h3>
          <p>${esc(h.reading)}</p>
          <div class="advice">${esc(h.advice)}</div>
          <h3 class="mt-24">六爻爻辞</h3>
          <div class="hex-lines-list">${lineItems}</div>
        </div>
      </div>
    </div>`;
    openModal({
      title: `周易 · 第 ${h.id} 卦`,
      subtitle: '经典文本参考 + 项目现代文化阐释',
      content,
      wide: true,
      footer: `<button class="btn btn--small btn--quiet" type="button" data-modal-close>关闭</button><button class="btn btn--small btn--primary" type="button" data-nav="report">带入融合报告</button>`,
      onMount: (root) => {
        const nav = root.querySelector('[data-nav="report"]');
        if (nav) nav.addEventListener('click', () => closeModal(false));
      }
    });
  }

  /* ---------------------------------------------------------------------
     Tarot
     --------------------------------------------------------------------- */
  function renderTarot() {
    return `<div class="view">
      ${pageHead({
        index: '04',
        eyebrow: 'SYMBOLIC MIRROR / 塔罗',
        title: '抽一张牌，<em>照见此刻</em>',
        description: '完整 78 张塔罗图鉴，支持单张与三张牌阵、正位与逆位、洗牌与翻牌动效。所有卡面均为程序化原创视觉，不使用第三方扫描图。',
        aside: '78 CARDS<br>UPRIGHT / REVERSED<br>ORIGINAL ART'
      })}
      <div class="tarot-top">
        <section class="panel draw-panel">
          <span class="eyebrow">THE DRAW / 抽牌台</span>
          <h2>把问题交给图像</h2>
          <p>选择牌阵，洗牌并抽牌。牌面不回答‘会不会’，而是提供一个观察当下处境的象征入口。</p>
          <div class="spread-toggle" role="group" aria-label="选择牌阵">
            <button class="spread-option ${state.tarotSpread === 'single' ? 'is-active' : ''}" type="button" data-spread="single" aria-pressed="${state.tarotSpread === 'single'}">单张牌</button>
            <button class="spread-option ${state.tarotSpread === 'three' ? 'is-active' : ''}" type="button" data-spread="three" aria-pressed="${state.tarotSpread === 'three'}">三张牌阵</button>
          </div>
          <p class="spread-desc">${esc(Tarot.SPREADS[state.tarotSpread].description)}</p>
          <div class="draw-panel__foot">
            <button class="btn btn--primary" type="button" data-action="draw-tarot" ${state.tarotDrawing ? 'disabled' : ''}>${icon('shuffle')}${state.tarotDrawing ? '洗牌中…' : (state.tarot ? '重新洗牌抽牌' : '洗牌 · 抽牌')}</button>
          </div>
          <div class="draw-note">${icon('info')}<span>本次抽牌仅保留在当前会话；如需进入历史，请生成融合报告并在确认后保存。</span></div>
        </section>

        <section class="panel draw-stage-panel" aria-live="polite">
          ${state.tarotDrawing ? `<div class="draw-stage is-shuffling"><div class="draw-stage__back-stack"><div class="card-back"><span class="card-back__stars"></span></div><div class="card-back"></div><div class="card-back"></div></div></div><div class="draw-stage__idle-text">洗牌中 · 让象征自己浮现</div>` :
          state.tarot ? renderDrawResult() :
          `<div class="draw-stage is-empty">
            <div class="draw-stage__back-stack"><div class="card-back"><span class="card-back__stars"></span></div><div class="card-back"></div><div class="card-back"></div></div>
            <div class="draw-stage__idle-text">三张牌背叠在一起<br>选择牌阵，然后点击「洗牌 · 抽牌」</div>
          </div>`}
        </section>
      </div>

      <section class="tarot-gallery-section" aria-labelledby="tarot-gallery-heading">
        <div class="section-head">
          <div><span class="eyebrow">THE COMPLETE DECK</span><h2 id="tarot-gallery-heading">七十八张<em>牌面</em></h2></div>
          <p>从愚者到世界，从权杖到星币。点击牌面查看正位、逆位、关键词与牌面象征。</p>
        </div>
        <div class="tarot-filters">
          <div class="filter-pills" role="group" aria-label="筛选塔罗牌">
            ${[['all', '全部'], ['major', '大阿尔卡那'], ['wands', '权杖'], ['cups', '圣杯'], ['swords', '宝剑'], ['pentacles', '星币']].map(([key, label]) => `<button class="filter-pill ${state.tarotFilter === key ? 'is-active' : ''}" type="button" data-tarot-filter="${key}">${label}</button>`).join('')}
          </div>
          <div class="search-box">${icon('search')}<input id="tarot-search" type="search" placeholder="搜索牌名、关键词…" value="${esc(state.tarotQuery)}" aria-label="搜索塔罗牌"></div>
        </div>
        <div class="tarot-gallery-count mb-8" id="tarot-count">${filterTarot().length} / 78</div>
        <div class="tarot-gallery-grid" id="tarot-gallery-grid">${renderTarotTiles()}</div>
      </section>
    </div>`;
  }

  function renderDrawResult() {
    const t = state.tarot;
    return `<div class="draw-result">
      <div class="draw-result-head">
        <h3>${esc(t.spreadLabel)} · 已落定</h3>
        <span class="badge badge--live">${esc(t.cards.map((c) => c.orientationLabel).join(' / '))}</span>
      </div>
      <div class="cards-row ${t.spread === 'single' ? 'cards-row--single' : 'cards-row--three'}">
        ${t.cards.map((c, index) => `<div class="draw-card is-dealt ${state.tarotRevealing ? '' : 'is-revealed'}" style="--delay:${index * 0.12}s" data-card-id="${c.cardId}" data-orientation="${c.orientation}" role="button" tabindex="0" aria-label="查看 ${esc(c.name)} ${esc(c.orientationLabel)} 牌义">
          <div class="draw-card__inner">
            <div class="draw-card__back">${cardBackHTML()}</div>
            <div class="draw-card__face">${tarotFace(Tarot.getById(c.cardId), { reversed: c.orientation === 'reversed' })}</div>
          </div>
          <div class="draw-card__caption"><span>${esc(c.positionLabel)}</span><strong>${esc(c.name)}</strong><em>${esc(c.orientationLabel)}</em></div>
        </div>`).join('')}
      </div>
      <div class="draw-summary">
        ${t.cards.map((c) => `<p><strong style="color:var(--gold)">${esc(c.positionLabel)} / ${esc(c.name)} ${esc(c.orientationLabel)}：</strong>${esc(c.meaning)}</p>`).join('')}
        <div class="draw-summary__chips">${t.cards.map((c) => `<span class="chip">${esc(c.name)} · ${esc(c.orientationLabel)}</span>`).join('')}</div>
        <div class="draw-summary__actions">
          <button class="btn btn--small btn--primary" type="button" data-action="open-result-card" data-scope="tarot">${icon('sparkle')}生成抽卡牌面 · 分享</button>
          <button class="btn btn--small" type="button" data-nav="report">带入融合报告 ${icon('arrow')}</button>
          <button class="btn btn--small" type="button" data-action="draw-tarot">${icon('refresh')}再抽一次</button>
        </div>
      </div>
    </div>`;
  }

  function filterTarot() {
    const q = String(state.tarotQuery || '').trim().toLowerCase();
    let cards = Tarot.all();
    if (state.tarotFilter === 'major') cards = cards.filter((c) => c.arcana === 'major');
    else if (['wands', 'cups', 'swords', 'pentacles'].includes(state.tarotFilter)) cards = cards.filter((c) => c.suit === state.tarotFilter);
    if (q) cards = cards.filter((c) => [c.name, c.nameEn, c.suitName, c.keywords.upright.join(' '), c.keywords.reversed.join(' ')].join(' ').toLowerCase().includes(q));
    return cards;
  }

  function renderTarotTiles() {
    const cards = filterTarot();
    if (!cards.length) return `<div class="hex-empty" style="grid-column:1/-1">没有找到匹配的牌。试试「愚者」「月亮」「圣杯」或更短的关键词。</div>`;
    return cards.map((c) => `<button class="tarot-tile" type="button" data-card-id="${c.id}" aria-label="查看 ${esc(c.name)} 牌义">
      ${tarotFace(c)}
      <span class="tarot-tile__label"><strong>${esc(c.name)}</strong><span>${esc(c.nameEn.replace(/^The /, ''))}</span></span>
    </button>`).join('');
  }

  function updateTarotGallery() {
    const grid = document.getElementById('tarot-gallery-grid');
    const count = document.getElementById('tarot-count');
    if (grid) grid.innerHTML = renderTarotTiles();
    if (count) count.textContent = `${filterTarot().length} / 78`;
  }

  function updateHexGallery() {
    const grid = document.getElementById('hex-grid');
    const count = document.getElementById('hex-count');
    if (grid) grid.innerHTML = renderHexCards(state.hexQuery);
    if (count) count.textContent = `${filterHexagrams(state.hexQuery).length} / 64`;
  }

  function openTarotModal(id, orientation = 'upright') {
    const card = Tarot.getById(id);
    if (!card) return;
    const reversed = orientation === 'reversed';
    const content = `<div class="tarot-detail">
      <div class="tarot-detail__layout">
        <div class="tarot-detail__art">${tarotFace(card, { reversed })}</div>
        <div>
          <div class="tarot-detail__head">
            <h2>${esc(card.name)}</h2>
            <p>${esc(card.nameEn)} · ${esc(card.arcanaLabel)}${card.suitName ? ` · ${esc(card.suitName)}` : ''} · ${esc(card.roman)}</p>
            <div class="tarot-detail__meta">
              <span class="chip chip--gold">${esc(card.element)}元素</span>
              ${card.suitName && card.arcana === 'minor' ? `<span class="chip">${esc(card.suitName)}</span>` : ''}
              ${card.rankLabel ? `<span class="chip">${esc(card.rankLabel)}</span>` : ''}
              <span class="chip">${esc(card.correspondence || '象征传统')}</span>
            </div>
          </div>
          <div class="tarot-meaning">
            <h3><span>正位 / UPRIGHT</span><span style="font-family:var(--font-mono);font-size:8px">${reversed ? '同时呈现' : '本次抽牌'}</span></h3>
            <p>${esc(card.upright)}</p>
            <div class="chip-row">${card.keywords.upright.map((k) => `<span class="chip chip--gold">${esc(k)}</span>`).join('')}</div>
          </div>
          <div class="tarot-meaning tarot-meaning--rev">
            <h3><span>逆位 / REVERSED</span><span style="font-family:var(--font-mono);font-size:8px">内折 / 延迟 / 觉察</span></h3>
            <p>${esc(card.reversed)}</p>
            <div class="chip-row">${card.keywords.reversed.map((k) => `<span class="chip chip--cinnabar">${esc(k)}</span>`).join('')}</div>
          </div>
          <div class="tarot-symbolism"><h4>SYMBOLISM / 牌面象征</h4><p>${esc(card.symbolism)}</p></div>
          <div class="tarot-detail__advice">${esc(card.advice)}</div>
          <p class="tarot-detail__source">${esc(DATA.tarot.meta.source)}<br>${esc(DATA.tarot.meta.artNote)}</p>
        </div>
      </div>
    </div>`;
    openModal({
      title: `塔罗 · ${card.name}`,
      subtitle: '象征不是判决，逆位也不是坏牌',
      content,
      wide: true,
      footer: `<button class="btn btn--small btn--quiet" type="button" data-modal-close>关闭</button><button class="btn btn--small btn--primary" type="button" data-nav="report">带入融合报告</button>`,
      onMount: (root) => {
        const nav = root.querySelector('[data-nav="report"]');
        if (nav) nav.addEventListener('click', () => closeModal(false));
      }
    });
  }

  /* ---------------------------------------------------------------------
     MBTI 十六人格（心理学镜像）
     --------------------------------------------------------------------- */
  function renderMbti() {
    const selected = state.mbti;
    const groups = MBTI.groups();
    const allTypes = MBTI.all();
    const quizAnswered = Object.values(state.mbtiQuiz).filter(Boolean).length;
    return `<div class="view">
      ${pageHead({
        index: '05',
        eyebrow: 'PSYCHOLOGICAL MIRROR / 性格倾向',
        title: '选定你的 <em>MBTI</em>，照见惯性',
        description: '作为现代心理学的第四面镜子，MBTI 不定义你“只能是谁”，而是帮你看清日常做决定时的能量来源与偏好惯性。选定后可自动融入抽卡牌面与分享结果。',
        aside: '16 TYPES<br>4 DIMENSIONS<br>OPTIONAL MIRROR'
      })}

      <div class="mbti-layout">
        <section class="panel mbti-board">
          <div class="mbti-board__head">
            <div>
              <span class="eyebrow">SELECT YOUR TYPE / 直接选择</span>
              <h2>十六型人格图谱</h2>
            </div>
            ${selected ? `<span class="badge badge--live">已选 ${esc(selected.code)}</span>` : '<span class="badge badge--muted">未选择</span>'}
          </div>
          <div class="mbti-groups">
            ${groups.map((g) => `<div class="mbti-group">
              <div class="mbti-group__title" style="color:${g.color}"><strong>${esc(g.name)}</strong><span>${esc(g.label)}</span></div>
              <div class="mbti-grid">
                ${allTypes.filter((t) => t.group === g.key).map((t) => `<button class="mbti-card holo-surface ${selected && selected.code === t.code ? 'is-active' : ''}" data-holo data-holo-tilt="8" type="button" data-mbti-code="${t.code}">
                  <div class="holo-foil" aria-hidden="true"></div>
                  <div class="holo-glare" aria-hidden="true"></div>
                  <span class="mbti-card__glyph" style="color:${g.color}">${esc(t.glyph)}</span>
                  <strong>${esc(t.code)}</strong>
                  <span>${esc(t.name)}</span>
                </button>`).join('')}
              </div>
            </div>`).join('')}
          </div>
        </section>

        <aside class="panel mbti-side">
          ${selected ? `<div class="mbti-selected">
            <span class="eyebrow">CURRENT MIRROR / 当前人格镜像</span>
            <div class="mbti-selected__head">
              <span class="mbti-selected__glyph" style="color:${selected.color}">${esc(selected.glyph)}</span>
              <div>
                <h3>${esc(selected.code)} · ${esc(selected.name)}</h3>
                <p>${esc(selected.groupName)} · ${esc(selected.groupLabel)}</p>
              </div>
            </div>
            <div class="chip-row">${selected.keywords.map((k) => `<span class="chip chip--gold">${esc(k)}</span>`).join('')}</div>
            <p class="mbti-selected__summary">${esc(selected.summary)}</p>
            <div class="mbti-selected__advice">${esc(selected.advice)}</div>
            <div class="draw-summary__actions">
              <button class="btn btn--small btn--primary" type="button" data-action="open-result-card" data-scope="all">${icon('sparkle')}生成抽卡牌面</button>
              <button class="btn btn--small" type="button" data-nav="report">进入融合报告 ${icon('arrow')}</button>
              <button class="btn btn--small btn--quiet" type="button" data-action="clear-mbti">清除选择</button>
            </div>
          </div>` : `<div class="mbti-selected is-empty">
            <span class="eyebrow">QUICK QUIZ / 30 秒直觉快测</span>
            <h3>还不确定自己的 MBTI？</h3>
            <p>凭第一直觉选出 4 题，立即推导出你的性格镜像。</p>
          </div>`}

          <div class="mbti-quiz">
            <div class="mbti-quiz__head">
              <span class="eyebrow">FOUR DIMENSIONS / 四维快测</span>
              <span class="tiny-caps">${quizAnswered} / 4</span>
            </div>
            ${MBTI.QUICK_QUIZ.map((item, idx) => `<div class="quiz-item">
              <p class="quiz-item__q"><span>0${idx + 1}</span>${esc(item.question)}</p>
              <div class="quiz-item__opts">
                <button class="quiz-opt ${state.mbtiQuiz[item.dim] === item.a.val ? 'is-active' : ''}" type="button" data-quiz-dim="${item.dim}" data-quiz-val="${item.a.val}"><b>${item.a.val}</b><span>${esc(item.a.label)}</span></button>
                <button class="quiz-opt ${state.mbtiQuiz[item.dim] === item.b.val ? 'is-active' : ''}" type="button" data-quiz-dim="${item.dim}" data-quiz-val="${item.b.val}"><b>${item.b.val}</b><span>${esc(item.b.label)}</span></button>
              </div>
            </div>`).join('')}
          </div>
        </aside>
      </div>
    </div>`;
  }

  /* ---------------------------------------------------------------------
     抽卡牌面 · 仪式感揭晓 · 隐私可控分享链接 · Canvas 海报导出
     --------------------------------------------------------------------- */
  const SHARE_DEPS = { Tarot, Yijing, Bazi, MBTI };

  function currentQuestionText() {
    return Share.sanitizeQuestion(
      (state.report && state.report.question) ||
      state.reportDraft.question ||
      state.yijingQuestion ||
      state.shareQuestion ||
      ''
    );
  }

  function buildSessionModel(scope = 'all') {
    if (!Share) return null;
    const session = scope === 'tarot'
      ? { tarot: state.tarot, mbti: state.mbti }
      : { tarot: state.tarot, yijing: state.yijing, bazi: state.bazi, mbti: state.mbti };
    const payload = Share.fromSession(session);
    const q = currentQuestionText();
    return Share.buildModel(payload, SHARE_DEPS, { question: q });
  }

  function shareUrlFor(model, includeQuestion = false) {
    return Share.buildUrl(model.payload, location.href, {
      includeQuestion,
      question: includeQuestion ? (model.question || currentQuestionText()) : ''
    });
  }

  function formatCardDate(date) {
    const d = date instanceof Date ? date : new Date(date);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }

  function renderResultCard(model, opts = {}) {
    if (!model) return '';
    const r = model.rarity;
    const t = model.tarot;
    const interactive = Boolean(opts.interactive);
    const showQuestion = Boolean(opts.showQuestion && model.question);
    const cardAttr = (c) => interactive
      ? `data-card-id="${c.card.id}" data-orientation="${c.reversed ? 'reversed' : 'upright'}" role="button" tabindex="0" aria-label="查看 ${esc(c.card.name)} 牌义"`
      : '';

    let art = '';
    if (t) {
      if (t.cards.length === 3) {
        art = `<div class="gacha-fan">
          ${t.cards.map((c, i) => `<div class="gacha-fan__card gacha-fan__card--${i}" ${cardAttr(c)}>${tarotFace(c.card, { reversed: c.reversed })}<span class="gacha-fan__pos">${esc(c.positionLabel)}</span></div>`).join('')}
        </div>`;
      } else {
        art = `<div class="gacha-fan gacha-fan--single"><div class="gacha-fan__card gacha-fan__card--1" ${cardAttr(t.main)}>${tarotFace(t.main.card, { reversed: t.main.reversed })}</div></div>`;
      }
    } else if (model.yijing) {
      art = `<div class="gacha-emblem"><span class="gacha-emblem__sym">${unicodeHex(model.yijing.primary.id)}</span><small>${esc(model.yijing.primary.fullName)}</small></div>`;
    } else if (model.mbti) {
      art = `<div class="gacha-emblem"><span class="gacha-emblem__sym">${esc(model.mbti.glyph)}</span><small>${esc(model.mbti.code)}</small></div>`;
    } else if (model.bazi) {
      art = `<div class="gacha-emblem"><span class="gacha-emblem__sym">${esc(model.bazi.stem)}</span><small>${esc(model.bazi.element)}日主</small></div>`;
    }

    const mirrors = [];
    if (t) mirrors.push(`<div><span>塔罗</span><b>${esc(t.cards.length === 3 ? t.cards.map((c) => c.card.name).join('·') : `${t.main.card.name}${t.main.orientationLabel}`)}</b></div>`);
    if (model.yijing) mirrors.push(`<div><span>周易</span><b>${esc(model.yijing.primary.fullName)}${model.yijing.changed ? ` → ${esc(model.yijing.changed.name)}` : ''}</b></div>`);
    if (model.mbti) mirrors.push(`<div><span>MBTI</span><b>${esc(model.mbti.code)} · ${esc(model.mbti.name)}</b></div>`);
    if (model.bazi) mirrors.push(`<div><span>日主</span><b>${esc(model.bazi.stem)}${esc(model.bazi.element)}</b></div>`);

    const keywords = t
      ? t.main.keywords
      : (model.mbti ? model.mbti.keywords : (model.yijing ? String(model.yijing.primary.keywords || '').split(/\s+/).slice(0, 3) : []));

    const isSealed = Boolean(opts.sealed);
    const flyClass = opts.flyIn ? 'is-fly-in' : (opts.animate ? 'is-revealing' : '');
    const editionLabel = r.key === 'mythic' ? '太虚幻彩典藏' : (r.key === 'gold' ? '鎏金星穹典藏' : (r.key === 'purple' ? '紫微流光珍藏' : '沧溟星辉珍藏'));
    const mainCardObj = t ? t.main.card : null;
    const bgTone = mainCardObj ? (mainCardObj.tone || 'gold') : 'gold';
    const brandShieldSVG = TarotArt ? `<svg class="holo-brand-shield" viewBox="0 0 100 100" aria-hidden="true"><path d="${TarotArt.BRAND_LOGO_PATH}" fill="none" stroke="currentColor" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>` : '';
    return `<div class="gacha-shell ${isSealed ? 'is-sealed' : 'is-opened'} ${opts.flyIn ? 'is-fly-shell' : ''}" data-gacha-shell>
      <div class="gacha-card holo-unified rarity-${r.key} tone-${esc(bgTone)} ${flyClass}" id="${esc(opts.id || 'gacha-card')}" data-holo data-holo-tilt="10">
        <div class="holo-unified__nebula" aria-hidden="true"></div>
        <div class="holo-unified__magic" aria-hidden="true"></div>
        <div class="holo-window__sparkles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="holo-foil holo-foil--prism" aria-hidden="true"></div>
        <div class="holo-glare" aria-hidden="true"></div>
        <div class="gacha-card__shine" aria-hidden="true"></div>

        <header class="holo-unified__top">
          <span class="holo-unified__series">${brandShieldSVG}<b>${esc(r.tier)}</b><em>XUANJING XXV</em></span>
          <span class="holo-unified__stars" aria-label="${r.stars} 星">${'★'.repeat(r.stars)}</span>
          <span class="holo-unified__num">No.${esc(model.serial.slice(-3))}</span>
        </header>

        ${showQuestion ? `<div class="holo-unified__question"><span>问 ·</span>${esc(model.question)}</div>` : ''}

        <div class="holo-unified__stage">
          <div class="gacha-card__art">${art}</div>
        </div>

        <div class="holo-glass-plate">
          <div class="holo-glass-plate__en">${esc(model.subtitleEn || 'SYMBOLIC MIRROR')}</div>
          <div class="holo-glass-plate__row">
            <h3 class="holo-glass-plate__title">${esc(model.title)}</h3>
            <span class="holo-glass-plate__badge">${esc(r.label)}</span>
          </div>
          <p class="holo-glass-plate__oracle">「${esc(model.oracle)}」</p>
          ${keywords.length ? `<div class="holo-glass-plate__keys">${keywords.map((k) => `<span>✦ ${esc(k)}</span>`).join('')}</div>` : ''}
          ${mirrors.length ? `<div class="holo-glass-plate__mirrors">${mirrors.join('')}</div>` : ''}
          <footer class="holo-glass-plate__foot">
            <span>No. XXV-${esc(model.serial)}</span>
            <span>${esc(formatCardDate(model.at))}</span>
            <span>· ${esc(editionLabel)}</span>
          </footer>
        </div>
      </div>
      ${isSealed ? `<button class="gacha-seal" type="button" data-action="unseal-result-card">
        <span class="gacha-seal__ring"></span>
        <span class="gacha-seal__sigil">启</span>
        <strong>轻触揭晓星穹镭射卡</strong>
        <small>${esc(r.tier)} · ${esc(r.glow)}</small>
      </button>` : ''}
    </div>`;
  }

  function renderSharePrivacyControl(model) {
    const q = model.question || currentQuestionText();
    return `<div class="share-privacy-box">
      <div class="share-privacy-box__badge">${icon('shield')}<span>隐私自动保护：分享链接自动剥离出生年月日、具体时刻、完整四柱与个人记忆，仅保留牌面/卦象/MBTI/日主属性。</span></div>
      ${q ? `<label class="share-toggle">
        <input type="checkbox" data-action="toggle-share-question" ${state.shareIncludeQuestion ? 'checked' : ''}>
        <span>在分享链接与海报中显示我的提问（默认隐藏）</span>
      </label>
      <p class="share-privacy-box__preview">${state.shareIncludeQuestion ? `将公开提问：「${esc(q)}」` : '当前已隐藏你的提问，好友只能看到抽卡牌面。'}</p>` : `<p class="share-privacy-box__preview">本次未填写提问，分享将只展示纯净抽卡牌面。</p>`}
    </div>`;
  }

  function resultActionsHTML() {
    return `<div class="gacha-actions">
      <button class="btn btn--small btn--primary" type="button" data-action="share-card-direct">${icon('share')}直接分享卡片</button>
      <button class="btn btn--small" type="button" data-action="copy-result-link">${icon('copy')}复制分享链接</button>
      <button class="btn btn--small" type="button" data-action="save-result-image">${icon('save')}保存高清卡片</button>
    </div>`;
  }

  function renderReportResultStage() {
    if (!state.tarot && !state.yijing && !state.mbti) return '';
    const model = buildSessionModel('all');
    if (!model) return '';
    state.shareModel = model;
    return `<section class="gacha-stage no-print" aria-label="抽卡结果牌面">
      <div class="gacha-stage__copy">
        <span class="eyebrow">FINAL DRAW / 典藏抽卡结果</span>
        <h2>这一次，你抽到了<em>${esc(model.rarity.tier)} · ${esc(model.rarity.label)}</em></h2>
        <p>${esc(model.rarity.note)}</p>
        ${renderSharePrivacyControl(model)}
        ${resultActionsHTML()}
        <button class="text-button text-button--muted mt-8" type="button" data-action="replay-fly-in">${icon('refresh')}重播 3D 飞入揭晓</button>
      </div>
      <div class="gacha-stage__card">${renderResultCard(model, { flyIn: true, interactive: true, showQuestion: state.shareIncludeQuestion })}</div>
    </section>`;
  }

  function openResultCardModal(scope) {
    const model = buildSessionModel(scope);
    if (!model || (!model.tarot && !model.yijing && !model.mbti && !model.bazi)) {
      showToast('请先完成抽牌、起卦或选择 MBTI。', 'error');
      return;
    }
    state.shareModel = model;
    openModal({
      title: `抽卡牌面 · ${model.rarity.tier} ${model.rarity.label}`,
      subtitle: model.rarity.note,
      content: `<div class="gacha-modal">
        ${renderResultCard(model, { animate: true, id: 'gacha-card-modal', showQuestion: state.shareIncludeQuestion })}
        ${renderSharePrivacyControl(model)}
      </div>`,
      footer: resultActionsHTML(),
      narrow: true
    });
  }

  function renderSharePage() {
    const { code, question } = Share ? Share.parseHash(location.hash) : { code: '', question: '' };
    const payload = Share ? Share.decode(code) : null;
    const model = payload ? Share.buildModel(payload, SHARE_DEPS, { question }) : null;
    if (!model) {
      return `<div class="view"><section class="panel panel--pad share-invalid">
        <span class="eyebrow">SHARED DRAW</span>
        <h1>这个分享链接无法识别</h1>
        <p>链接可能被截断或参数不完整。你可以亲自抽一张属于自己的牌。</p>
        <button class="btn btn--primary mt-16" type="button" data-nav="tarot">${icon('shuffle')}我也抽一张</button>
      </section></div>`;
    }
    state.shareModel = model;
    state.shareIncludeQuestion = Boolean(model.question);
    return `<div class="view share-page">
      <section class="gacha-stage gacha-stage--shared">
        <div class="gacha-stage__copy">
          <span class="eyebrow">A FRIEND'S DRAW / 好友分享的抽卡</span>
          <h2>TA 抽到了<em>${esc(model.rarity.tier)} · ${esc(model.rarity.label)}</em></h2>
          ${model.question ? `<p class="share-question-banner"><span>TA 的提问：</span>「${esc(model.question)}」</p>` : ''}
          <p>${esc(model.rarity.note)}</p>
          ${model.tarot ? `<div class="share-meanings">${model.tarot.cards.map((c) => `<p><strong>${esc(c.positionLabel)} · ${esc(c.card.name)}${esc(c.orientationLabel)}：</strong>${esc(c.meaning)}</p>`).join('')}</div>` : ''}
          ${model.yijing ? `<p class="share-hex"><strong>${unicodeHex(model.yijing.primary.id)} ${esc(model.yijing.primary.fullName)}：</strong>${esc(model.yijing.primary.advice || model.yijing.primary.summary || '')}</p>` : ''}
          ${model.mbti ? `<p class="share-hex"><strong>MBTI · ${esc(model.mbti.code)} ${esc(model.mbti.name)}：</strong>${esc(model.mbti.summary)}</p>` : ''}
          <div class="gacha-actions">
            <button class="btn btn--small btn--primary" type="button" data-nav="tarot">${icon('shuffle')}我也抽一张</button>
            <button class="btn btn--small" type="button" data-action="save-result-image">${icon('save')}保存这张牌面</button>
          </div>
          <p class="gacha-stage__privacy">${icon('shield')}<span>此分享已自动剥离出生日期等私人信息，由你设备本地数据还原，仅作文化反思与体验。</span></p>
        </div>
        <div class="gacha-stage__card">${renderResultCard(model, { animate: true, interactive: true, sealed: !state.shareRevealed, showQuestion: Boolean(model.question) })}</div>
      </section>
    </div>`;
  }

  async function shareResultLink() {
    const model = state.shareModel;
    if (!model) return;
    const url = shareUrlFor(model, state.shareIncludeQuestion);
    const text = Share.buildShareText(model, state.shareIncludeQuestion);
    if (navigator.share && /^https?:/.test(location.protocol)) {
      try {
        await navigator.share({ title: `玄境 25 · ${model.rarity.tier} ${model.title}`, text, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    await copyResultLink();
  }

  async function copyResultLink() {
    const model = state.shareModel;
    if (!model) return;
    const url = shareUrlFor(model, state.shareIncludeQuestion);
    const text = Share.buildShareText(model, state.shareIncludeQuestion);
    const ok = await copyText(`${text}\n${url}`);
    if (location.protocol === 'file:') {
      showToast(ok ? '链接已复制（可粘贴到新标签页验证预览；部署到公网域名或迁移小程序后即可发给微信好友）。' : '复制失败。', ok ? 'info' : 'error');
    } else {
      showToast(ok ? '分享链接已复制，发给好友即可直接看到牌面。' : '复制失败，请手动复制。', ok ? 'success' : 'error');
    }
  }

  /* ---------- 零依赖 Canvas 高清牌面海报导出（兼容小程序 Canvas 2D 思路） ---------- */
  const RARITY_COLORS = {
    mythic: { a: '#ffe4a3', b: '#d49a3a', bg1: '#332410', bg2: '#090705' },
    gold: { a: '#f0d49a', b: '#b88b41', bg1: '#282014', bg2: '#0b0907' },
    purple: { a: '#cbb4f0', b: '#7d5fb5', bg1: '#1f1830', bg2: '#09070f' },
    blue: { a: '#a9cfe0', b: '#4f87a3', bg1: '#132433', bg2: '#060c12' }
  };
  const TONE_COLORS = { ember: '#d88f6f', tide: '#7faebe', steel: '#a5bdcb', jade: '#8bb9a5', gold: '#d7bc89' };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
    const chars = Array.from(String(text || ''));
    let line = '';
    let lines = 0;
    for (let i = 0; i < chars.length; i += 1) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines += 1;
        if (lines === maxLines) { ctx.fillText(`${line.slice(0, -1)}…`, x, y); return y; }
        ctx.fillText(line, x, y);
        line = chars[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, y);
    return y;
  }

  function drawCanvasSparkle(ctx, x, y, r, color, alpha = 0.85) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    const k = r * 0.24;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + k, y - k, x + r, y);
    ctx.quadraticCurveTo(x + k, y + k, x, y + r);
    ctx.quadraticCurveTo(x - k, y + k, x - r, y);
    ctx.quadraticCurveTo(x - k, y - k, x, y - r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawMiniCard(ctx, c, x, y, w, h, rot) {
    const pal = TarotArt ? TarotArt.getPalette(c.card) : { bg1: '#241838', bg2: '#0f0b1e', bg3: '#18142e', main: '#f3d28f', glow: '#fff0c4', sub: '#b48bff', sky: '#6ee7dc' };
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(rot);
    ctx.shadowColor = 'rgba(0,0,0,0.62)';
    ctx.shadowBlur = 32;
    const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    g.addColorStop(0, pal.bg1);
    g.addColorStop(0.55, pal.bg2);
    g.addColorStop(1, pal.bg3);
    roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.065);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;

    // 内部剪裁绘制动漫星穹光晕 + 法阵
    ctx.save();
    roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.065);
    ctx.clip();

    const aura = ctx.createRadialGradient(0, -h * 0.08, 4, 0, -h * 0.08, w * 0.65);
    aura.addColorStop(0, `${pal.main}66`);
    aura.addColorStop(0.55, `${pal.sub}26`);
    aura.addColorStop(1, 'transparent');
    ctx.fillStyle = aura;
    ctx.fillRect(-w / 2, -h / 2, w, h);

    // 动漫拱门金线
    ctx.strokeStyle = pal.main;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1.4;
    roundRect(ctx, -w / 2 + w * 0.06, -h / 2 + w * 0.06, w * 0.88, h - w * 0.12, w * 0.045);
    ctx.stroke();

    // 法阵圆环 + 动漫原型发光符号
    ctx.save();
    if (c.reversed) {
      ctx.translate(0, -h * 0.07);
      ctx.rotate(Math.PI);
      ctx.translate(0, h * 0.07);
    }
    if (TarotArt) {
      TarotArt.drawCanvasAnimeBackdrop(ctx, c.card, 0, -h * 0.07, w * 0.3);
    }
    drawCanvasSparkle(ctx, -w * 0.28, -h * 0.28, w * 0.04, pal.glow, 0.85);
    drawCanvasSparkle(ctx, w * 0.27, -h * 0.22, w * 0.032, pal.sky, 0.8);
    ctx.globalAlpha = 0.96;
    ctx.fillStyle = pal.glow;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(w * 0.25)}px serif`;
    ctx.fillText(String(c.card.glyph || '玄'), 0, -h * 0.07);
    ctx.restore();

    // 底部柔和暗化渐变衬字
    const vig = ctx.createLinearGradient(0, h * 0.12, 0, h / 2);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(1, 'rgba(7, 6, 16, 0.88)');
    ctx.fillStyle = vig;
    ctx.fillRect(-w / 2, h * 0.12, w, h * 0.38);

    // 彩虹斜向镭射微光
    const sheen = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.42, 'rgba(130, 236, 224, 0.14)');
    sheen.addColorStop(0.55, 'rgba(255, 226, 152, 0.18)');
    sheen.addColorStop(0.7, 'rgba(198, 152, 255, 0.14)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();

    // 外边框高光
    roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.065);
    ctx.strokeStyle = pal.main;
    ctx.globalAlpha = 0.82;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 罗马数字 + 牌名
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.glow;
    ctx.font = `bold ${Math.round(w * 0.075)}px serif`;
    ctx.fillText(String(c.card.roman || ''), 0, -h / 2 + w * 0.12);
    ctx.fillStyle = '#f8f1e2';
    ctx.font = `bold ${Math.round(w * 0.1)}px serif`;
    ctx.fillText(c.card.name, 0, h / 2 - w * 0.2);
    ctx.fillStyle = pal.sky;
    ctx.font = `${Math.round(w * 0.068)}px sans-serif`;
    ctx.fillText(`${c.positionLabel} · ${c.orientationLabel}`, 0, h / 2 - w * 0.09);
    ctx.restore();
  }

  function renderResultCanvas(model, includeQuestion = false) {
    const W = 900, H = 1360, P = 46;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const mainCard = model.tarot ? model.tarot.main.card : null;
    const pal = TarotArt ? TarotArt.getPalette(mainCard) : { bg1: '#281b3b', bg2: '#0f0b20', bg3: '#181432', main: '#f3d28f', glow: '#fff0c4', sub: '#b48bff', sky: '#6ee7dc' };
    const serif = '"Songti SC","STSong","SimSun","Noto Serif SC","Noto Serif CJK SC",serif';
    const sans = '"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
    const editionLabel = model.rarity.key === 'mythic' ? '太虚幻彩典藏' : (model.rarity.key === 'gold' ? '鎏金星穹典藏' : (model.rarity.key === 'purple' ? '紫微流光珍藏' : '沧溟星辉珍藏'));

    // 1. 全幅一体式星穹深紫底（零白边黑框割裂感！）
    roundRect(ctx, 0, 0, W, H, 52);
    ctx.save();
    ctx.clip();

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, pal.bg1);
    bg.addColorStop(0.45, pal.bg2);
    bg.addColorStop(0.78, '#151231');
    bg.addColorStop(1, pal.bg3);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 2. 极光星云漫反射（紫金 + 青碧动漫极光）
    const neb1 = ctx.createRadialGradient(W * 0.22, H * 0.18, 20, W * 0.22, H * 0.18, 520);
    neb1.addColorStop(0, `${pal.sky}44`);
    neb1.addColorStop(1, 'transparent');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, W, H);

    const neb2 = ctx.createRadialGradient(W * 0.8, H * 0.34, 20, W * 0.8, H * 0.34, 520);
    neb2.addColorStop(0, `${pal.sub}48`);
    neb2.addColorStop(1, 'transparent');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, W, H);

    const neb3 = ctx.createRadialGradient(W * 0.5, H * 0.86, 30, W * 0.5, H * 0.86, 540);
    neb3.addColorStop(0, `${pal.main}38`);
    neb3.addColorStop(1, 'transparent');
    ctx.fillStyle = neb3;
    ctx.fillRect(0, 0, W, H);

    // 3. 大背景动漫魔法阵 + 满天星芒
    if (TarotArt) {
      TarotArt.drawCanvasAnimeBackdrop(ctx, mainCard, W / 2, 430, 310);
    }
    let seed = Number(model.serial) + 29;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    for (let i = 0; i < 85; i += 1) {
      ctx.fillStyle = i % 3 === 0 ? pal.glow : '#ffffff';
      ctx.globalAlpha = 0.25 + rnd() * 0.65;
      ctx.beginPath();
      ctx.arc(rnd() * W, rnd() * H, rnd() * 1.9 + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawCanvasSparkle(ctx, 118, 175, 16, pal.glow, 0.9);
    drawCanvasSparkle(ctx, 786, 210, 14, pal.sky, 0.85);
    drawCanvasSparkle(ctx, 96, 635, 11, pal.sub, 0.8);
    drawCanvasSparkle(ctx, 804, 610, 13, pal.glow, 0.85);

    // 4. 顶栏（阶位金章 + 星级 + 编号）
    ctx.textBaseline = 'middle';
    roundRect(ctx, P, 48, 290, 48, 24);
    ctx.fillStyle = 'rgba(14, 11, 30, 0.58)';
    ctx.fill();
    ctx.strokeStyle = `${pal.main}99`;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'left';
    if (TarotArt) {
      TarotArt.drawBrandLogoCanvas(ctx, P + 12, 54, 34, pal.glow, 2.2);
    }
    ctx.fillStyle = pal.glow;
    ctx.font = `bold 24px ${sans}`;
    ctx.fillText(model.rarity.tier, P + 50, 72);
    ctx.fillStyle = 'rgba(248, 240, 224, 0.86)';
    ctx.font = `bold 19px ${sans}`;
    ctx.fillText('XUANJING XXV', P + 114, 73);

    ctx.textAlign = 'center';
    ctx.fillStyle = pal.main;
    ctx.font = `24px ${sans}`;
    ctx.fillText('★'.repeat(model.rarity.stars), W / 2 + 120, 72);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(248, 240, 224, 0.72)';
    ctx.font = `bold 24px ${sans}`;
    ctx.fillText(`No.${model.serial.slice(-3)}`, W - P - 6, 72);

    // 可选提问胶囊
    let artShift = 0;
    if (includeQuestion && model.question) {
      roundRect(ctx, P + 40, 116, W - (P + 40) * 2, 54, 27);
      ctx.fillStyle = 'rgba(10, 8, 24, 0.62)';
      ctx.fill();
      ctx.strokeStyle = `${pal.sky}66`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8f0e2';
      ctx.font = `24px ${sans}`;
      wrapText(ctx, `问 · ${model.question}`, W / 2, 143, W - 180, 30, 1);
      artShift = 38;
    }

    // 5. 主视觉扇形动漫塔罗 / 卦象 / MBTI（直接悬浮在星穹极光中，无黑框割裂！）
    const t = model.tarot;
    if (t) {
      if (t.cards.length === 3) {
        drawMiniCard(ctx, t.cards[0], 78, 214 + artShift, 244, 390, -0.14);
        drawMiniCard(ctx, t.cards[2], W - 322, 214 + artShift, 244, 390, 0.14);
        drawMiniCard(ctx, t.cards[1], W / 2 - 150, 162 + artShift, 300, 480, 0);
      } else {
        drawMiniCard(ctx, t.main, W / 2 - 166, 152 + artShift, 332, 518, 0);
      }
    } else if (model.yijing) {
      ctx.textAlign = 'center'; ctx.fillStyle = pal.glow; ctx.font = `260px ${serif}`;
      ctx.fillText(unicodeHex(model.yijing.primary.id), W / 2, 420 + artShift);
    } else if (model.mbti) {
      ctx.textAlign = 'center'; ctx.fillStyle = pal.glow; ctx.font = `200px ${serif}`;
      ctx.fillText(model.mbti.glyph, W / 2, 390 + artShift);
      ctx.font = `bold 44px ${sans}`;
      ctx.fillText(model.mbti.code, W / 2, 530 + artShift);
    } else if (model.bazi) {
      ctx.textAlign = 'center'; ctx.fillStyle = pal.glow; ctx.font = `200px ${serif}`;
      ctx.fillText(model.bazi.stem, W / 2, 390 + artShift);
      ctx.font = `36px ${serif}`;
      ctx.fillText(`${model.bazi.element}日主`, W / 2, 530 + artShift);
    }

    // 6. 下半部半透明琉璃星穹铭牌（无缝融于整体画面，紧凑无空洞！）
    const plateX = P, plateY = 736 + Math.min(artShift, 24), plateW = W - P * 2, plateH = H - plateY - 40;
    roundRect(ctx, plateX, plateY, plateW, plateH, 34);
    const plateBg = ctx.createLinearGradient(plateX, plateY, plateX + plateW, plateY + plateH);
    plateBg.addColorStop(0, 'rgba(26, 20, 50, 0.78)');
    plateBg.addColorStop(0.55, 'rgba(15, 13, 34, 0.86)');
    plateBg.addColorStop(1, 'rgba(24, 20, 48, 0.84)');
    ctx.fillStyle = plateBg;
    ctx.fill();
    ctx.strokeStyle = `${pal.main}66`;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 铭牌顶部流光装饰线
    const lineG = ctx.createLinearGradient(plateX + 40, plateY, plateX + plateW - 40, plateY);
    lineG.addColorStop(0, 'transparent');
    lineG.addColorStop(0.3, pal.sky);
    lineG.addColorStop(0.5, pal.glow);
    lineG.addColorStop(0.7, pal.sub);
    lineG.addColorStop(1, 'transparent');
    ctx.fillStyle = lineG;
    ctx.fillRect(plateX + 60, plateY, plateW - 120, 3);

    let y = plateY + 54;
    ctx.textAlign = 'left';
    ctx.fillStyle = pal.sky;
    ctx.font = `bold 21px ${sans}`;
    ctx.fillText((model.subtitleEn || 'SYMBOLIC MIRROR').toUpperCase(), plateX + 36, y);

    y += 58;
    ctx.fillStyle = '#fff5e0';
    ctx.font = `bold 60px ${serif}`;
    ctx.fillText(model.title, plateX + 34, y);

    // 右侧发光阶位印章
    ctx.textAlign = 'right';
    ctx.fillStyle = pal.main;
    ctx.font = `bold 28px ${serif}`;
    ctx.fillText(model.rarity.label, plateX + plateW - 36, y + 4);

    // 诗意箴言
    y += 64;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(246, 238, 224, 0.9)';
    ctx.font = `27px ${serif}`;
    y = wrapText(ctx, `「${model.oracle}」`, plateX + 36, y, plateW - 72, 42, 2);

    // 关键词琉璃胶囊
    const keys = t ? t.main.keywords : (model.mbti ? model.mbti.keywords : []);
    if (keys.length) {
      y += 58;
      ctx.font = `22px ${sans}`;
      let kx = plateX + 36;
      keys.forEach((k) => {
        const label = `✦ ${k}`;
        const kw = ctx.measureText(label).width + 32;
        roundRect(ctx, kx, y - 20, kw, 40, 20);
        ctx.fillStyle = `${pal.main}22`;
        ctx.fill();
        ctx.strokeStyle = `${pal.main}66`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = pal.glow;
        ctx.fillText(label, kx + 16, y + 1);
        kx += kw + 14;
      });
    }

    // 多镜合参栏（紧凑卡片格）
    const mirrors = [];
    if (t) mirrors.push(['塔罗', t.cards.length === 3 ? t.cards.map((c) => c.card.name).join('·') : t.main.card.name]);
    if (model.yijing) mirrors.push(['周易', `${model.yijing.primary.fullName}`]);
    if (model.mbti) mirrors.push(['MBTI', model.mbti.code]);
    if (model.bazi) mirrors.push(['日主', `${model.bazi.stem}${model.bazi.element}`]);
    if (mirrors.length) {
      const mY = plateY + plateH - 168;
      roundRect(ctx, plateX + 32, mY, plateW - 64, 82, 16);
      ctx.fillStyle = 'rgba(8, 7, 20, 0.48)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const cw = (plateW - 80) / mirrors.length;
      ctx.textAlign = 'center';
      mirrors.forEach(([k, v], i) => {
        const cx = plateX + 40 + cw * i + cw / 2;
        ctx.fillStyle = 'rgba(202, 196, 224, 0.65)';
        ctx.font = `19px ${sans}`;
        ctx.fillText(k, cx, mY + 26);
        ctx.fillStyle = '#fff3db';
        ctx.font = `bold 24px ${serif}`;
        let label = v;
        while (ctx.measureText(label).width > cw - 12 && label.length > 2) label = label.slice(0, -1);
        ctx.fillText(label === v ? v : `${label}…`, cx, mY + 58);
      });
    }

    // 铭牌底部典藏编号
    const footY = plateY + plateH - 42;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(plateX + 32, footY - 28); ctx.lineTo(plateX + plateW - 32, footY - 28); ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = pal.main;
    ctx.font = `bold 21px ${sans}`;
    ctx.fillText(`No. XXV-${model.serial}`, plateX + 34, footY);

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(220, 214, 240, 0.58)';
    ctx.font = `20px ${sans}`;
    ctx.fillText(formatCardDate(model.at), W / 2, footY);

    ctx.textAlign = 'right';
    ctx.fillStyle = pal.sky;
    ctx.font = `21px ${serif}`;
    ctx.fillText(`· ${editionLabel}`, plateX + plateW - 34, footY);

    // 7. 全幅幻彩镭射彩虹斜光带（把整张卡融为一体！）
    const prism = ctx.createLinearGradient(0, 0, W, H);
    prism.addColorStop(0, 'rgba(110, 231, 220, 0.14)');
    prism.addColorStop(0.28, 'rgba(255, 166, 218, 0.08)');
    prism.addColorStop(0.52, 'rgba(255, 232, 162, 0.14)');
    prism.addColorStop(0.76, 'rgba(176, 138, 255, 0.12)');
    prism.addColorStop(1, 'rgba(110, 231, 220, 0.16)');
    ctx.fillStyle = prism;
    ctx.fillRect(0, 0, W, H);

    // 8. 实体金属全息双重包边
    ctx.restore();
    roundRect(ctx, 5, 5, W - 10, H - 10, 50);
    const rim = ctx.createLinearGradient(0, 0, W, H);
    rim.addColorStop(0, pal.sky);
    rim.addColorStop(0.35, pal.glow);
    rim.addColorStop(0.68, pal.sub);
    rim.addColorStop(1, pal.main);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    roundRect(ctx, 16, 16, W - 32, H - 32, 42);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve) => {
      if (canvas.toBlob) {
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      } else {
        resolve(null);
      }
    });
  }

  /**
   * 直接分享镭射卡片：
   * 1. 手机/支持系统文件分享的浏览器：直接唤起系统分享面板发送真实 PNG 卡片；
   * 2. 桌面浏览器：优先将 PNG 卡片直接写入剪贴板（微信里直接 Ctrl+V 发送），并弹出预览/下载弹窗。
   */
  async function shareCardDirect() {
    const model = state.shareModel;
    if (!model) return;
    const canvas = renderResultCanvas(model, state.shareIncludeQuestion);
    const filename = `xuanjing25-holo-${model.rarity.tier.toLowerCase()}-${model.serial}.png`;
    const shareText = Share.buildShareText(model, state.shareIncludeQuestion);
    const shareUrl = shareUrlFor(model, state.shareIncludeQuestion);

    try {
      const blob = await canvasToBlob(canvas);
      if (blob) {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `玄境 25 · ${model.rarity.tier} ${model.title}`,
            text: shareText
          });
          showToast('已唤起系统卡片分享。');
          return;
        }
        // 桌面端尝试直接复制 PNG 卡片图片到剪贴板，方便直接粘贴到微信聊天
        if (navigator.clipboard && window.ClipboardItem && /^https?:|^http:\/\/(localhost|127\.0\.0\.1)/.test(location.href)) {
          try {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            showToast('镭射卡片图片已复制到剪贴板，可直接粘贴到微信发给好友！');
          } catch (_) { /* 降级到预览弹窗 */ }
        }
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }

    // 兜底打开高清卡片分享弹窗（含长按保存 + 下载 PNG + 一键复制链接）
    let dataUrl = '';
    try { dataUrl = canvas.toDataURL('image/png'); } catch (_) {}
    if (!dataUrl) {
      await shareResultLink();
      return;
    }
    openModal({
      title: `直接分享镭射卡片 · ${model.rarity.tier}`,
      subtitle: '手机长按卡片即可转发微信；电脑点击下载或复制链接',
      content: `<div class="gacha-image-preview"><img src="${dataUrl}" alt="镭射卡片：${esc(model.title)}"></div>
        <p class="share-privacy-box__preview mt-8" style="text-align:center">${esc(shareText)}</p>`,
      footer: `<button class="btn btn--small" type="button" data-action="copy-result-link">${icon('copy')}复制分享链接</button><a class="btn btn--small btn--primary" href="${dataUrl}" download="${esc(filename)}">${icon('save')}下载镭射卡片</a>`,
      narrow: true
    });
  }

  function saveResultImage() {
    const model = state.shareModel;
    if (!model) return;
    let dataUrl = '';
    try { dataUrl = renderResultCanvas(model, state.shareIncludeQuestion).toDataURL('image/png'); } catch (err) { console.error(err); }
    if (!dataUrl) { showToast('牌面图片生成失败。', 'error'); return; }
    const filename = `xuanjing25-${model.rarity.tier.toLowerCase()}-${model.serial}.png`;
    openModal({
      title: '保存抽卡牌面海报',
      subtitle: '手机 / 微信内长按图片即可保存发送；电脑点击下载',
      content: `<div class="gacha-image-preview"><img src="${dataUrl}" alt="抽卡牌面：${esc(model.title)}"></div>`,
      footer: `<button class="btn btn--small btn--quiet" type="button" data-modal-close>关闭</button><a class="btn btn--small btn--primary" href="${dataUrl}" download="${esc(filename)}">${icon('save')}下载 PNG</a>`,
      narrow: true
    });
  }

  /* ---------------------------------------------------------------------
     Report
     --------------------------------------------------------------------- */
  function reportDefaults() {
    const prefs = Memory.getAuthorized();
    return {
      style: state.reportDraft.style || (prefs && prefs.style) || 'rational',
      length: state.reportDraft.length || (prefs && prefs.length) || 'standard',
      question: state.reportDraft.question || ''
    };
  }

  function sourceStatus() {
    return [
      {
        key: 'bazi', label: '生辰八字', icon: 'bazi',
        ready: Boolean(state.bazi), sample: state.baziSample,
        summary: state.bazi ? state.bazi.display.ganzhi : '尚未生成四柱',
        nav: 'bazi'
      },
      {
        key: 'yijing', label: '周易卦象', icon: 'yijing',
        ready: Boolean(state.yijing), sample: state.yijingSample,
        summary: state.yijing ? `本卦 ${state.yijing.primary.name}${state.yijing.changed ? ` · 变卦 ${state.yijing.changed.name}` : ' · 静卦'}` : '尚未起卦',
        nav: 'yijing'
      },
      {
        key: 'tarot', label: '塔罗牌阵', icon: 'tarot',
        ready: Boolean(state.tarot), sample: state.tarotSample,
        summary: state.tarot ? `${state.tarot.spreadLabel} · ${state.tarot.cards.map((c) => c.name).join(' / ')}` : '尚未抽牌',
        nav: 'tarot'
      },
      {
        key: 'mbti', label: 'MBTI 人格（可选）', icon: 'mbti', optional: true,
        ready: Boolean(state.mbti), sample: state.mbtiSample,
        summary: state.mbti ? `${state.mbti.code} · ${state.mbti.name}（${state.mbti.groupName}）` : '未选择（选填，将融入抽卡牌面）',
        nav: 'mbti'
      }
    ];
  }

  function renderReportPage() {
    return state.report ? renderReportView(state.report) : renderReportBuilder();
  }

  function renderReportBuilder() {
    const defaults = reportDefaults();
    const prefs = Memory.getAuthorized();
    const status = sourceStatus();
    const requiredStatus = status.filter((s) => !s.optional);
    const allReady = requiredStatus.every((s) => s.ready);
    return `<div class="view">
      ${pageHead({
        index: '05',
        eyebrow: 'THE FUSION REPORT / 本地模拟 AI',
        title: '把三种语言，<br><em>编成一份报告</em>',
        description: '将本次的八字、周易与塔罗并置，生成一份杂志式文化反思报告。当前版本使用本地规则与模板，不连接外部 AI；每份报告都会明确标注模拟属性。',
        aside: 'SIMULATION MODE<br>NO API KEY<br>LOCAL ONLY'
      })}
      <div class="report-builder">
        <section class="panel report-form">
          <span class="eyebrow">COMPOSITION DESK</span>
          <h2>你带来的问题</h2>
          <form id="report-form" novalidate>
            <div class="field question-box">
              <label for="report-question">想把什么问题放进三种视角？ <span id="question-count">${defaults.question.length} / 1000</span></label>
              <textarea id="report-question" name="question" maxlength="1000" placeholder="例如：我是否应该离开熟悉的环境，去尝试一个更想做的方向？" required>${esc(defaults.question)}</textarea>
              <div class="sample-questions">
                ${[
                  '我是否应该离开现在的环境，去尝试新的方向？',
                  '这段关系里，我需要看见什么？',
                  '如何面对最近持续的焦虑与疲惫？',
                  '我真正想投入的创作方向是什么？'
                ].map((q) => `<button class="chip chip--click" type="button" data-sample-question="${esc(q)}">${esc(q)}</button>`).join('')}
              </div>
            </div>

            <div class="section-label"><span class="section-label__num">多镜素材 / SOURCES</span><span class="tiny-caps">${requiredStatus.filter((s) => s.ready).length} / 3 必选 · MBTI 可选</span></div>
            <div class="source-stack">
              ${status.map((s) => `<div class="source-row ${s.ready ? 'is-ready' : ''}">
                <span class="source-row__icon">${s.ready ? icon('check') : icon(s.icon)}</span>
                <span class="source-row__main"><strong>${esc(s.label)} ${s.sample ? '<span class="badge badge--warn" style="margin-left:5px">示例</span>' : ''}</strong><span>${esc(s.summary)}</span></span>
                <span class="source-row__action">${s.ready ? `<span class="badge badge--live">就绪</span>` : `<button class="text-button" type="button" data-nav="${s.nav}">去生成 ${icon('arrow')}</button>`}</span>
              </div>`).join('')}
            </div>

            <div class="report-options">
              <div><h4>解读风格</h4><div class="option-grid">
                ${[['rational', '理性分析', '结构 / 边界 / 验证'], ['gentle', '温柔陪伴', '承接 / 感受 / 留白'], ['direct', '直白行动', '重点 / 取舍 / 下一步']].map(([key, label, desc]) => `<label class="option-card">
                  <input type="radio" name="style" value="${key}" ${defaults.style === key ? 'checked' : ''}>
                  <span class="option-card__inner"><span class="option-card__title">${label}</span><span class="option-card__desc">${desc}</span></span>
                </label>`).join('')}
              </div></div>
              <div><h4>报告长度</h4><div class="option-grid">
                ${[['brief', '精简', '约 3 分钟'], ['standard', '标准', '约 6 分钟'], ['deep', '深度', '约 10 分钟']].map(([key, label, desc]) => `<label class="option-card">
                  <input type="radio" name="length" value="${key}" ${defaults.length === key ? 'checked' : ''}>
                  <span class="option-card__inner"><span class="option-card__title">${label}</span><span class="option-card__desc">${desc}</span></span>
                </label>`).join('')}
              </div></div>
            </div>

            <div class="memory-context">
              ${icon(prefs ? 'memory' : 'info')}
              <p>${prefs ? `已读取你明确授权的阅读偏好：${esc(Memory.summarize().text)}。` : '未读取个人记忆。报告将使用中性默认设置；你可以在生成前手动选择风格与长度，或前往「个人记忆」授权偏好。'} ${!prefs ? `<a href="#/memory" data-nav="memory">去设置</a>` : ''}</p>
            </div>
            <div id="report-errors" class="form-errors"></div>
            <button class="btn btn--primary btn--block btn--lg" type="submit" ${!allReady ? 'disabled' : ''}>${icon('report')}${allReady ? '生成融合报告' : '需要三套素材'}</button>
            <div class="form-panel__foot" style="margin-top:12px">
              <button class="text-button text-button--muted" type="button" data-action="load-sample-sources">${icon('sparkle')}载入一套示例数据</button>
              <span class="tiny-caps">SIMULATED AI</span>
            </div>
            ${!allReady ? `<div class="form-note mt-16">${icon('info')}<span>融合报告需要八字、周易、塔罗三套结果。你也可以载入明确标注的示例数据，快速体验完整流程。</span></div>` : ''}
          </form>
        </section>

        <aside class="panel compose-panel">
          <div class="compose-panel__head"><div><span class="eyebrow">REPORT STRUCTURE</span><h3>三重镜像 · 编成</h3></div><span class="badge">25</span></div>
          <div class="compose-orbit">
            <span class="compose-orbit__ring"></span><span class="compose-orbit__ring"></span><span class="compose-orbit__ring"></span>
            <span class="compose-orbit__center">合</span>
            ${requiredStatus.map((s, i) => `<span class="compose-node compose-node--${i + 1} ${s.ready ? 'is-ready' : ''}">${icon(s.icon)}<span>${s.key === 'bazi' ? '八字' : s.key === 'yijing' ? '周易' : '塔罗'}</span></span>`).join('')}
          </div>
          <p class="compose-panel__caption">报告将包含：八字文化视角、周易文化视角、塔罗象征视角、三种体系的异同、综合反思与可执行建议。<strong style="color:var(--paper)">不是预测，而是并置阅读。</strong></p>
          <div class="compose-panel__engine">
            <span class="engine-note">${icon('shield')}${esc(AIReport.getEngineInfo().label)} · 本地规则</span>
            <span class="badge badge--muted">DEEPSEEK READY</span>
          </div>
        </aside>
      </div>
    </div>`;
  }

  function renderReportView(report) {
    const dt = formatDateTime(report.createdAt);
    return `<div class="view report-page">
      <div class="report-toolbar no-print">
        <div class="report-toolbar__left">
          <button class="btn btn--small btn--quiet" type="button" data-action="edit-report">${icon('edit')}编辑输入</button>
          <span class="badge ${report.isSample ? 'badge--warn' : 'badge--live'}">${report.isSample ? '含示例数据' : '本地模拟生成'}</span>
          ${state.reportSaved ? '<span class="badge badge--live">已保存</span>' : ''}
        </div>
        <div class="report-toolbar__right">
          <button class="btn btn--small" type="button" data-action="copy-report">${icon('copy')}复制文本</button>
          <button class="btn btn--small" type="button" data-action="print-report">${icon('print')}打印</button>
          <button class="btn btn--small btn--primary" type="button" data-action="save-report">${icon('save')}保存到历史</button>
        </div>
      </div>
      <div class="report-generated-note no-print" style="max-width:1080px;margin:0 auto 14px;color:var(--muted-2);font-size:9px;line-height:1.8">${icon('info')} 卷首日期 ${dt.full} · 引擎 ${esc(report.engineLabel || '本地模拟 AI')} · 此版本不连接外部服务</div>
      ${renderReportResultStage()}
      ${renderReportDocument(report)}
    </div>`;
  }

  function renderReportDocument(report) {
    const dt = formatDateTime(report.createdAt);
    const sourceCount = report.sources ? Object.values(report.sources).filter(Boolean).length : 0;
    return `<article class="report-sheet" id="report-sheet">
      <header class="report-cover">
        <div class="report-cover__top">
          <div class="report-cover__badges">
            <span class="badge ${report.isSample ? 'badge--warn' : 'badge--live'}">${report.mode === 'simulation' ? '本地模拟 AI' : '报告'}</span>
            <span class="badge">${esc(report.styleLabel || reportStyleLabel(report.style))}</span>
            <span class="badge">${esc(report.lengthLabel || reportLengthLabel(report.length))}</span>
            ${report.isSample ? '<span class="badge badge--warn">示例数据</span>' : ''}
          </div>
          <div class="report-issue">XUANJING 25 / REPORT<br>ISSUE ${String(report.id).slice(-4).toUpperCase()}<br>${dt.date}</div>
        </div>
        <h1>${esc(report.title)}</h1>
        <div class="report-question">${report.questionRedacted ? '原始提问未保存 · 此报告仅保留派生解读' : esc(report.question)}</div>
        <div class="report-cover__meta">
          <div class="report-meta-item"><span>GENERATED</span><strong>${dt.full}</strong></div>
          <div class="report-meta-item"><span>STYLE</span><strong>${esc(report.styleLabel || reportStyleLabel(report.style))} · ${esc(report.lengthLabel || reportLengthLabel(report.length))}</strong></div>
          <div class="report-meta-item"><span>SOURCES</span><strong>${sourceCount} 套文化体系</strong></div>
          <div class="report-meta-item"><span>ENGINE</span><strong>${esc(report.engineLabel || '本地模拟 AI')}</strong></div>
        </div>
        ${report.isSample ? `<div class="compare-extra" style="margin-top:16px">本报告包含一套明确标注的示例数据，仅用于展示完整流程。示例结果不代表任何真实个人的排盘、起卦或抽牌。</div>` : ''}
      </header>

      <section class="report-opening">
        <span class="eyebrow">${esc((report.opening && report.opening.eyebrow) || 'THREE MIRRORS')}</span>
        ${(report.opening && report.opening.paragraphs ? report.opening.paragraphs : []).map((p) => `<p>${esc(p)}</p>`).join('')}
        ${report.opening && report.opening.chips && report.opening.chips.length ? `<div class="chip-row">${chipHTML(report.opening.chips)}</div>` : ''}
      </section>

      ${(report.sections || []).map((section) => `<section class="report-section">
        <div class="report-section__marker">
          <span class="report-section__index">${esc(section.index || '')}</span>
          <h2>${esc(section.title)}</h2>
          <span class="eyebrow">${esc(section.eyebrow || '')}</span>
        </div>
        <div class="report-section__body">
          <div class="report-kicker">${esc(section.kicker || '')}</div>
          <div class="report-prose">${(section.paragraphs || []).map((p) => `<p>${esc(p)}</p>`).join('')}</div>
          ${section.chips && section.chips.length ? `<div class="report-chips">${chipHTML(section.chips)}</div>` : ''}
          ${section.note ? `<div class="report-note">${esc(section.note)}</div>` : ''}
          ${section.source ? `<span class="report-source">${esc(section.source)}</span>` : ''}
        </div>
      </section>`).join('')}

      ${renderReportCompare(report.compare)}

      <section class="report-reflection">
        <span class="eyebrow">REFLECTION / 留给你自己</span>
        <h2 style="font-family:var(--font-serif);font-size:28px;font-weight:400;margin-top:6px">综合反思</h2>
        <p class="report-reflection__intro">${esc(report.reflectionIntro || '把解释放下之后，留几个问题给你自己。')}</p>
        <div class="reflection-list">
          ${(report.reflection || []).map((q) => `<div class="reflection-item"><p>${esc(q)}</p></div>`).join('')}
        </div>
      </section>

      <section class="report-actions">
        <span class="eyebrow">NEXT STEPS / 可执行建议</span>
        <h2 style="font-family:var(--font-serif);font-size:28px;font-weight:400;margin-top:6px">把象征带回现实</h2>
        <div class="action-grid">
          ${(report.actions || []).map((a, i) => `<article class="action-card">
            <div class="action-card__top"><span class="action-card__num">0${i + 1}</span><span class="action-card__time">${esc(a.timeframe || '')}</span></div>
            <h4>${esc(a.title)}</h4><p>${esc(a.body)}</p><small>${esc(a.source || '综合反思')}</small>
          </article>`).join('')}
        </div>
      </section>

      <footer class="report-closing">
        <p>${esc(report.closing || '符号可以提供镜子，但走路的人仍然是你。')}</p>
        <span>END OF READING · XJ25</span>
      </footer>

      <div class="report-disclaimer">
        <p><strong>阅读边界：</strong>${esc(report.disclaimer)}</p>
        ${report.preferenceNote ? `<p style="margin-top:6px"><strong>记忆使用：</strong>${esc(report.preferenceNote)}</p>` : ''}
        <p style="margin-top:6px"><strong>隐私说明：</strong>${esc(report.privacyNote || '出生信息不会写入历史；原始问题仅在主动勾选后保存。')}</p>
      </div>
      <div class="report-end">玄境 · 二十五</div>
    </article>`;
  }

  function renderReportCompare(compare) {
    if (!compare) return '';
    return `<section class="report-compare">
      <div class="report-compare__head"><div><span class="eyebrow">DIALOGUE / 异同比较</span><h2>三种体系的异同</h2></div><span class="badge">NO SYNTHETIC SCORE</span></div>
      <p class="report-compare__intro">${esc(compare.intro || '')}</p>
      ${compare.sharedLabels && compare.sharedLabels.length ? `<div class="chip-row mt-16">${compare.sharedLabels.map((l) => `<span class="chip chip--gold">${esc(l)}</span>`).join('')}</div>` : ''}
      <div class="compare-cards">
        ${(compare.differences || []).map((d) => `<article class="compare-card"><h4>${esc(d.title)}</h4><p>${esc(d.text)}</p></article>`).join('')}
      </div>
      ${compare.axes && compare.axes.length ? `<table class="axis-table"><thead><tr><th>比较轴</th><th>八字</th><th>周易</th><th>塔罗</th></tr></thead><tbody>
        ${compare.axes.map((a) => `<tr><td>${esc(a.lens)}</td><td>${esc(a.bazi)}</td><td>${esc(a.yijing)}</td><td>${esc(a.tarot)}</td></tr>`).join('')}
      </tbody></table>` : ''}
      ${compare.extra ? `<div class="compare-extra">${esc(compare.extra)}</div>` : ''}
    </section>`;
  }

  function reportToText(report) {
    const lines = [];
    lines.push(report.title);
    lines.push('');
    lines.push(`问题：${report.questionRedacted ? '（原始提问未保存）' : report.question}`);
    lines.push(`模式：本地模拟 AI · ${report.styleLabel || ''} · ${report.lengthLabel || ''}`);
    lines.push('');
    (report.opening && report.opening.paragraphs || []).forEach((p) => { lines.push(p); lines.push(''); });
    (report.sections || []).forEach((section) => {
      lines.push(`【${section.title}】`);
      (section.paragraphs || []).forEach((p) => lines.push(p));
      lines.push('');
    });
    if (report.compare) {
      lines.push('【三种体系的异同】');
      lines.push(report.compare.intro || '');
      (report.compare.differences || []).forEach((d) => lines.push(`${d.title}：${d.text}`));
      lines.push('');
    }
    lines.push('【综合反思】');
    (report.reflection || []).forEach((q, i) => lines.push(`${i + 1}. ${q}`));
    lines.push('');
    lines.push('【可执行建议】');
    (report.actions || []).forEach((a, i) => lines.push(`${i + 1}. ${a.title}（${a.timeframe || ''}）：${a.body}`));
    lines.push('');
    lines.push(report.closing || '');
    lines.push('');
    lines.push(report.disclaimer || '');
    return lines.join('\n');
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) { /* fallback */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (err) {
      return false;
    }
  }

  function openSaveReportModal() {
    const report = state.report;
    if (!report) return;
    const content = `<form class="save-form" id="save-report-form">
      <div class="field">
        <label for="save-title">报告标题 <span>最多 80 字</span></label>
        <input id="save-title" name="title" type="text" maxlength="80" value="${esc(report.title)}" required>
      </div>
      <div class="field" style="margin-bottom:0">
        <span class="field__label">保存选项</span>
        <label class="toggle-row" style="border-top:0;padding-top:4px">
          <span class="toggle-copy"><strong>在历史中保留原始提问</strong><small>默认关闭。关闭后历史只保留报告内容与派生摘要，不保存你输入的原始问题。</small></span>
          <span class="switch"><input id="save-question" name="includeQuestion" type="checkbox" value="1"><span class="switch__track"></span></span>
        </label>
      </div>
      <div class="save-form__privacy">${icon('shield')}<p>出生日期、出生时间与原始八字输入从不会写入 LocalStorage。历史报告只保存四柱派生摘要、卦象、牌阵与本报告文本。</p></div>
    </form>`;
    openModal({
      title: '保存到历史',
      subtitle: '仅在你确认后写入本地浏览器',
      content,
      narrow: true,
      footer: `<button class="btn btn--small btn--quiet" type="button" data-modal-close>取消</button><button class="btn btn--small btn--primary" type="button" data-action="confirm-save-report">${icon('save')}确认保存</button>`
    });
  }

  function saveCurrentReport() {
    const report = state.report;
    if (!report) return;
    const titleInput = document.getElementById('save-title');
    const includeQuestion = document.getElementById('save-question');
    const title = titleInput ? titleInput.value.trim() : report.title;
    if (!title) { showToast('请为报告写一个标题。', 'error'); return; }
    let copy = JSON.parse(JSON.stringify(report));
    copy.title = title.slice(0, 80);
    copy.isSample = Boolean(report.isSample);
    if (includeQuestion && includeQuestion.checked) {
      copy.questionRedacted = false;
    } else {
      // 生成的卷首与部分文字会直接引用问题。默认脱敏时，必须同时清除
      // 报告正文中的原句，而不是只清空 question 字段。
      copy = AIReport.redactQuestion(copy);
    }
    const result = Storage.saveReport(copy);
    if (!result.ok) { showToast('保存失败，可能是浏览器存储空间不足。', 'error'); return; }
    state.reportSaved = true;
    closeModal(false);
    showToast('报告已保存到本地历史。');
    renderCurrent({ preserveScroll: true });
  }

  /* ---------------------------------------------------------------------
     Memory
     --------------------------------------------------------------------- */
  function ensureMemoryDraft() {
    if (state.memoryDraft) return;
    const m = Memory.getAll();
    state.memoryDraft = {
      style: m.style,
      length: m.length,
      topics: m.topics.slice(),
      note: m.note,
      consent: m.consent
    };
  }

  function renderMemory() {
    ensureMemoryDraft();
    const m = Memory.getAll();
    const draft = state.memoryDraft;
    const usage = Storage.getUsage();
    const entries = [];
    if (m.configured) {
      entries.push({ field: 'style', label: '解读风格', value: Memory.STYLE_LABELS[m.style] || m.style });
      entries.push({ field: 'length', label: '报告长度', value: Memory.LENGTH_LABELS[m.length] || m.length });
      if (m.topics.length) entries.push({ field: 'topics', label: '关注主题', value: m.topics.map((t) => Memory.TOPIC_LABELS[t] || t).join('、') });
      if (m.note) entries.push({ field: 'note', label: '阅读偏好', value: m.note });
    }
    return `<div class="view">
      ${pageHead({
        index: '06',
        eyebrow: 'LOCAL MEMORY / 个人记忆',
        title: '让下一次阅读，<em>更贴近你</em>',
        description: '这里保存的是你主动确认的阅读偏好，而不是出生信息或私人问题。记忆与历史报告分开管理，你可以逐项删除，也可以全部清空。',
        aside: 'OPT-IN ONLY<br>LOCALSTORAGE<br>EDITABLE'
      })}
      <div class="memory-layout">
        <section class="panel memory-panel">
          <div class="section-label"><span class="section-label__num">MEMORY / 已保存</span><span class="badge ${m.consent ? 'badge--live' : 'badge--muted'}">${m.consent ? '已授权报告读取' : '未授权报告读取'}</span></div>
          <div class="memory-summary">
            <div class="memory-summary__top">
              <div><h3>${m.configured ? '你的阅读镜像' : '尚未建立记忆'}</h3><p>${esc(Memory.summarize().text)}</p></div>
              <span class="memory-teaser__orb" style="width:44px;height:44px;margin:0">${icon('memory')}</span>
            </div>
            ${entries.length ? `<div class="memory-summary__list">${entries.map((e) => `<div class="memory-entry">
              <div class="memory-entry__main"><span>${esc(e.label)}</span><strong>${esc(e.value)}</strong></div>
              <button class="memory-entry__remove" type="button" data-action="remove-memory-field" data-field="${e.field}" aria-label="删除${esc(e.label)}记忆">${icon('close')}</button>
            </div>`).join('')}</div>` : `<div class="memory-empty">还没有保存任何偏好。填写右侧表单后，点击「保存阅读记忆」才会写入本地。</div>`}
            <div class="memory-consent"><span class="status-dot" style="background:${m.consent ? 'var(--jade)' : 'var(--muted-2)'};box-shadow:none"></span>${m.consent ? '报告生成时会读取上述偏好。' : '报告生成时不会读取这些偏好。'}</div>
          </div>
          <div class="flex-between">
            <span class="tiny-caps">STORAGE / ${usage.persistent ? 'LOCALSTORAGE' : 'MEMORY FALLBACK'}</span>
            <span class="tiny-caps">${usage.kb} KB</span>
          </div>
          <div class="storage-meter"><span class="storage-meter__bar"><span class="storage-meter__fill" style="--usage:${Math.min(100, Math.max(2, (usage.kb / 1024) * 100))}%"></span></span><span>${usage.historyCount} 份报告</span></div>
          <div class="data-boundary">
            <h4>${icon('shield')}数据边界</h4>
            <p>记忆与历史分开保存。清空记忆不会删除历史报告；清空历史也不会触碰阅读偏好。所有操作都可以撤销前先确认。</p>
            <div style="display:flex;gap:7px;flex-wrap:wrap">
              <button class="btn btn--small btn--danger" type="button" data-action="clear-memory">${icon('trash')}清空所有记忆</button>
              <button class="btn btn--small btn--danger" type="button" data-action="clear-all-data">${icon('trash')}清空所有本地数据</button>
            </div>
          </div>
        </section>

        <section class="panel memory-form">
          <span class="eyebrow">EDIT MEMORY / 编辑</span>
          <h2>你的阅读偏好</h2>
          <p class="muted-block">只有点击保存后才会写入。可以随时修改、逐项删除或全部清空。</p>
          <form id="memory-form">
            <div class="form-section">
              <h3>解读风格</h3>
              <div class="option-grid option-grid--3">
                ${[['rational', '理性分析', '结构 / 边界'], ['gentle', '温柔陪伴', '承接 / 感受'], ['direct', '直白行动', '重点 / 下一步']].map(([key, label, desc]) => `<label class="option-card">
                  <input type="radio" name="style" value="${key}" ${draft.style === key ? 'checked' : ''}>
                  <span class="option-card__inner"><span class="option-card__title">${label}</span><span class="option-card__desc">${desc}</span></span>
                </label>`).join('')}
              </div>
            </div>
            <div class="form-section">
              <h3>报告长度</h3>
              <div class="option-grid option-grid--3">
                ${[['brief', '精简', '约 3 分钟'], ['standard', '标准', '约 6 分钟'], ['deep', '深度', '约 10 分钟']].map(([key, label, desc]) => `<label class="option-card">
                  <input type="radio" name="length" value="${key}" ${draft.length === key ? 'checked' : ''}>
                  <span class="option-card__inner"><span class="option-card__title">${label}</span><span class="option-card__desc">${desc}</span></span>
                </label>`).join('')}
              </div>
            </div>
            <div class="form-section">
              <h3>关注主题 <span class="tiny-caps">可多选</span></h3>
              <div class="topic-grid">
                ${TOPIC_OPTIONS.map((topic) => `<label class="topic-option"><input type="checkbox" name="topics" value="${topic.key}" ${draft.topics.includes(topic.key) ? 'checked' : ''}><span>${topic.label}</span></label>`).join('')}
              </div>
            </div>
            <div class="form-section">
              <h3>阅读偏好 / 一段话</h3>
              <div class="field" style="margin-bottom:0">
                <textarea name="note" maxlength="500" aria-label="阅读偏好" placeholder="例如：希望报告更直接，少一点安慰；请把行动建议写得具体。">${esc(draft.note)}</textarea>
              </div>
            </div>
            <div class="form-section">
              <div class="toggle-row" style="border-top:0;padding-top:0">
                <span class="toggle-copy"><strong>允许生成报告时读取这些偏好</strong><small>关闭后，偏好仍会保存，但报告生成器不会读取。你可以随时改变。</small></span>
                <span class="switch"><input type="checkbox" name="consent" ${draft.consent ? 'checked' : ''}><span class="switch__track"></span></span>
              </div>
            </div>
            <div class="memory-form__actions">
              <button class="btn btn--primary" type="submit">${icon('save')}保存阅读记忆</button>
              <button class="btn btn--quiet" type="button" data-action="reset-memory-form">${icon('refresh')}重置表单</button>
            </div>
          </form>
        </section>
      </div>
    </div>`;
  }

  function refreshMemoryAfterChange(message) {
    state.memoryDraft = null;
    showToast(message);
    renderCurrent({ preserveScroll: true });
  }

  /* ---------------------------------------------------------------------
     History
     --------------------------------------------------------------------- */
  function renderHistory() {
    const history = Storage.getHistory();
    const usage = Storage.getUsage();
    return `<div class="view">
      ${pageHead({
        index: '07',
        eyebrow: 'LOCAL ARCHIVE / 历史报告',
        title: '把走过的<em>分岔路</em>留在这里',
        description: '只有你确认保存的报告才会进入历史。报告按时间倒序排列，可独立查看、删除或清空；历史与个人记忆完全分开。',
        aside: `${history.length} REPORTS<br>${usage.kb} KB LOCAL<br>DELETABLE`
      })}
      ${history.length ? `<div class="history-summary">
        <div class="history-summary__item"><strong>${history.length}</strong><span>REPORTS</span></div>
        <div class="history-summary__item"><strong>${history.filter((h) => h.questionRedacted).length}</strong><span>已隐藏提问</span></div>
        <div class="history-summary__item"><strong>${usage.kb}</strong><span>KB USED</span></div>
        <div style="margin-left:auto;display:flex;align-items:center"><button class="btn btn--small btn--danger" type="button" data-action="clear-history">${icon('trash')}清空全部历史</button></div>
      </div>
      <div class="history-list">
        ${history.map((item) => {
          const dt = formatDateTime(item.createdAt);
          const sourceKeys = item.sources ? Object.keys(item.sources).filter((k) => item.sources[k]) : [];
          const sourceNames = { bazi: '八字', yijing: '周易', tarot: '塔罗' };
          return `<div class="history-item" role="button" tabindex="0" data-history-id="${esc(item.id)}" aria-label="查看报告 ${esc(item.title)}">
            <div class="history-item__date"><strong>${dt.date}</strong>${dt.time}<br>${relativeTime(item.createdAt)}</div>
            <div class="history-item__main">
              <h3>${esc(item.title)}</h3>
              <p>${item.questionRedacted ? '原始提问未保存 · 仅保留报告内容' : '已保存原始提问'}</p>
              <div class="history-item__meta">
                <span class="chip">${esc(reportStyleLabel(item.style))}</span>
                <span class="chip">${esc(reportLengthLabel(item.length))}</span>
                ${sourceKeys.map((k) => `<span class="chip chip--gold">${esc(sourceNames[k] || k)}</span>`).join('')}
                ${item.isSample ? '<span class="chip chip--cinnabar">含示例</span>' : ''}
              </div>
            </div>
            <div class="history-item__actions">
              <button class="icon-button" type="button" data-action="delete-history" data-id="${esc(item.id)}" aria-label="删除这份报告">${icon('trash')}</button>
              <span class="icon-button" aria-hidden="true">${icon('chevron')}</span>
            </div>
          </div>`;
        }).join('')}
      </div>` : `<div class="panel history-empty">
        <div class="history-empty__sigil">${icon('history')}</div>
        <span class="eyebrow">NO SAVED REPORTS</span>
        <h2>档案还是空的</h2>
        <p>完成一次八字、周易与塔罗的探索，生成融合报告并确认保存后，它会出现在这里。</p>
        <button class="btn btn--primary" type="button" data-nav="report">${icon('report')}去生成融合报告</button>
      </div>`}
    </div>`;
  }

  function openHistoryModal(id) {
    const item = Storage.getReport(id);
    if (!item) { showToast('这份历史报告不存在或已被删除。', 'error'); return; }
    openModal({
      title: item.title,
      subtitle: `${formatDateTime(item.createdAt).full} · ${item.questionRedacted ? '原始提问未保存' : '包含原始提问'}`,
      content: renderReportDocument(item),
      wide: true,
      flush: false,
      footer: `<button class="btn btn--small btn--danger" type="button" data-action="delete-history-modal" data-id="${esc(item.id)}">${icon('trash')}删除</button>
        <button class="btn btn--small btn--quiet" type="button" data-action="print-report">${icon('print')}打印</button>
        <button class="btn btn--small btn--primary" type="button" data-modal-close>关闭</button>`
    });
  }

  async function deleteHistoryItem(id, fromModal = false) {
    const ok = await confirmAction({
      title: '删除这份历史报告？',
      message: '删除后无法恢复。个人记忆不会被影响。',
      confirmLabel: '删除报告'
    });
    if (!ok) return;
    Storage.deleteReport(id);
    if (fromModal) closeModal(false);
    showToast('历史报告已删除。');
    renderCurrent({ preserveScroll: true });
  }

  /* ---------------------------------------------------------------------
     Static information modals
     --------------------------------------------------------------------- */
  function openSourcesModal() {
    openModal({
      title: '数据与方法来源',
      subtitle: '透明说明每个体系能说什么、不能说什么',
      content: `<div class="about-copy">
        <p>玄境 25 是一个本地文化探索原型。它把三种来自不同传统的象征体系并置，用于文化展示与自我反思，不声称它们经过科学验证，也不提供确定性预测。</p>
        <div class="sources-list">
          <div class="source-item"><span class="source-item__num">壹</span><div><h4>八字 · 本地计算模块</h4><p>公历输入、固定时区偏移；年柱以立春为界，月柱以太阳黄经每 15° 的节为界，日柱按儒略日推算，时柱按五鼠遁。出生时间可选：未提供时只计算年/月/日三柱，时柱显示“未提供”且不参与统计；明确禁止默认使用 00:00 或 12:00。太阳黄经采用 Meeus 低精度公式，并非专业天文历书；节气边界可能有时刻误差。五行统计不含藏干加权。</p></div></div>
          <div class="source-item"><span class="source-item__num">贰</span><div><h4>周易 · 经典文本参考本</h4><p>六十四卦的卦辞、爻辞与《象》文据公开电子整理本辑录，未进行逐字校勘；异体字、句读与个别字句可能与其他版本不同。现代文化解读、提示与主题标签由本项目编辑，不等同于传统注疏定本。起卦采用三枚铜钱六爻法，6 为老阴、7 为少阳、8 为少阴、9 为老阳，老阴老阳为动爻。</p></div></div>
          <div class="source-item"><span class="source-item__num">叁</span><div><h4>塔罗 · 78 牌象征传统</h4><p>牌名、牌组结构与基础牌义参考 Tarotoo Tarot Card Meanings 开放数据集（MIT License）；中文牌义、象征描述、主题标签与全部卡面视觉为玄境 25 原创或改编。本项目不附带第三方牌面扫描图。</p></div></div>
          <div class="source-item"><span class="source-item__num">肆</span><div><h4>AI 报告 · 本地模拟</h4><p>当前版本由本地规则、模板与主题匹配生成，不调用任何外部大模型。DeepSeek 接口以安全代理方式预留，前端不保存 API Key。每份报告都会标注「本地模拟 AI」。</p></div></div>
        </div>
        <h3>三方边界</h3>
        <ul>
          <li>八字是节律与结构模型，不是人格定论。</li>
          <li>周易是变化与行动模型，不是结果保证；经典文本标注为未经逐字校勘的参考本。</li>
          <li>塔罗是图像与投射模型，不是事实核查。</li>
          <li>三种体系不能被合成一个「科学预测分数」。</li>
        </ul>
      </div>`,
      footer: `<button class="btn btn--small btn--primary" type="button" data-modal-close>知道了</button>`
    });
  }

  function openAboutModal() {
    openModal({
      title: '关于玄境 25',
      subtitle: '东方智慧 · 周易哲学 · 西方塔罗',
      content: `<div class="about-copy">
        <p>玄境 25 是一次关于「如何在数字产品中并置东方与西方象征传统」的设计实验。它把八字、周易与塔罗作为三种独立的文化语言，而不是一套混合的算命公式。</p>
        <h3>产品原则</h3>
        <ul>
          <li>计算与解释分离：八字由本地独立模块计算，AI 不编造排盘结果。</li>
          <li>经典与阐释分离：卦爻辞标明参考本性质，现代解读明确标注。</li>
          <li>模拟与真实分离：当前报告明确标注为本地模拟，不冒充大模型。</li>
          <li>隐私默认最小化：出生信息不持久化，原始问题默认不进入历史。</li>
          <li>数据可删除：记忆与历史分开管理，支持逐项删除与整体清空。</li>
        </ul>
        <h3>技术形态</h3>
        <p>HTML5 + CSS3 + 原生 JavaScript，无框架、无后端、无外部字体依赖。数据以 JSON 为源，打包为离线 JS 以支持直接双击 <code>index.html</code> 运行。存储通过统一适配层访问 LocalStorage，方便迁移到微信小程序。</p>
        <h3>版本</h3>
        <p>${esc(CONFIG.appName)} v${esc(CONFIG.version)} · ${esc(CONFIG.build)} · 本地演示版。DeepSeek 接口预留，但默认关闭。</p>
      </div>`,
      footer: `<button class="btn btn--small btn--primary" type="button" data-modal-close>关闭</button>`
    });
  }

  /* ---------------------------------------------------------------------
     Actions
     --------------------------------------------------------------------- */
  function invalidateReportForNewSources() {
    // 素材更新后，当前页面不再展示旧报告，避免用户误以为新素材已经被用于旧报告。
    // 已保存的历史报告不受影响。
    if (state.report) {
      state.report = null;
      state.reportSaved = false;
    }
  }

  function useSampleBazi() {
    state.baziForm = { date: '1996-08-18', hour: '09', minute: '30', timezone: '8', rule: 'zi00' };
    state.baziErrors = [];
    const result = Bazi.calculate({ date: '1996-08-18', time: '09:30', timezone: 8, rule: 'zi00' });
    if (result.ok) {
      invalidateReportForNewSources();
      state.bazi = result;
      state.baziSample = true;
      showToast('已载入示例出生数据，并完成本地排盘。', 'info');
      renderCurrent({ preserveScroll: true });
    } else {
      showToast('示例数据计算失败，请检查引擎。', 'error');
    }
  }

  function handleBaziSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    const date = String(data.get('date') || '').trim();
    const hour = String(data.get('hour') || '').trim();
    const minute = String(data.get('minute') || '').trim();
    const hasHour = hour !== '';
    const hasMinute = minute !== '';
    const timezone = Number(data.get('timezone'));
    const rule = String(data.get('rule') || 'zi00');

    state.baziForm = {
      date,
      hour,
      minute,
      timezone: String(timezone),
      rule
    };

    const input = {
      date,
      time: hasHour && hasMinute ? `${hour}:${minute}` : '',
      timezone,
      rule
    };
    const errors = [];
    if (!date) errors.push('请选择有效的公历出生日期。');
    if (hasHour && !hasMinute) {
      errors.push('已填写出生小时，请补全出生分钟；如果不知道具体时间，请把小时和分钟都留空。');
    } else if (!hasHour && hasMinute) {
      errors.push('已填写出生分钟，请补全出生小时；如果不知道具体时间，请把小时和分钟都留空。');
    }
    let result = null;
    if (!errors.length) {
      result = Bazi.calculate(input);
      if (!result.ok) errors.push(...result.errors);
    }
    if (errors.length) {
      state.baziErrors = errors;
      state.bazi = null;
      renderCurrent({ preserveScroll: true });
      showToast(errors[0], 'error');
      return;
    }
    state.baziErrors = [];
    invalidateReportForNewSources();
    state.bazi = result;
    state.baziSample = false;
    showToast(result.timeKnown ? '四柱已在本地完成计算。' : '已按出生日期生成基础排盘；时柱未提供。');
    renderCurrent({ preserveScroll: true });
  }

  function handleCastYijing() {
    if (state.yijingDrawing) return;
    const input = document.getElementById('cast-question-input');
    if (input) state.yijingQuestion = input.value.trim();
    state.yijingDrawing = true;
    renderCurrent({ preserveScroll: true });
    if (state.yijingTimer) clearTimeout(state.yijingTimer);
    state.yijingTimer = setTimeout(() => {
      invalidateReportForNewSources();
      state.yijing = Yijing.cast(Math.random);
      state.yijingSample = false;
      state.yijingDrawing = false;
      renderCurrent({ preserveScroll: true });
      showToast('六爻已落定：本卦、动爻与变卦已生成。');
    }, 1350);
  }

  function revealDrawnCards() {
    const cards = $$('.draw-card');
    cards.forEach((card, index) => {
      setTimeout(() => card.classList.add('is-revealed'), 120 + index * 160);
    });
    setTimeout(() => { state.tarotRevealing = false; }, 500 + cards.length * 160);
  }

  function handleDrawTarot() {
    if (state.tarotDrawing) return;
    state.tarotDrawing = true;
    renderCurrent({ preserveScroll: true });
    if (state.tarotTimer) clearTimeout(state.tarotTimer);
    state.tarotTimer = setTimeout(() => {
      invalidateReportForNewSources();
      state.tarot = Tarot.drawSpread(state.tarotSpread, Math.random);
      state.tarotSample = false;
      state.tarotDrawing = false;
      state.tarotRevealing = true;
      renderCurrent({ preserveScroll: true });
      revealDrawnCards();
      showToast('牌阵已落定。点击任意牌面查看完整牌义。');
    }, 1200);
  }

  function loadSampleSources() {
    const bazi = Bazi.calculate({ date: '1996-08-18', time: '09:30', timezone: 8, rule: 'zi00' });
    const yijing = Yijing.fromLineValues([7, 8, 9, 7, 8, 6]);
    let seed = 20261103;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const tarot = Tarot.drawSpread('three', rng);
    if (!bazi.ok || !yijing.ok || !tarot.ok) { showToast('示例数据生成失败。', 'error'); return; }
    invalidateReportForNewSources();
    state.bazi = bazi;
    state.yijing = yijing;
    state.tarot = tarot;
    if (!state.mbti && MBTI) {
      state.mbti = MBTI.getByCode('INFJ');
      state.mbtiSample = true;
    }
    state.baziSample = true;
    state.yijingSample = true;
    state.tarotSample = true;
    if (!state.reportDraft.question.trim()) {
      state.reportDraft.question = '我是否应该离开熟悉的环境，去尝试一个更想做的方向？';
    }
    showToast('已载入一套明确标注的示例数据，可生成完整报告。', 'info');
    renderCurrent({ preserveScroll: false });
  }

  async function handleReportSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    const question = String(data.get('question') || '').trim();
    const style = String(data.get('style') || 'rational');
    const length = String(data.get('length') || 'standard');
    state.reportDraft = { question, style, length };
    const errors = document.getElementById('report-errors');
    const status = sourceStatus().filter((s) => !s.optional);
    if (question.length < 4) {
      if (errors) { errors.textContent = '请先写下至少 4 个字的问题，让三种视角有可回应的入口。'; errors.classList.add('is-visible'); }
      showToast('问题太短了，再写下一点。', 'error');
      return;
    }
    if (!status.every((s) => s.ready)) {
      if (errors) { errors.textContent = '融合报告需要八字、周易、塔罗三套结果。请补齐缺失素材，或载入示例数据。'; errors.classList.add('is-visible'); }
      showToast('还缺少一套素材，暂不能生成融合报告。', 'error');
      return;
    }
    if (errors) errors.classList.remove('is-visible');

    document.body.insertAdjacentHTML('beforeend', `<div class="generating-overlay" id="generating-overlay">
      <div class="generating-card">
        <div class="generating-sigil">合</div>
        <h3>正在并置三种语言</h3>
        <p>读取已计算的八字结构、卦象与牌阵，寻找交集，也保留差异。此过程完全在本地完成。</p>
        <div class="generating-steps"><span></span><span></span><span></span></div>
        <p style="margin-top:16px;font-family:var(--font-mono);font-size:8px;letter-spacing:.12em;color:var(--muted-2)">LOCAL SIMULATION · NO EXTERNAL API</p>
      </div>
    </div>`);
    document.body.classList.add('is-locked');
    let report = null;
    let generationError = null;
    try {
      await delay(900);
      const preferences = Memory.getAuthorized();
      if (preferences) preferences.authorized = true;
      report = await AIReport.generate({
        question,
        bazi: state.bazi,
        yijing: state.yijing,
        tarot: state.tarot,
        preferences,
        options: { style, length }
      });
      await delay(360);
    } catch (err) {
      generationError = err;
      console.error(err);
    } finally {
      const overlay = document.getElementById('generating-overlay');
      if (overlay) overlay.remove();
      document.body.classList.remove('is-locked');
    }
    if (generationError || !report) {
      showToast('报告生成过程中出现异常，请重试。', 'error');
      return;
    }
    if (!report.ok) {
      showToast(report.errors ? report.errors[0] : '报告生成失败。', 'error');
      return;
    }
    report.isSample = state.baziSample || state.yijingSample || state.tarotSample;
    state.report = report;
    state.reportSaved = false;
    renderRoute({ preserveScroll: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('融合报告已生成。请阅读边界说明后再保存。');
  }

  function handleMemorySubmit(event) {
    event.preventDefault();
    const form = event.target;
    const data = new FormData(form);
    const toggles = form.querySelectorAll('input[name="topics"]:checked');
    const topics = Array.from(toggles).map((el) => el.value);
    const result = Memory.save({
      style: String(data.get('style') || 'rational'),
      length: String(data.get('length') || 'standard'),
      topics,
      note: String(data.get('note') || ''),
      consent: Boolean(form.querySelector('input[name="consent"]') && form.querySelector('input[name="consent"]').checked)
    });
    if (!result.ok) { showToast('保存失败，浏览器存储可能不可用。', 'error'); return; }
    state.memoryDraft = null;
    showToast('阅读记忆已保存到本地。');
    renderCurrent({ preserveScroll: true });
  }

  async function clearMemory() {
    const ok = await confirmAction({
      title: '清空所有个人记忆？',
      message: '解读风格、报告长度、主题与阅读偏好都会被删除。历史报告不会受影响。',
      confirmLabel: '清空记忆'
    });
    if (!ok) return;
    Memory.clear();
    state.memoryDraft = null;
    showToast('个人记忆已清空。');
    renderCurrent({ preserveScroll: true });
  }

  async function clearAllLocalData() {
    const ok = await confirmAction({
      title: '清空所有本地数据？',
      message: '个人记忆与全部历史报告都会被永久删除。此操作无法撤销，但不会影响当前会话中尚未保存的内容。',
      confirmLabel: '全部清空'
    });
    if (!ok) return;
    Storage.clearAll();
    state.memoryDraft = null;
    state.reportSaved = false;
    state.report = null;
    showToast('所有本地数据已清空。');
    renderCurrent({ preserveScroll: false });
  }

  async function clearHistory() {
    const ok = await confirmAction({
      title: '清空全部历史报告？',
      message: '所有已保存报告会永久删除，个人记忆不受影响。',
      confirmLabel: '清空历史'
    });
    if (!ok) return;
    Storage.clearHistory();
    showToast('历史报告已清空。');
    renderCurrent({ preserveScroll: true });
  }

  /* ---------------------------------------------------------------------
     Routing + rendering
     --------------------------------------------------------------------- */
  function parseRoute() {
    const raw = (location.hash || '').replace(/^#\/?/, '').split(/[/?]/)[0];
    return Object.prototype.hasOwnProperty.call(ROUTES, raw) ? raw : 'home';
  }

  function renderCurrent(opts = {}) {
    const y = window.scrollY;
    renderRoute({ preserveScroll: true });
    if (!opts.preserveScroll) window.scrollTo({ top: 0, behavior: 'auto' });
    else window.scrollTo({ top: y, behavior: 'auto' });
  }

  function renderRoute(opts = {}) {
    const route = state.route;
    const meta = ROUTES[route];
    try {
      if (route === 'home') app.innerHTML = renderHome();
      else if (route === 'bazi') app.innerHTML = renderBazi();
      else if (route === 'yijing') app.innerHTML = renderYijing();
      else if (route === 'tarot') app.innerHTML = renderTarot();
      else if (route === 'mbti') app.innerHTML = renderMbti();
      else if (route === 'report') app.innerHTML = renderReportPage();
      else if (route === 'memory') app.innerHTML = renderMemory();
      else if (route === 'history') app.innerHTML = renderHistory();
      else if (route === 'share') app.innerHTML = renderSharePage();
    } catch (err) {
      console.error(err);
      app.innerHTML = `<div class="panel panel--pad"><h1>页面渲染遇到问题</h1><p>请查看浏览器控制台，或返回首页重试。</p><button class="btn btn--primary mt-16" type="button" data-nav="home">返回首页</button></div>`;
    }
    const topEyebrow = document.getElementById('top-eyebrow');
    const topTitle = document.getElementById('top-title');
    if (topEyebrow) topEyebrow.textContent = meta.eyebrow;
    if (topTitle) topTitle.textContent = meta.title;
    $$('.nav__item').forEach((link) => link.classList.toggle('is-active', link.dataset.nav === route));
    document.title = `${meta.label} · 玄境 25`;
    updateTopDate();
    if (!opts.preserveScroll) window.scrollTo({ top: 0, behavior: 'auto' });
    bindRouteEvents();
  }

  function navigate(route) {
    if (!ROUTES[route]) route = 'home';
    if (parseRoute() === route && location.hash) {
      state.route = route;
      renderRoute({ preserveScroll: true });
      return;
    }
    location.hash = `#/${route}`;
  }

  function updateTopDate() {
    const el = document.getElementById('top-date');
    if (el) el.textContent = formatDateLong(new Date());
  }

  function bindRouteEvents() {
    const tarotSearch = document.getElementById('tarot-search');
    if (tarotSearch && state.tarotQuery) tarotSearch.value = state.tarotQuery;
    const reportQuestion = document.getElementById('report-question');
    if (reportQuestion) {
      const count = document.getElementById('question-count');
      const update = () => {
        if (count) count.textContent = `${reportQuestion.value.length} / 1000`;
      };
      update();
    }
  }

  /* ---------------------------------------------------------------------
     Global events
     --------------------------------------------------------------------- */
  document.addEventListener('click', async (event) => {
    const nav = event.target.closest('[data-nav]');
    if (nav) {
      event.preventDefault();
      closeModal(false);
      closeDrawer();
      navigate(nav.dataset.nav);
      return;
    }

    const spread = event.target.closest('[data-spread]');
    if (spread) {
      state.tarotSpread = spread.dataset.spread;
      renderCurrent({ preserveScroll: true });
      return;
    }

    const filter = event.target.closest('[data-tarot-filter]');
    if (filter) {
      state.tarotFilter = filter.dataset.tarotFilter;
      $$('.filter-pill').forEach((el) => el.classList.toggle('is-active', el.dataset.tarotFilter === state.tarotFilter));
      updateTarotGallery();
      return;
    }

    const sampleQuestion = event.target.closest('[data-sample-question]');
    if (sampleQuestion) {
      const textarea = document.getElementById('report-question');
      if (textarea) {
        textarea.value = sampleQuestion.dataset.sampleQuestion;
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.focus();
      }
      return;
    }

    const confirmChoice = event.target.closest('[data-confirm-choice]');
    if (confirmChoice) {
      resolveConfirm(confirmChoice.dataset.confirmChoice);
      return;
    }

    if (event.target.closest('[data-modal-close]')) {
      closeModal();
      return;
    }

    const mbtiTarget = event.target.closest('[data-mbti-code]');
    if (mbtiTarget && MBTI) {
      state.mbti = MBTI.getByCode(mbtiTarget.dataset.mbtiCode);
      state.mbtiSample = false;
      renderCurrent({ preserveScroll: true });
      showToast(`已选定人格镜像：${state.mbti.code} · ${state.mbti.name}`);
      return;
    }

    const quizTarget = event.target.closest('[data-quiz-dim]');
    if (quizTarget && MBTI) {
      state.mbtiQuiz[quizTarget.dataset.quizDim] = quizTarget.dataset.quizVal;
      const derived = MBTI.fromQuiz(state.mbtiQuiz);
      if (derived) {
        state.mbti = derived;
        state.mbtiSample = false;
        showToast(`直觉快测完成：你的倾向更接近 ${derived.code} · ${derived.name}`);
      }
      renderCurrent({ preserveScroll: true });
      return;
    }

    const cardTarget = event.target.closest('[data-card-id]');
    if (cardTarget) {
      openTarotModal(cardTarget.dataset.cardId, cardTarget.dataset.orientation || 'upright');
      return;
    }

    const hexTarget = event.target.closest('[data-hex-id]');
    if (hexTarget) {
      openHexModal(hexTarget.dataset.hexId);
      return;
    }

    const historyTarget = event.target.closest('[data-history-id]');
    if (historyTarget && !event.target.closest('[data-action]')) {
      openHistoryModal(historyTarget.dataset.historyId);
      return;
    }

    const actionEl = event.target.closest('[data-action]');
    if (!actionEl) return;
    const action = actionEl.dataset.action;
    switch (action) {
      case 'toggle-drawer': setDrawer(!sidebar.classList.contains('is-open')); break;
      case 'close-drawer': closeDrawer(); break;
      case 'open-sources': openSourcesModal(); break;
      case 'open-about': openAboutModal(); break;
      case 'bazi-sample': useSampleBazi(); break;
      case 'import-bazi-report':
        if (!state.bazi) {
          showToast('请先生成生辰八字排盘。', 'error');
        } else {
          navigate('report');
          showToast(`已将「${state.bazi.dayMaster.stem}${state.bazi.dayMaster.element}日主」导入融合报告工作台。`);
        }
        break;
      case 'cast-yijing': handleCastYijing(); break;
      case 'draw-tarot': handleDrawTarot(); break;
      case 'clear-mbti':
        state.mbti = null;
        state.mbtiSample = false;
        state.mbtiQuiz = { EI: '', SN: '', TF: '', JP: '' };
        renderCurrent({ preserveScroll: true });
        showToast('已清除 MBTI 选择。', 'info');
        break;
      case 'open-result-card': openResultCardModal(actionEl.dataset.scope || 'all'); break;
      case 'unseal-result-card': {
        state.shareRevealed = true;
        const shell = actionEl.closest('[data-gacha-shell]');
        if (shell) {
          shell.classList.remove('is-sealed');
          shell.classList.add('is-opened');
          actionEl.remove();
        }
        break;
      }
      case 'share-card-direct': shareCardDirect(); break;
      case 'replay-fly-in': {
        const card = document.getElementById('gacha-card');
        if (card) {
          card.classList.remove('is-fly-in');
          void card.offsetWidth;
          card.classList.add('is-fly-in');
        }
        break;
      }
      case 'share-result': shareResultLink(); break;
      case 'copy-result-link': copyResultLink(); break;
      case 'save-result-image': saveResultImage(); break;
      case 'load-sample-sources': loadSampleSources(); break;
      case 'save-report': openSaveReportModal(); break;
      case 'confirm-save-report': saveCurrentReport(); break;
      case 'copy-report':
        if (state.report) {
          const ok = await copyText(reportToText(state.report));
          showToast(ok ? '报告文本已复制到剪贴板。' : '复制失败，请手动选择文本。', ok ? 'success' : 'error');
        }
        break;
      case 'print-report': window.print(); break;
      case 'edit-report':
        if (state.report) {
          state.reportDraft.question = state.report.question || '';
          state.reportDraft.style = state.report.style || 'rational';
          state.reportDraft.length = state.report.length || 'standard';
          state.report = null;
          state.reportSaved = false;
          renderCurrent({ preserveScroll: false });
        }
        break;
      case 'remove-memory-field':
        if (actionEl.dataset.field) {
          Memory.removeField(actionEl.dataset.field);
          refreshMemoryAfterChange('这一项记忆已删除。');
        }
        break;
      case 'clear-memory': clearMemory(); break;
      case 'clear-all-data': clearAllLocalData(); break;
      case 'clear-history': clearHistory(); break;
      case 'delete-history': deleteHistoryItem(actionEl.dataset.id, false); break;
      case 'delete-history-modal': deleteHistoryItem(actionEl.dataset.id, true); break;
      case 'reset-memory-form':
        state.memoryDraft = null;
        renderCurrent({ preserveScroll: true });
        showToast('表单已重置为当前保存的记忆。', 'info');
        break;
      default: break;
    }
  });

  document.addEventListener('input', (event) => {
    if (event.target.id === 'tarot-search') {
      state.tarotQuery = event.target.value;
      updateTarotGallery();
    } else if (event.target.id === 'hex-search') {
      state.hexQuery = event.target.value;
      updateHexGallery();
    } else if (event.target.id === 'report-question') {
      state.reportDraft.question = event.target.value;
      const count = document.getElementById('question-count');
      if (count) count.textContent = `${event.target.value.length} / 1000`;
    } else if (event.target.id === 'cast-question-input') {
      state.yijingQuestion = event.target.value;
    }
  });

  document.addEventListener('change', (event) => {
    if (event.target.matches('[data-action="toggle-share-question"]')) {
      state.shareIncludeQuestion = Boolean(event.target.checked);
      const modalOpen = !modalRoot.hidden && document.getElementById('gacha-card-modal');
      if (modalOpen && state.shareModel) {
        const box = modalRoot.querySelector('.gacha-modal');
        if (box) {
          box.innerHTML = `${renderResultCard(state.shareModel, { animate: false, id: 'gacha-card-modal', showQuestion: state.shareIncludeQuestion })}${renderSharePrivacyControl(state.shareModel)}`;
        }
      } else {
        renderCurrent({ preserveScroll: true });
      }
    }
  });

  document.addEventListener('submit', (event) => {
    if (event.target.id === 'bazi-form') { handleBaziSubmit(event); return; }
    if (event.target.id === 'report-form') { handleReportSubmit(event); return; }
    if (event.target.id === 'memory-form') { handleMemorySubmit(event); return; }
    if (event.target.id === 'save-report-form') { event.preventDefault(); saveCurrentReport(); }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (!modalRoot.hidden) {
        const hadConfirm = Boolean(state.pendingConfirm);
        closeModal();
        if (hadConfirm) resolveConfirm('no');
      } else {
        closeDrawer();
      }
    }
    if (event.key === 'Tab' && !modalRoot.hidden) {
      const focusables = $$('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])', modalRoot)
        .filter((el) => !el.disabled && el.offsetParent !== null);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    if (event.key === 'Enter' || event.key === ' ') {
      const drawCard = event.target.closest && event.target.closest('.draw-card[data-card-id]');
      if (drawCard) {
        event.preventDefault();
        openTarotModal(drawCard.dataset.cardId, drawCard.dataset.orientation || 'upright');
      }
    }
    if (event.key === 'Enter') {
      const historyItem = event.target.closest && event.target.closest('.history-item[data-history-id]');
      if (historyItem && !event.target.closest('[data-action]')) {
        event.preventDefault();
        openHistoryModal(historyItem.dataset.historyId);
      }
    }
  });

  drawerBackdrop.addEventListener('click', () => closeDrawer());
  modalRoot.addEventListener('click', (event) => {
    if (event.target === modalRoot) {
      if (state.pendingConfirm) resolveConfirm('no');
      else closeModal();
    }
  });
  window.addEventListener('hashchange', () => {
    state.route = parseRoute();
    if (state.route === 'share') state.shareRevealed = false;
    closeDrawer();
    closeModal(false);
    renderRoute({ preserveScroll: false });
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1100) closeDrawer();
  });

  /* ---------------------------------------------------------------------
     Boot
     --------------------------------------------------------------------- */
  function boot() {
    updateTopDate();
    Storage.markVisit();
    state.route = parseRoute();
    if (!location.hash) {
      try { history.replaceState(null, '', '#/home'); } catch (err) { /* file: URLs may restrict */ }
    }
    renderRoute({ preserveScroll: false });
    if (!safeStorage()) {
      const status = document.querySelector('.local-status small');
      if (status) status.textContent = '内存回退 · 刷新后丢失';
      showToast('浏览器本地存储不可用，当前数据只保留在本次页面。', 'info');
    }
  }

  boot();
})();
