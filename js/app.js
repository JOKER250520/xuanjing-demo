/* ==========================================================================
   玄境 25 · Application controller
   Hash-routed SPA. All computation and persistence happen locally.
   ========================================================================== */
(function () {
  'use strict';

  const { Storage, Bazi, Yijing, Tarot, TarotArt, MBTI, AstroDice, Share, Memory, AIReport } = window.Xuanjing;
  const DATA = window.XUANJING_DATA;
  const CONFIG = window.XUANJING_CONFIG;
  const app = document.getElementById('app-main');
  const modalRoot = document.getElementById('modal-root');
  const toastRoot = document.getElementById('toast-root');
  const sidebar = document.getElementById('sidebar');
  const drawerBackdrop = document.getElementById('drawer-backdrop');
  const menuButton = document.querySelector('.menu-toggle');

  const ROUTES = {
    home: { label: '玄境总览', eyebrow: '01 / OVERVIEW', title: '玄境总览' },
    bazi: { label: '生辰八字', eyebrow: '02 / BAZI', title: '四柱与五行' },
    yijing: { label: '周易六十四卦', eyebrow: '03 / YIJING', title: '卦象与变化' },
    tarot: { label: '塔罗七十八牌', eyebrow: '04 / TAROT', title: '图像与象征' },
    mbti: { label: 'MBTI 十六人格', eyebrow: '05 / MBTI', title: '性格与倾向' },
    dice: { label: '星骰占星', eyebrow: '06 / ASTRO DICE', title: '星骰与指引' },
    report: { label: 'AI 融合报告', eyebrow: '07 / REPORT', title: '融合报告' },
    vault: { label: '卡牌仓库', eyebrow: '08 / CARD VAULT', title: '典藏卡牌仓库' },
    memory: { label: '个人记忆', eyebrow: '09 / LOCAL MEMORY', title: '个人记忆' },
    history: { label: '历史报告', eyebrow: '10 / ARCHIVE', title: '历史报告' },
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

  const RELATION_OPTIONS = [
    { key: 'self', label: '我自己', tag: '自我探索', tip: '观察自身节律、精力分配与内在平衡。' },
    { key: 'crush', label: 'Crush（心动对象）', tag: '心动试探', tip: '适合观察对方的情绪节奏、相处氛围与温和破冰的方式，切忌过度脑补。' },
    { key: 'lover', label: '恋人 / 伴侣', tag: '亲密关系', tip: '适合理解彼此在表达、安全感与生活节拍上的异同，把差异变成互补。' },
    { key: 'friend', label: '朋友 / 闺蜜', tag: '知己同频', tip: '适合看清这段友情里最舒服的相处边界与互相滋养的点。' },
    { key: 'family', label: '家人 / 亲友', tag: '家庭羁绊', tip: '适合以更平和的视角看待代际习惯与彼此的表达方式。' },
    { key: 'colleague', label: '同事 / 搭档', tag: '协作默契', tip: '适合了解对方的做事节奏与沟通偏好，让合作更顺滑。' }
  ];

  const state = {
    route: 'home',
    bazi: null,
    baziSample: false,
    baziForm: { date: '', hour: '', minute: '', timezone: '8', rule: 'zi00', relation: 'self', relationNote: '' },
    baziErrors: [],
    yijing: null,
    yijingSample: false,
    yijingQuestion: '',
    yijingDrawing: false,
    yijingMode: 'lot',
    yijingTab: 'cast',
    yijingLots: Array.from({ length: 18 }, (_, i) => i + 1),
    yijingPickedLot: null,
    yijingTimer: null,
    tarot: null,
    tarotSample: false,
    tarotSpread: 'three',
    tarotTab: 'draw',
    tarotQuestion: '',
    tarotDeckOpen: true,
    tarotDeckOrder: [],
    tarotPicked: [],
    tarotFilter: 'all',
    tarotQuery: '',
    tarotDrawing: false,
    tarotRevealing: false,
    tarotTimer: null,
    mbti: null,
    mbtiSample: false,
    mbtiQuiz: { EI: '', SN: '', TF: '', JP: '' },
    dice: null,
    diceSample: false,
    diceTopic: 'crush',
    diceQuestion: '',
    diceRolling: false,
    diceTimer: null,
    vaultFilter: 'all',
    report: null,
    reportSaved: false,
    reportDraft: { question: '', style: '', length: '' },
    hexQuery: '',
    memoryDraft: null,
    lastFocused: null,
    pendingConfirm: null,
    shareModel: null,
    shareIncludeQuestion: false,
    shareIncludeRelation: false,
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
  function shuffleList(items) {
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function pageHead({ eyebrow, title, description, badge }) {
    return `<header class="page-head page-head--compact">
      <div class="page-head__main">
        ${eyebrow ? `<span class="eyebrow">${esc(eyebrow)}</span>` : ''}
        <h1>${title}</h1>
        ${description ? `<p>${description}</p>` : ''}
      </div>
      ${badge ? `<div class="page-head__badge"><span class="badge">${esc(badge)}</span></div>` : ''}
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
        ${dismissible ? `<button class="modal__close" type="button" data-modal-close aria-label="收起弹窗">${icon('close')}<span>收起</span></button>` : ''}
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
  function syncHomeQuestion(raw) {
    const q = String(raw || '').slice(0, 200);
    state.reportDraft.question = q;
    state.tarotQuestion = q.slice(0, 160);
    state.yijingQuestion = q.slice(0, 160);
    state.diceQuestion = q.slice(0, 120);
  }

  function renderHome() {
    const now = new Date();
    const todayHex = Yijing.daily(now);
    const todayCard = Tarot.daily(now);
    const history = Storage.getHistory();
    const vaultCount = Storage.getVault().length;
    const recent = history.slice(0, 3);
    const memory = Memory.summarize();
    const memoryData = Memory.getAll();
    const readyCount = sourceStatus().filter((s) => s.ready).length;
    const currentQ = state.reportDraft.question || state.tarotQuestion || state.yijingQuestion || state.diceQuestion || '';
    const samplePrompts = [
      '最近要不要调整学习或工作计划？',
      '一件事反复犹豫，我到底在担心什么？',
      '这段关系里卡住了，我需要看清什么？',
      '最近有点内耗，想理清接下来的节奏'
    ];

    return `<div class="view home-view">
      <section class="hero">
        <div class="hero__copy">
          <div class="hero__kicker">文化探索 · 象征反思 · 本地运行</div>
          <h1 class="hero__title"><span>围绕一个具体问题</span><em>整理你的思路</em></h1>
          <p class="hero__lead">玄境 25 帮你借助不同文化象征视角观察当下，形成值得继续追问的问题和一个可尝试的小行动。</p>

          <div class="home-start-box">
            <div class="home-start-box__rel">
              <span class="home-start-box__label">探索对象 / 关系<span>全局同步</span></span>
              <div class="relation-pills" role="group" aria-label="选择探索对象或关系">
                ${RELATION_OPTIONS.map((r) => `<button class="relation-pill ${state.baziForm.relation === r.key ? 'is-active' : ''} ${r.key === 'crush' ? 'is-crush' : ''}" type="button" data-bazi-relation="${r.key}">${esc(r.label)}</button>`).join('')}
              </div>
            </div>
            <label class="home-start-box__label mt-12" for="home-question-input">第一步 · 写下你此刻想梳理的问题<span>可选</span></label>
            <input id="home-question-input" type="text" maxlength="160" placeholder="例如：最近要不要调整学习计划？" value="${esc(currentQ)}">
            <div class="home-sample-chips" role="group" aria-label="常见探索问题">
              ${samplePrompts.map((p) => `<button class="chip chip--click" type="button" data-home-sample="${esc(p)}">${esc(p)}</button>`).join('')}
            </div>
            <div class="home-start-box__actions">
              <button class="btn btn--primary" type="button" data-start-flow="tarot">${icon('tarot')}从塔罗开始（推荐）</button>
              <button class="btn btn--ghost" type="button" data-start-flow="yijing">${icon('yijing')}从周易开始</button>
              <button class="btn btn--ghost" type="button" data-nav="report">${icon('report')}${readyCount ? `AI 融合报告 (${readyCount})` : 'AI 融合报告'}</button>
            </div>
            <div class="home-flow-steps" aria-label="核心体验流程">
              <span>01 写下问题</span><i>→</i><span>02 选一种方式</span><i>→</i><span>03 抽取 / 测算</span><i>→</i><span>04 读 AI 融合报告</span>
            </div>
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
        </div>
      </section>

      <section aria-labelledby="portal-heading">
        <div class="section-head">
          <div>
            <span class="eyebrow">RECOMMENDED START / 推荐起点</span>
            <h2 id="portal-heading">先用一种方式看清当下</h2>
          </div>
          <p>塔罗与周易最适合带着一个具体问题快速开启反思，完成后可直接生成 AI 融合报告。</p>
        </div>
        <div class="portal-grid portal-grid--compact">
          <button class="portal portal--tarot portal--half" type="button" data-start-flow="tarot">
            <div class="portal__top"><span class="portal__num">推荐起点 · 01</span><span class="portal__icon">${icon('tarot')}</span></div>
            <div class="portal__body">
              <h3>塔罗七十八牌</h3>
              <p>亲手抽取单张或三张牌阵，借牌面意象照见此刻的情绪、处境与盲点。</p>
            </div>
            <div class="portal__foot"><span class="link-arrow">亲手抽牌 ${icon('arrow')}</span></div>
          </button>
          <button class="portal portal--yijing portal--half" type="button" data-start-flow="yijing">
            <div class="portal__top"><span class="portal__num">推荐起点 · 02</span><span class="portal__icon">${icon('yijing')}</span></div>
            <div class="portal__body">
              <h3>周易六十四卦</h3>
              <p>静心自选灵签或三枚铜钱起卦，从本卦、动爻与变卦看清变化与进退节奏。</p>
            </div>
            <div class="portal__foot"><span class="link-arrow">起卦探索 ${icon('arrow')}</span></div>
          </button>
          <button class="portal portal--wide" type="button" data-nav="report">
            <div class="portal__body">
              <span class="portal__eyebrow">AI FUSION REPORT</span>
              <h3>AI 融合报告工作台</h3>
              <p>任意完成 1 项探索即可生成结构化反思报告，多项自动对照交集与分歧，落到一个可尝试的小行动。</p>
              <div class="portal__wide-cta"><span class="btn btn--primary">进入 AI 融合报告 ${icon('arrow')}</span><span class="badge badge--live">${readyCount ? `已就绪 ${readyCount} / 5` : '纯本地运行'}</span></div>
            </div>
            <div class="portal__bigmark">25</div>
          </button>
        </div>
      </section>

      <section class="more-mirrors-section" aria-labelledby="more-mirrors-heading">
        <div class="section-head">
          <div>
            <span class="eyebrow">MORE PERSPECTIVES / 深入探索</span>
            <h2 id="more-mirrors-heading">换个视角补充观察</h2>
          </div>
          <p>想从更长期的节律、性格惯性或轻量直觉补充线索时，可以继续叠加以下视角。</p>
        </div>
        <div class="more-mirrors-grid">
          <button class="mini-portal" type="button" data-nav="bazi">
            <span class="mini-portal__icon">${icon('bazi')}</span>
            <div class="mini-portal__copy"><strong>生辰八字</strong><span>从四柱五行与关系视角看长期节律（时间选填）</span></div>
            ${icon('chevron')}
          </button>
          <button class="mini-portal" type="button" data-nav="mbti">
            <span class="mini-portal__icon">${icon('mbti')}</span>
            <div class="mini-portal__copy"><strong>MBTI 十六人格</strong><span>30 秒四维快测或直接选型，辨认决策惯性</span></div>
            ${icon('chevron')}
          </button>
          <button class="mini-portal" type="button" data-start-flow="dice">
            <span class="mini-portal__icon">${icon('dice')}</span>
            <div class="mini-portal__copy"><strong>星骰占星</strong><span>行星 × 星座 × 宫位三骰即掷，捕捉轻量灵感</span></div>
            ${icon('chevron')}
          </button>
        </div>
      </section>

      <section class="daily-strip" aria-label="今日文化探索">
        <div class="daily-intro">
          <span class="eyebrow">TODAY'S MIRROR</span>
          <h2>今日切片</h2>
          <p>不预测吉凶，只提供一个可带回日常的观察角度。</p>
          <div class="daily-intro__meta"><span>${esc(formatDateCN(now))}</span></div>
        </div>
        <button class="daily-item" type="button" data-hex-id="${todayHex.id}">
          <div class="daily-item__label"><span>今日一卦</span><span>NO. ${String(todayHex.id).padStart(2, '0')}</span></div>
          <div class="daily-item__main">
            <span class="daily-item__glyph">${esc(todayHex.name)}</span>
            <div><h3>${esc(todayHex.fullName)}</h3><p>${esc(todayHex.advice)}</p></div>
          </div>
          <span class="link-arrow">查看卦象 ${icon('arrow')}</span>
        </button>
        <button class="daily-item" type="button" data-card-id="${todayCard.card.id}" data-orientation="${todayCard.orientation}">
          <div class="daily-item__label"><span>今日一牌</span><span>${esc(todayCard.orientationLabel)}</span></div>
          <div class="daily-item__main">
            <span class="daily-item__glyph">${esc(todayCard.card.glyph)}</span>
            <div><h3>${esc(todayCard.card.name)}</h3><p>${esc(todayCard.meaning)}</p></div>
          </div>
          <span class="link-arrow">查看牌义 ${icon('arrow')}</span>
        </button>
      </section>

      <section class="home-lower">
        <div class="panel recent-panel">
          <div class="section-head" style="margin-bottom:12px">
            <div><span class="eyebrow">ARCHIVE</span><h2 style="font-size:22px">最近报告</h2></div>
            <button class="text-button" type="button" data-nav="history">全部历史 ${icon('arrow')}</button>
          </div>
          ${recent.length ? `<div class="recent-list">${recent.map((item) => {
            const dt = formatDateTime(item.createdAt);
            return `<button class="recent-item" type="button" data-history-id="${esc(item.id)}">
              <span class="recent-item__date">${dt.date}<br>${dt.time}</span>
              <span class="recent-item__main"><strong>${esc(item.title)}</strong><span>${item.questionRedacted ? '提问已隐藏' : '含提问'} · ${reportStyleLabel(item.style)}</span></span>
              ${icon('chevron')}
            </button>`;
          }).join('')}</div>` : `<div class="recent-empty">暂无保存的报告。完成一次抽取后，即可在 AI 融合报告页确认保存。<br><button class="text-button mt-8" type="button" data-nav="report">去生成第一份 ${icon('arrow')}</button></div>`}
        </div>
        <div class="panel memory-teaser">
          <div>
            <span class="eyebrow">VAULT & MEMORY</span>
            <h3>卡牌与偏好</h3>
            <p>已珍藏 <strong>${vaultCount}</strong> 张典藏镭射卡 · ${esc(memory.text)}</p>
          </div>
          <div class="home-quick-btns">
            <button class="btn btn--ghost btn--block" type="button" data-nav="vault">${icon('vault')}打开卡牌仓库 (${vaultCount})</button>
            <button class="btn btn--quiet btn--block" type="button" data-nav="memory">${icon('memory')}${memoryData.configured ? '管理阅读记忆' : '设置阅读偏好'}</button>
          </div>
        </div>
      </section>
    </div>`;
  }

  /* ---------------------------------------------------------------------
     Bazi
     --------------------------------------------------------------------- */
  function getRelationMeta(key) {
    return RELATION_OPTIONS.find((r) => r.key === key) || RELATION_OPTIONS[0];
  }

  function renderBazi() {
    const f = state.baziForm;
    return `<div class="view">
      ${pageHead({
        eyebrow: 'BAZI / 生辰结构',
        title: '四柱 · 五行的<em>节律</em>',
        description: '输入公历出生日期（时间选填），可为自己或在意的人生成四柱与五行分布。',
        badge: '仅内存 · 不写入本地'
      })}
      <div class="bazi-layout">
        <aside class="panel form-panel">
          <div class="form-panel__head">
            <div><span class="tiny-caps">INPUT / 出生与关系</span><h2>生成四柱排盘</h2></div>
            <span class="badge">本地</span>
          </div>
          <form id="bazi-form" novalidate>
            <div class="field">
              <span class="field__label">测算对象 / 关系 <span>仅内存</span></span>
              <div class="relation-pills" role="group" aria-label="选择关系">
                ${RELATION_OPTIONS.map((r) => `<button class="relation-pill ${f.relation === r.key ? 'is-active' : ''} ${r.key === 'crush' ? 'is-crush' : ''}" type="button" data-bazi-relation="${r.key}">${esc(r.label)}</button>`).join('')}
              </div>
              <input id="bazi-relation-note" name="relationNote" type="text" maxlength="20" placeholder="可选：给 TA 起个代号（如：实习认识的学长，仅本次会话）" value="${esc(f.relationNote || '')}" style="margin-top:8px">
            </div>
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
            <span class="chip chip--gold">关系 · ${esc(getRelationMeta(state.baziForm.relation).label)}${state.baziForm.relationNote ? ` (${esc(state.baziForm.relationNote)})` : ''}</span>
            <span class="chip">${esc(b.input.timezoneLabel)}</span>
            <span class="chip">${timeKnown ? esc(b.method.rule) : '未提供时间 · 日界规则未应用'}</span>
            <span class="chip">${esc(b.method.label)}</span>
            ${timeKnown ? '' : '<span class="chip chip--cinnabar">时柱未提供</span>'}
          </div>
        </div>
        <div class="result-head__actions">
          <button class="btn btn--small btn--quiet" type="button" data-action="bazi-sample">${icon('refresh')}换示例</button>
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
          <span class="insight-card__label">${icon('sparkle')} RELATION VIEW · ${esc(getRelationMeta(state.baziForm.relation).tag)}</span>
          <h4>${esc(getRelationMeta(state.baziForm.relation).label)} · ${esc(b.dayMaster.stem)}${esc(b.dayMaster.element)}互动视角</h4>
          <p>${esc(getRelationMeta(state.baziForm.relation).tip)} ${esc(b.dayMaster.stem)}${esc(b.dayMaster.element)}日主偏重「${esc(b.elements.strongest.join(' / '))}」气势，相处时顺着对方的节奏递出信号会更自然。</p>
        </article>
      </div>

      <details class="method-details">
        <summary>计算规则、节气窗口与阅读边界 <span>${icon('chevron')}</span></summary>
        <div class="method-details__body">
          <p><strong>节气窗口：</strong>${monthKnown && b.month.startLocal ? `${esc(b.month.startLocal)} — ${esc(b.month.endLocal)}` : '节气交接日（需出生时间确定月柱）'}</p>
          <p class="mt-8"><strong>阅读边界：</strong>${esc(b.disclaimer)}</p>
          <ul class="mt-8">${b.method.notes.map((note) => `<li>${esc(note)}</li>`).join('')}</ul>
        </div>
      </details>

      <div class="bazi-import-bar">
        <div>
          <strong>已就绪 · ${esc(b.dayMaster.stem)}${esc(b.dayMaster.element)}日主（${esc(b.display.ganzhi)}）</strong>
          <span>可直接带入 AI 融合报告，或生成你的实体镭射收藏卡片。</span>
        </div>
        <div class="bazi-import-bar__actions">
          <button class="btn btn--small btn--primary" type="button" data-action="generate-module-report" data-module="bazi">${icon('report')}生成八字专属报告</button>
          <button class="btn btn--small" type="button" data-action="import-bazi-report">导入融合报告 ${icon('arrow')}</button>
          <button class="btn btn--small" type="button" data-action="open-result-card" data-scope="bazi">${icon('sparkle')}生成镭射卡片</button>
        </div>
      </div>
    </div>`;
  }

  /* ---------------------------------------------------------------------
     Yijing
     --------------------------------------------------------------------- */
  function renderYijing() {
    const isGallery = state.yijingTab === 'gallery';
    return `<div class="view">
      ${pageHead({
        eyebrow: 'YIJING / 周易',
        title: '观变 · 在<em>卦象</em>中定位',
        description: '自选灵签或铜钱起卦，观本卦、动爻与变卦；也可切换至图鉴查阅全部六十四卦。',
        badge: '64 卦 · 本地参考本'
      })}
      <div class="view-tabs" role="tablist" aria-label="周易功能切换">
        <button class="view-tab ${!isGallery ? 'is-active' : ''}" type="button" role="tab" aria-selected="${!isGallery}" data-yijing-tab="cast">${icon('coins')}起卦与抽签</button>
        <button class="view-tab ${isGallery ? 'is-active' : ''}" type="button" role="tab" aria-selected="${isGallery}" data-yijing-tab="gallery">${icon('yijing')}六十四卦图鉴 (64)</button>
      </div>
      ${!isGallery ? `<div class="yijing-top">
        ${renderCastPanel()}
        ${renderCastResult()}
      </div>` : `<div class="trigram-strip" aria-label="八卦">
        ${Yijing.trigrams().map((t) => `<div class="trigram" title="${esc(t.meaning)}"><span class="trigram__symbol">${esc(t.symbol)}</span><span class="trigram__name">${esc(t.name)}</span><span class="trigram__nature">${esc(t.nature)} · ${esc(t.pinyin)}</span></div>`).join('')}
      </div>
      <section aria-labelledby="hex-gallery-heading">
        <div class="gallery-toolbar">
          <div class="search-box">${icon('search')}<input id="hex-search" type="search" placeholder="搜索卦名、卦象或关键词…" value="${esc(state.hexQuery)}" aria-label="搜索六十四卦"></div>
          <span class="tarot-gallery-count" id="hex-count">${filterHexagrams(state.hexQuery).length} / 64</span>
        </div>
        <div class="hex-grid" id="hex-grid">${renderHexCards(state.hexQuery)}</div>
      </section>`}
    </div>`;
  }

  function renderCastPanel() {
    const lines = state.yijing ? state.yijing.lines : null;
    const isLot = state.yijingMode !== 'coin';
    return `<section class="panel cast-panel ${state.yijingDrawing ? 'is-casting' : ''}" aria-label="周易抽签与起卦">
      <div class="cast-panel__head">
        <div>
          <span class="eyebrow">THE ORACLE STATION / 自选抽签</span>
          <h2>${isLot ? '静心摇筒 · 自选抽签' : '三枚铜钱 · 六爻起卦'}</h2>
          <p>${isLot ? '在心中默念问题，先轻摇签筒打乱顺序，再亲自点选一支与你有感应的灵签，生成对应的本卦、动爻与变卦。' : '三枚铜钱投掷六次，自下而上成卦；老阴与老阳为动爻，阴阳翻转后得到变卦。'}</p>
        </div>
        <div class="spread-toggle spread-toggle--mini" role="group" aria-label="起卦方式">
          <button class="spread-option ${isLot ? 'is-active' : ''}" type="button" data-yijing-mode="lot">自选抽签</button>
          <button class="spread-option ${!isLot ? 'is-active' : ''}" type="button" data-yijing-mode="coin">铜钱起卦</button>
        </div>
      </div>
      ${isLot ? `<div class="lot-stage">
        <div class="lot-stage__bar">
          <span class="tiny-caps">PICK ONE LOT · 请亲自点选一支签</span>
          <button class="btn btn--small" type="button" data-action="shake-lots" ${state.yijingDrawing ? 'disabled' : ''}>${icon('shuffle')}${state.yijingDrawing ? '摇签中…' : '摇晃签筒'}</button>
        </div>
        <div class="lot-fan ${state.yijingDrawing ? 'is-shaking' : ''}" role="group" aria-label="十八支灵签">
          ${state.yijingLots.map((num, idx) => `<button class="lot-stick ${state.yijingPickedLot === idx ? 'is-picked' : ''}" type="button" data-pick-lot="${idx}" ${state.yijingDrawing ? 'disabled' : ''} aria-label="抽取第 ${idx + 1} 支签">
            <span class="lot-stick__head">签</span>
            <span class="lot-stick__num">${String(num).padStart(2, '0')}</span>
          </button>`).join('')}
        </div>
      </div>` : `<div class="cast-board">
        <div class="cast-lines" aria-label="六爻">
          ${castLineRows(lines)}
        </div>
        <div class="cast-coins">
          <div class="coin-stack" aria-hidden="true"><span class="coin">乾</span><span class="coin">坤</span><span class="coin">易</span></div>
          <button class="btn btn--primary" type="button" data-action="cast-yijing" ${state.yijingDrawing ? 'disabled' : ''}>${icon('coins')}${state.yijingDrawing ? '铜钱落定中…' : '静心 · 起一卦'}</button>
          <span class="tiny-caps">THREE COINS · SIX LINES</span>
        </div>
      </div>`}
      <div class="cast-question">
        <input id="cast-question-input" type="text" maxlength="160" placeholder="可选：把此刻的问题写在这里（仅本次会话）" value="${esc(state.yijingQuestion)}" aria-label="起卦前的问题">
      </div>
      <div class="cast-actions mt-16">
        <span class="muted-block">抽签结果仅留存于当前会话；可带入融合报告或收入卡牌仓库。</span>
      </div>
    </section>`;
  }

  function renderCastResult() {
    if (state.yijingDrawing) {
      const isLot = state.yijingMode !== 'coin';
      return `<section class="panel cast-result-panel" aria-live="polite">
        <span class="tiny-caps">${isLot ? 'DRAWING / 灵签解卦' : 'CASTING / 六爻落定'}</span>
        <div class="cast-empty"><div class="generating-sigil" style="margin:0 0 18px">易</div><h3>${isLot ? '正在展开所选灵签' : '让铜钱落定'}</h3><p>${isLot ? '正在根据你点选的灵签生成本卦、动爻与变卦。' : '六次投掷正在形成一卦。请保持呼吸，不必急着解释结果。'}</p></div>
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
        <button class="btn btn--small btn--primary" type="button" data-action="generate-module-report" data-module="yijing">${icon('report')}生成卦象专属报告</button>
        <button class="btn btn--small" type="button" data-action="open-result-card" data-scope="yijing">${icon('sparkle')}生成镭射卡片</button>
        <button class="btn btn--small" type="button" data-hex-id="${y.primary.id}">完整卦辞</button>
        <button class="btn btn--small" type="button" data-nav="report">融合报告 ${icon('arrow')}</button>
        <button class="btn btn--small btn--quiet" type="button" data-action="${state.yijingMode !== 'coin' ? 'shake-lots' : 'cast-yijing'}">${icon('refresh')}${state.yijingMode !== 'coin' ? '重摇签筒' : '再起一卦'}</button>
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
      footer: `<button class="btn btn--small btn--quiet" type="button" data-modal-close>收起</button>${state.yijing ? `<button class="btn btn--small btn--primary" type="button" data-nav="report">前往融合报告</button>` : ''}`,
      onMount: (root) => {
        const nav = root.querySelector('[data-nav="report"]');
        if (nav) nav.addEventListener('click', () => closeModal(false));
      }
    });
  }

  /* ---------------------------------------------------------------------
     Tarot
     --------------------------------------------------------------------- */
  function ensureTarotDeck() {
    if (!state.tarotDeckOrder.length) {
      state.tarotDeckOrder = Tarot.shuffle(Tarot.all().map((c) => c.id), Math.random);
    }
    return state.tarotDeckOrder;
  }

  function buildTarotDrawFromPicks(pickedIds, spreadKey) {
    const spread = Tarot.SPREADS[spreadKey] || Tarot.SPREADS.three;
    const cards = pickedIds.map((id, index) => {
      const card = Tarot.getById(id);
      const orientation = Math.random() < 0.5 ? 'upright' : 'reversed';
      const position = spread.positions[index] || spread.positions[spread.positions.length - 1];
      return {
        cardId: card.id,
        name: card.name,
        nameEn: card.nameEn,
        orientation,
        orientationLabel: orientation === 'upright' ? '正位' : '逆位',
        positionKey: position.key,
        positionLabel: position.label,
        positionPrompt: position.prompt,
        keywords: orientation === 'upright' ? card.keywords.upright.slice() : card.keywords.reversed.slice(),
        meaning: orientation === 'upright' ? card.upright : card.reversed,
        advice: card.advice,
        tone: card.tone,
        glyph: card.glyph,
        arcana: card.arcana,
        suit: card.suit,
        suitName: card.suitName,
        element: card.element
      };
    });
    const draw = {
      ok: true,
      id: `tarot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      spread: spread.key,
      spreadLabel: spread.label,
      spreadDescription: spread.description,
      drawnAt: new Date().toISOString(),
      question: state.tarotQuestion.trim().slice(0, 160),
      cards,
      majorCount: cards.filter((c) => c.arcana === 'major').length,
      suitCounts: cards.reduce((acc, c) => {
        if (c.suit) acc[c.suit] = (acc[c.suit] || 0) + 1;
        return acc;
      }, {}),
      disclaimer: Tarot.disclaimer
    };
    draw.summary = Tarot.summarize(draw);
    draw.dominantSuit = Tarot.dominantSuit(draw);
    return draw;
  }

  function renderTarot() {
    const deck = ensureTarotDeck();
    const spread = Tarot.SPREADS[state.tarotSpread] || Tarot.SPREADS.three;
    const needCount = spread.count;
    const picked = state.tarotPicked;
    const nextPos = spread.positions[picked.length];
    const isGallery = state.tarotTab === 'gallery';
    return `<div class="view">
      ${pageHead({
        eyebrow: 'TAROT / 塔罗七十八牌',
        title: '展开牌阵，<em>亲手抽一张</em>',
        description: '从 78 张牌背中亲手抽选，也可切换至完整图鉴查看每张牌的正逆位象征。',
        badge: '78 牌 · 3D 全息'
      })}

      <div class="view-tabs" role="tablist" aria-label="塔罗功能切换">
        <button class="view-tab ${!isGallery ? 'is-active' : ''}" type="button" role="tab" aria-selected="${!isGallery}" data-tarot-tab="draw">${icon('shuffle')}亲手抽牌</button>
        <button class="view-tab ${isGallery ? 'is-active' : ''}" type="button" role="tab" aria-selected="${isGallery}" data-tarot-tab="gallery">${icon('tarot')}78 张牌面图鉴</button>
      </div>

      ${!isGallery ? `<section class="panel tarot-picker-panel">
        <div class="tarot-picker-head">
          <div>
            <span class="eyebrow">THE 78-CARD SPREAD / 自选抽牌台</span>
            <h2>${state.tarot ? `${esc(spread.label)} · 已亲手抽定` : `请选出 ${needCount} 张${nextPos ? `（下一张：${esc(nextPos.label)}）` : ''}`}</h2>
            <p>${esc(spread.description)}</p>
          </div>
          <div class="tarot-picker-controls">
            <div class="spread-toggle" role="group" aria-label="选择牌阵">
              <button class="spread-option ${state.tarotSpread === 'single' ? 'is-active' : ''}" type="button" data-spread="single" aria-pressed="${state.tarotSpread === 'single'}">单张牌 (1张)</button>
              <button class="spread-option ${state.tarotSpread === 'three' ? 'is-active' : ''}" type="button" data-spread="three" aria-pressed="${state.tarotSpread === 'three'}">三张牌阵 (3张)</button>
            </div>
            <div class="tarot-picker-btns">
              <button class="btn btn--small" type="button" data-action="toggle-tarot-deck">${icon('tarot')}${state.tarotDeckOpen ? '收起牌背' : '展开 78 张牌背'}</button>
              <button class="btn btn--small" type="button" data-action="shuffle-tarot-deck">${icon('shuffle')}洗牌重排</button>
              <button class="btn btn--small btn--quiet" type="button" data-action="draw-tarot">${icon('sparkle')}帮我随机选</button>
            </div>
          </div>
        </div>

        <div class="cast-question mt-12">
          <input id="tarot-question-input" type="text" maxlength="160" placeholder="可选：在抽牌前写下你想问的问题（仅本次会话，会带入专属报告与分享）" value="${esc(state.tarotQuestion)}" aria-label="塔罗抽牌前的问题">
        </div>

        <div class="tarot-slots" aria-label="已选牌位">
          ${spread.positions.map((pos, idx) => {
            const pickedId = picked[idx];
            const isPicked = pickedId !== undefined;
            return `<div class="tarot-slot ${isPicked ? 'is-filled' : (idx === picked.length && !state.tarot ? 'is-next' : '')}">
              <span>0${idx + 1} · ${esc(pos.label)}</span>
              <strong>${isPicked ? '已抽定 ✦' : (state.tarot ? esc(state.tarot.cards[idx]?.name || '已落定') : '待点选')}</strong>
            </div>`;
          }).join('')}
        </div>

        ${state.tarotDeckOpen ? `<div class="tarot-78-deck ${state.tarotDrawing ? 'is-shuffling' : ''}" role="group" aria-label="78张可自选塔罗牌背">
          ${deck.map((cardId, idx) => {
            const pickIndex = picked.indexOf(cardId);
            const isPicked = pickIndex >= 0;
            return `<button class="deck-pick-card ${isPicked ? 'is-picked' : ''}" type="button" data-pick-tarot="${cardId}" ${isPicked || state.tarotDrawing ? 'disabled' : ''} aria-label="选择第 ${idx + 1} 张牌">
              <span class="deck-pick-card__num">${idx + 1}</span>
              <span class="deck-pick-card__sigil">${isPicked ? `✓${pickIndex + 1}` : '玄'}</span>
            </button>`;
          }).join('')}
        </div>` : `<div class="tarot-deck-collapsed">
          <span>78 张牌背已收起，方便专注阅读下方牌阵结果。</span>
          <button class="text-button" type="button" data-action="toggle-tarot-deck">展开牌背重选 ${icon('arrow')}</button>
        </div>`}
      </section>

      ${state.tarot ? `<section class="panel draw-stage-panel mt-16" aria-live="polite">${renderDrawResult()}</section>` : ''}` : `<section class="tarot-gallery-section" aria-labelledby="tarot-gallery-heading">
        <div class="tarot-filters">
          <div class="filter-pills" role="group" aria-label="筛选塔罗牌">
            ${[['all', '全部'], ['major', '大阿尔卡那'], ['wands', '权杖'], ['cups', '圣杯'], ['swords', '宝剑'], ['pentacles', '星币']].map(([key, label]) => `<button class="filter-pill ${state.tarotFilter === key ? 'is-active' : ''}" type="button" data-tarot-filter="${key}">${label}</button>`).join('')}
          </div>
          <div class="search-box">${icon('search')}<input id="tarot-search" type="search" placeholder="搜索牌名、关键词…" value="${esc(state.tarotQuery)}" aria-label="搜索塔罗牌"></div>
        </div>
        <div class="tarot-gallery-count mb-8" id="tarot-count">${filterTarot().length} / 78</div>
        <div class="tarot-gallery-grid" id="tarot-gallery-grid">${renderTarotTiles()}</div>
      </section>`}
    </div>`;
  }

  function renderDrawResult() {
    const t = state.tarot;
    const activeQ = state.tarotQuestion.trim() || t.question || '';
    return `<div class="draw-result">
      <div class="draw-result-head">
        <h3>${esc(t.spreadLabel)} · 已落定</h3>
        <span class="badge badge--live">${esc(t.cards.map((c) => c.orientationLabel).join(' / '))}</span>
      </div>
      ${activeQ ? `<p class="share-question-banner"><span>所问：</span>「${esc(activeQ)}」</p>` : ''}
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
          <button class="btn btn--small btn--primary" type="button" data-action="generate-module-report" data-module="tarot">${icon('report')}生成塔罗专属报告</button>
          <button class="btn btn--small" type="button" data-action="open-result-card" data-scope="tarot">${icon('sparkle')}生成抽卡牌面 · 分享</button>
          <button class="btn btn--small" type="button" data-nav="report">加入融合报告 ${icon('arrow')}</button>
          <button class="btn btn--small btn--quiet" type="button" data-action="shuffle-tarot-deck">${icon('refresh')}重洗再抽</button>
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
      footer: `<button class="btn btn--small btn--quiet" type="button" data-modal-close>收起</button>${state.tarot ? `<button class="btn btn--small btn--primary" type="button" data-nav="report">前往融合报告</button>` : ''}`,
      onMount: (root) => {
        const nav = root.querySelector('[data-nav="report"]');
        if (nav) nav.addEventListener('click', () => closeModal(false));
      }
    });
  }

  /* ---------------------------------------------------------------------
     星骰占星（模仿「测测」三颗占星骰子：行星 × 星座 × 宫位）
     --------------------------------------------------------------------- */
  function renderDice() {
    const d = state.dice;
    return `<div class="view">
      ${pageHead({
        eyebrow: 'ASTRO DICE / 星骰占星',
        title: '掷出三颗星骰，<em>捕捉直觉</em>',
        description: '行星（能量）× 星座（风格）× 宫位（领域），适合轻量灵感投射与日常决策。',
        badge: '12 × 12 × 12'
      })}

      <div class="dice-layout">
        <section class="panel dice-desk">
          <span class="eyebrow">ASTRO DICE STAGE / 投掷台</span>
          <h2>先选场景，再掷星骰</h2>
          <div class="relation-pills mt-8" role="group" aria-label="选择提问场景">
            ${AstroDice.TOPICS.map((t) => `<button class="relation-pill ${state.diceTopic === t.key ? 'is-active' : ''} ${t.key === 'crush' ? 'is-crush' : ''}" type="button" data-dice-topic="${t.key}">${esc(t.label)}</button>`).join('')}
          </div>
          <div class="field mt-16">
            <label for="dice-question">心里默念或写下问题 <span>可选</span></label>
            <input id="dice-question" type="text" maxlength="120" placeholder="例如：TA 最近对我的真实想法是什么？" value="${esc(state.diceQuestion)}">
          </div>

          <div class="dice-trio ${state.diceRolling ? 'is-rolling' : ''}" aria-live="polite">
            <div class="astro-die astro-die--planet" style="--die-color:${d ? d.planet.color : '#f4cf7a'}">
              <span class="astro-die__tag">行星 · 能量</span>
              <b class="astro-die__sym">${d ? esc(d.planet.symbol) : '☉'}</b>
              <strong>${d ? esc(d.planet.name) : '待投掷'}</strong>
              <small>${d ? esc(d.planet.keyword) : '12 行星面'}</small>
            </div>
            <div class="astro-die astro-die--sign" style="--die-color:#b48bff">
              <span class="astro-die__tag">星座 · 方式</span>
              <b class="astro-die__sym">${d ? esc(d.sign.symbol) : '♒'}</b>
              <strong>${d ? esc(d.sign.name) : '待投掷'}</strong>
              <small>${d ? esc(d.sign.element + '象星座') : '12 星座面'}</small>
            </div>
            <div class="astro-die astro-die--house" style="--die-color:#6ee7dc">
              <span class="astro-die__tag">宫位 · 领域</span>
              <b class="astro-die__sym">${d ? d.house.id : 'V'}</b>
              <strong>${d ? esc(d.house.name) : '待投掷'}</strong>
              <small>${d ? esc(d.house.area) : '12 宫位面'}</small>
            </div>
          </div>

          <div class="dice-desk__actions">
            <button class="btn btn--primary btn--lg" type="button" data-action="roll-dice" ${state.diceRolling ? 'disabled' : ''}>${icon('dice')}${state.diceRolling ? '星骰滚动中…' : (d ? '再掷一次星骰' : '摇动 · 投掷星骰')}</button>
          </div>
        </section>

        <aside class="panel dice-reading-panel">
          ${d ? `<span class="eyebrow">DICE READING / 组合启示</span>
          <h3>${esc(d.comboTitle)}</h3>
          ${d.question ? `<p class="share-question-banner"><span>所问：</span>「${esc(d.question)}」</p>` : ''}
          <p class="dice-synthesis">${esc(d.synthesis)}</p>
          <div class="dice-breakdown">
            <div><strong>${esc(d.planet.symbol)} ${esc(d.planet.name)}（${esc(d.planet.keyword)}）</strong><p>${esc(d.planet.meaning)}</p></div>
            <div><strong>${esc(d.sign.symbol)} ${esc(d.sign.name)}（${esc(d.sign.style)}）</strong><p>${esc(d.sign.meaning)}</p></div>
            <div><strong>${esc(d.house.name)}（${esc(d.house.area)}）</strong><p>${esc(d.house.meaning)}</p></div>
          </div>
          <div class="mbti-selected__advice">${esc(d.advice)}</div>
          <div class="draw-summary__actions mt-16">
            <button class="btn btn--small btn--primary" type="button" data-action="generate-module-report" data-module="dice">${icon('report')}生成星骰专属报告</button>
            <button class="btn btn--small" type="button" data-action="save-dice-to-vault">${icon('vault')}收入卡牌仓库</button>
            <button class="btn btn--small" type="button" data-nav="report">加入融合报告 ${icon('arrow')}</button>
          </div>
          <p class="muted-block mt-12">${esc(d.disclaimer)}</p>` : `<div class="mbti-selected is-empty">
            <span class="eyebrow">HOW TO READ / 怎么看星骰</span>
            <h3>一句话读懂星骰</h3>
            <p>占星骰子把复杂星盘浓缩成一句直觉句子：<br><strong>「行星（什么能量）」</strong>，以<strong>「星座（什么风格）」</strong>，呈现在<strong>「宫位（哪个生活领域）」</strong>。</p>
            <p class="mt-12">点击左侧按钮投掷三颗骰子，几秒钟就能得到一条灵感线索。</p>
          </div>`}
        </aside>
      </div>
    </div>`;
  }

  /* ---------------------------------------------------------------------
     卡牌仓库（独立收藏抽到的典藏镭射卡牌）
     --------------------------------------------------------------------- */
  function renderVault() {
    const allCards = Storage.getVault();
    const filter = state.vaultFilter || 'all';
    const cards = filter === 'all' ? allCards : allCards.filter((c) => c.rarityTier === filter);
    const countByTier = (tier) => allCards.filter((c) => c.rarityTier === tier).length;

    return `<div class="view">
      ${pageHead({
        eyebrow: 'CARD VAULT / 卡牌仓库',
        title: '你的专属<em>镭射卡牌库</em>',
        description: '珍藏抽到的典藏镭射卡，支持 3D 全息查看、分享与 JSON 备份恢复。',
        badge: `已收藏 ${allCards.length} 张`
      })}

      <section class="panel vault-summary-bar">
        <div class="vault-stats">
          <div><strong>${allCards.length}</strong><span>已藏总数</span></div>
          <div><strong style="color:#ffe39e">${countByTier('UR')}</strong><span>UR 太虚</span></div>
          <div><strong style="color:#f0cf88">${countByTier('SSR')}</strong><span>SSR 天启</span></div>
          <div><strong style="color:#c9b0f5">${countByTier('SR')}</strong><span>SR 紫微</span></div>
          <div><strong style="color:#8cd4e8">${countByTier('R')}</strong><span>R 苍穹</span></div>
        </div>
        <div class="vault-tools">
          <div class="filter-pills" role="group" aria-label="按稀有度筛选">
            ${[['all', '全部'], ['UR', 'UR'], ['SSR', 'SSR'], ['SR', 'SR'], ['R', 'R']].map(([k, label]) => `<button class="filter-pill ${filter === k ? 'is-active' : ''}" type="button" data-vault-filter="${k}">${label}</button>`).join('')}
          </div>
          <button class="btn btn--small" type="button" data-action="export-vault" ${!allCards.length ? 'disabled' : ''}>${icon('save')}导出备份</button>
          <button class="btn btn--small" type="button" data-action="import-vault">${icon('plus')}导入恢复</button>
          <input id="vault-import-input" type="file" accept=".json,application/json" hidden>
          ${allCards.length ? `<button class="btn btn--small btn--quiet" type="button" data-action="clear-vault">${icon('trash')}清空</button>` : ''}
        </div>
      </section>
      ${!safeStorage() ? `<div class="result-alert mb-16">${icon('info')}<span>当前浏览器处于隐私/内存模式，关闭页面后收藏会清空；请点击「导出备份」保存 JSON 文件。迁移微信小程序后将直接绑定微信云数据库永久同步。</span></div>` : ''}

      ${cards.length ? `<div class="vault-grid">
        ${cards.map((item) => {
          const decoded = Share.decode(item.code);
          const model = decoded ? Share.buildModel(decoded, SHARE_DEPS, { question: item.question }) : null;
          const mainCard = model && model.tarot ? model.tarot.main.card : null;
          return `<article class="vault-card holo-surface rarity-${esc(item.rarityKey)}" data-holo data-holo-tilt="9">
            <div class="holo-foil" aria-hidden="true"></div>
            <div class="holo-glare" aria-hidden="true"></div>
            <div class="vault-card__top">
              <span class="vault-card__tier"><b>${esc(item.rarityTier)}</b> ${esc(item.rarityLabel)}</span>
              <span class="vault-card__serial">No.${esc(item.serial)}</span>
            </div>
            <button class="vault-card__preview" type="button" data-vault-open="${esc(item.id)}" aria-label="打开 ${esc(item.title)} 镭射卡片">
              ${mainCard ? tarotFace(mainCard, { reversed: model.tarot.main.reversed }) : `<div class="vault-card__emblem"><span>${esc(item.title.slice(0, 2))}</span><small>${esc(item.diceSummary || item.rarityLabel)}</small></div>`}
            </button>
            <div class="vault-card__info">
              <h4>${esc(item.title)}</h4>
              ${item.relationLabel ? `<span class="chip chip--gold">关系 · ${esc(item.relationLabel)}</span>` : ''}
              ${item.diceSummary ? `<p class="vault-card__dice">${esc(item.diceSummary)}</p>` : ''}
              <p class="vault-card__date">${esc(formatDateTime(item.savedAt).date)}</p>
            </div>
            <div class="vault-card__actions">
              <button class="btn btn--small btn--primary" type="button" data-vault-open="${esc(item.id)}">${icon('sparkle')}查看 / 分享</button>
              <button class="btn btn--small btn--quiet" type="button" data-delete-vault="${esc(item.id)}" aria-label="移出仓库">${icon('trash')}</button>
            </div>
          </article>`;
        }).join('')}
      </div>` : `<section class="panel panel--pad vault-empty">
        <span class="eyebrow">EMPTY VAULT</span>
        <h2>仓库里还没有典藏卡牌</h2>
        <p>去「塔罗七十八牌」亲手抽一张牌、去「星骰占星」掷一次星骰，或在保存「AI 融合报告」时勾选收入仓库，你的每一张专属镭射卡都会永久珍藏在这里。</p>
        <div class="gacha-actions" style="justify-content:center">
          <button class="btn btn--primary" type="button" data-nav="tarot">${icon('tarot')}去抽塔罗牌</button>
          <button class="btn" type="button" data-nav="dice">${icon('dice')}去掷星骰</button>
        </div>
      </section>`}
    </div>`;
  }

  function saveModelToVault(model, extra = {}) {
    if (!model) { showToast('当前没有可入库的卡牌。', 'error'); return false; }
    const rel = model.relationKey
      ? { key: model.relationKey, label: model.relationLabel || getRelationMeta(model.relationKey).label }
      : (state.bazi ? getRelationMeta(state.baziForm.relation) : null);
    const res = Storage.saveToVault({
      code: model.code,
      title: model.title,
      rarityKey: model.rarity.key,
      rarityTier: model.rarity.tier,
      rarityLabel: model.rarity.label,
      serial: model.serial,
      question: state.shareIncludeQuestion ? (model.question || '') : '',
      relationKey: rel && rel.key !== 'self' ? rel.key : '',
      relationLabel: rel && rel.key !== 'self' ? rel.label : '',
      sourceType: extra.sourceType || 'card',
      diceSummary: extra.diceSummary || (model.dice ? model.dice.comboTitle : '')
    });
    if (res.ok) {
      showToast(`已将「${model.rarity.tier} · ${model.title}」收入卡牌仓库！`);
      return true;
    }
    showToast('入库失败，本地存储可能不可用。', 'error');
    return false;
  }

  function openVaultCardModal(id) {
    const item = Storage.getVault().find((c) => c.id === String(id));
    if (!item) return;
    const decoded = Share.decode(item.code);
    const model = decoded ? Share.buildModel(decoded, SHARE_DEPS, {
      question: item.question,
      relationKey: item.relationKey || '',
      relationLabel: item.relationLabel || ''
    }) : null;
    if (!model) {
      showToast('该卡牌记录无法解析。', 'error');
      return;
    }
    state.shareModel = model;
    openModal({
      title: `典藏仓库 · ${model.rarity.tier} ${model.title}`,
      subtitle: `收藏于 ${formatDateTime(item.savedAt).full}${item.relationLabel ? ` · 关系：${item.relationLabel}` : ''}`,
      content: `<div class="gacha-modal">
        ${renderResultCard(model, { flyIn: true, id: 'gacha-card-modal', showQuestion: Boolean(item.question), showRelation: Boolean(item.relationLabel) })}
        ${renderSharePrivacyControl(model)}
      </div>`,
      footer: resultActionsHTML({ inVault: true, showClose: true }),
      narrow: true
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
        eyebrow: 'MBTI / 心理学镜像',
        title: '选定你的 <em>MBTI</em>，照见惯性',
        description: '直接选择或完成 4 题直觉快测，作为独立镜像或融入融合报告。',
        badge: selected ? `已选 ${selected.code}` : '16 型人格'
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
              <button class="btn btn--small btn--primary" type="button" data-action="generate-module-report" data-module="mbti">${icon('report')}生成 MBTI 专属报告</button>
              <button class="btn btn--small" type="button" data-action="open-result-card" data-scope="mbti">${icon('sparkle')}生成镭射卡片</button>
              <button class="btn btn--small" type="button" data-nav="report">加入融合报告 ${icon('arrow')}</button>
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
  const SHARE_DEPS = { Tarot, Yijing, Bazi, MBTI, AstroDice };

  function currentQuestionText(preferredScope = 'all') {
    const tarotQ = state.tarotQuestion || (state.tarot && state.tarot.question) || '';
    const yijingQ = state.yijingQuestion || '';
    const diceQ = state.diceQuestion || (state.dice && state.dice.question) || '';
    const draftQ = state.reportDraft.question || '';
    const reportQ = (state.report && state.report.question) || '';
    let chosen = '';
    if (preferredScope === 'tarot') chosen = tarotQ || draftQ || reportQ;
    else if (preferredScope === 'yijing') chosen = yijingQ || draftQ || reportQ;
    else if (preferredScope === 'dice') chosen = diceQ || draftQ || reportQ;
    else chosen = draftQ || tarotQ || yijingQ || diceQ || reportQ || state.shareQuestion || '';
    return Share.sanitizeQuestion(chosen);
  }

  function currentRelationInfo() {
    const meta = getRelationMeta(state.baziForm.relation);
    return meta && meta.key !== 'self' ? meta : null;
  }

  function buildSessionModel(scope = 'all') {
    if (!Share) return null;
    const session = scope === 'tarot'
      ? { tarot: state.tarot }
      : scope === 'yijing'
        ? { yijing: state.yijing }
        : scope === 'bazi'
          ? { bazi: state.bazi }
          : scope === 'mbti'
            ? { mbti: state.mbti }
            : scope === 'dice'
              ? { dice: state.dice }
              : { tarot: state.tarot, yijing: state.yijing, bazi: state.bazi, mbti: state.mbti, dice: state.dice };
    const payload = Share.fromSession(session);
    const q = currentQuestionText(scope);
    const rel = currentRelationInfo();
    return Share.buildModel(payload, SHARE_DEPS, {
      question: q,
      relationKey: rel ? rel.key : '',
      relationLabel: rel ? rel.label : ''
    });
  }

  function shareUrlFor(model, includeQuestion = false, includeRelation = false) {
    return Share.buildUrl(model.payload, location.href, {
      includeQuestion,
      question: includeQuestion ? (model.question || currentQuestionText()) : '',
      includeRelation,
      relationKey: includeRelation ? (model.relationKey || (currentRelationInfo() ? currentRelationInfo().key : '')) : ''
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
    const showRelation = Boolean(opts.showRelation && model.relationLabel);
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
    } else if (model.dice) {
      art = `<div class="gacha-emblem"><span class="gacha-emblem__sym">${esc(model.dice.planet.symbol)}</span><small>${esc(model.dice.sign.name)} · ${esc(model.dice.house.name)}</small></div>`;
    } else if (model.bazi) {
      art = `<div class="gacha-emblem"><span class="gacha-emblem__sym">${esc(model.bazi.stem)}</span><small>${esc(model.bazi.element)}日主</small></div>`;
    }

    const mirrors = [];
    if (t) mirrors.push(`<div><span>塔罗</span><b>${esc(t.cards.length === 3 ? t.cards.map((c) => c.card.name).join('·') : `${t.main.card.name}${t.main.orientationLabel}`)}</b></div>`);
    if (model.yijing) mirrors.push(`<div><span>周易</span><b>${esc(model.yijing.primary.fullName)}${model.yijing.changed ? ` → ${esc(model.yijing.changed.name)}` : ''}</b></div>`);
    if (model.mbti) mirrors.push(`<div><span>MBTI</span><b>${esc(model.mbti.code)} · ${esc(model.mbti.name)}</b></div>`);
    if (model.dice) mirrors.push(`<div><span>星骰</span><b>${esc(model.dice.planet.name)}·${esc(model.dice.sign.name)}·${model.dice.house.id}宫</b></div>`);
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
        ${showRelation ? `<div class="holo-unified__relation"><span>关系 ·</span>${esc(model.relationLabel)}</div>` : ''}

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
    const relLabel = model.relationLabel || (currentRelationInfo() ? currentRelationInfo().label : '');
    return `<div class="share-privacy-box">
      <div class="share-privacy-box__badge">${icon('shield')}<span>隐私自动保护：分享链接自动剥离出生年月日、具体时刻、完整四柱与个人记忆，仅保留牌面/卦象/MBTI/星骰/日主属性。</span></div>
      ${q ? `<label class="share-toggle">
        <input type="checkbox" data-action="toggle-share-question" ${state.shareIncludeQuestion ? 'checked' : ''}>
        <span>在卡牌与分享链接中显示我的提问（默认隐藏）</span>
      </label>` : ''}
      ${relLabel ? `<label class="share-toggle">
        <input type="checkbox" data-action="toggle-share-relation" ${state.shareIncludeRelation ? 'checked' : ''}>
        <span>在卡牌与分享链接中显示测试人关系：${esc(relLabel)}（默认隐藏）</span>
      </label>` : ''}
      <p class="share-privacy-box__preview">${[
        q ? (state.shareIncludeQuestion ? `已公开提问：「${esc(q)}」` : '提问已隐藏') : '',
        relLabel ? (state.shareIncludeRelation ? `已展示关系：${esc(relLabel)}` : '测试人关系已隐藏') : ''
      ].filter(Boolean).join(' · ') || '当前为纯净抽卡牌面，不含任何私人信息。'}</p>
    </div>`;
  }

  function resultActionsHTML(opts = {}) {
    return `<div class="gacha-actions">
      <button class="btn btn--small btn--primary" type="button" data-action="share-card-direct">${icon('share')}直接分享卡片</button>
      ${opts.inVault ? '' : `<button class="btn btn--small" type="button" data-action="save-card-to-vault">${icon('vault')}收入卡牌仓库</button>`}
      <button class="btn btn--small" type="button" data-action="copy-result-link">${icon('copy')}复制分享链接</button>
      <button class="btn btn--small" type="button" data-action="save-result-image">${icon('save')}保存高清卡片</button>
      ${opts.showClose ? `<button class="btn btn--small btn--quiet" type="button" data-modal-close>收起</button>` : ''}
    </div>`;
  }

  function renderReportResultStage(report) {
    if (!state.tarot && !state.yijing && !state.mbti && !state.dice && !state.bazi) return '';
    const scope = (report && report.scope) || 'all';
    const model = buildSessionModel(scope) || buildSessionModel('all');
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
      <div class="gacha-stage__card">${renderResultCard(model, { flyIn: true, interactive: true, showQuestion: state.shareIncludeQuestion, showRelation: state.shareIncludeRelation })}</div>
    </section>`;
  }

  function openResultCardModal(scope) {
    const model = buildSessionModel(scope);
    if (!model || (!model.tarot && !model.yijing && !model.mbti && !model.bazi && !model.dice)) {
      showToast('请先完成抽牌、起卦、排盘、MBTI 或星骰中的任意一项。', 'error');
      return;
    }
    state.shareModel = model;
    openModal({
      title: `抽卡牌面 · ${model.rarity.tier} ${model.rarity.label}`,
      subtitle: model.rarity.note,
      content: `<div class="gacha-modal">
        ${renderResultCard(model, { animate: true, id: 'gacha-card-modal', showQuestion: state.shareIncludeQuestion, showRelation: state.shareIncludeRelation })}
        ${renderSharePrivacyControl(model)}
      </div>`,
      footer: resultActionsHTML({ showClose: true }),
      narrow: true
    });
  }

  function renderSharePage() {
    const { code, question, relationKey, relationLabel } = Share ? Share.parseHash(location.hash) : { code: '', question: '', relationKey: '', relationLabel: '' };
    const payload = Share ? Share.decode(code) : null;
    const model = payload ? Share.buildModel(payload, SHARE_DEPS, { question, relationKey, relationLabel }) : null;
    if (!model) {
      return `<div class="view"><section class="panel panel--pad share-invalid">
        <span class="eyebrow">SHARED DRAW</span>
        <h1>这个分享链接无法识别</h1>
        <p>链接可能被截断或参数不完整。你可以亲自抽一张属于自己的牌。</p>
        <button class="btn btn--primary mt-16" type="button" data-nav="tarot">${icon('shuffle')}我也抽一张</button>
      </section></div>`;
    }
    state.shareModel = model;
    return `<div class="view share-page">
      <section class="gacha-stage gacha-stage--shared">
        <div class="gacha-stage__copy">
          <span class="eyebrow">A FRIEND'S DRAW / 好友分享的抽卡</span>
          <h2>TA 抽到了<em>${esc(model.rarity.tier)} · ${esc(model.rarity.label)}</em></h2>
          ${model.relationLabel ? `<p class="share-question-banner"><span>关系视角：</span>${esc(model.relationLabel)}</p>` : ''}
          ${model.question ? `<p class="share-question-banner"><span>TA 的提问：</span>「${esc(model.question)}」</p>` : ''}
          <p>${esc(model.rarity.note)}</p>
          ${model.tarot ? `<div class="share-meanings">${model.tarot.cards.map((c) => `<p><strong>${esc(c.positionLabel)} · ${esc(c.card.name)}${esc(c.orientationLabel)}：</strong>${esc(c.meaning)}</p>`).join('')}</div>` : ''}
          ${model.yijing ? `<p class="share-hex"><strong>${unicodeHex(model.yijing.primary.id)} ${esc(model.yijing.primary.fullName)}：</strong>${esc(model.yijing.primary.advice || model.yijing.primary.summary || '')}</p>` : ''}
          ${model.mbti ? `<p class="share-hex"><strong>MBTI · ${esc(model.mbti.code)} ${esc(model.mbti.name)}：</strong>${esc(model.mbti.summary)}</p>` : ''}
          ${model.dice ? `<p class="share-hex"><strong>星骰 · ${esc(model.dice.comboTitle)}：</strong>${esc(model.dice.advice)}</p>` : ''}
          <div class="gacha-actions">
            <button class="btn btn--small btn--primary" type="button" data-nav="tarot">${icon('shuffle')}我也抽一张</button>
            <button class="btn btn--small" type="button" data-action="save-result-image">${icon('save')}保存这张牌面</button>
          </div>
          <p class="gacha-stage__privacy">${icon('shield')}<span>此分享已自动剥离出生日期等私人信息，由你设备本地数据还原，仅作文化反思与体验。</span></p>
        </div>
        <div class="gacha-stage__card">${renderResultCard(model, { animate: true, interactive: true, sealed: !state.shareRevealed, showQuestion: Boolean(model.question), showRelation: Boolean(model.relationLabel) })}</div>
      </section>
    </div>`;
  }

  async function shareResultLink() {
    const model = state.shareModel;
    if (!model) return;
    const url = shareUrlFor(model, state.shareIncludeQuestion, state.shareIncludeRelation);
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
    const url = shareUrlFor(model, state.shareIncludeQuestion, state.shareIncludeRelation);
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

  function renderResultCanvas(model, includeQuestion = false, includeRelation = false) {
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

    // 可选提问 & 关系胶囊
    let artShift = 0;
    const topPills = [];
    if (includeRelation && model.relationLabel) topPills.push(`关系 · ${model.relationLabel}`);
    if (includeQuestion && model.question) topPills.push(`问 · ${model.question}`);
    if (topPills.length) {
      roundRect(ctx, P + 40, 114, W - (P + 40) * 2, 54, 27);
      ctx.fillStyle = 'rgba(10, 8, 24, 0.64)';
      ctx.fill();
      ctx.strokeStyle = `${pal.sky}66`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8f0e2';
      ctx.font = `23px ${sans}`;
      wrapText(ctx, topPills.join('   |   '), W / 2, 141, W - 180, 30, 1);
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
    } else if (model.dice) {
      ctx.textAlign = 'center'; ctx.fillStyle = pal.glow; ctx.font = `200px ${serif}`;
      ctx.fillText(model.dice.planet.symbol, W / 2, 390 + artShift);
      ctx.font = `bold 36px ${sans}`;
      ctx.fillText(`${model.dice.sign.name} · ${model.dice.house.name}`, W / 2, 530 + artShift);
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
    if (model.dice) mirrors.push(['星骰', `${model.dice.planet.name}·${model.dice.house.id}宫`]);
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
    const canvas = renderResultCanvas(model, state.shareIncludeQuestion, state.shareIncludeRelation);
    const filename = `xuanjing25-holo-${model.rarity.tier.toLowerCase()}-${model.serial}.png`;
    const shareText = Share.buildShareText(model, state.shareIncludeQuestion);
    const shareUrl = shareUrlFor(model, state.shareIncludeQuestion, state.shareIncludeRelation);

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
      footer: `<button class="btn btn--small btn--quiet" type="button" data-modal-close>收起</button><button class="btn btn--small" type="button" data-action="copy-result-link">${icon('copy')}复制分享链接</button><a class="btn btn--small btn--primary" href="${dataUrl}" download="${esc(filename)}">${icon('save')}下载镭射卡片</a>`,
      narrow: true
    });
  }

  function saveResultImage() {
    const model = state.shareModel;
    if (!model) return;
    const incQ = state.route === 'share' ? Boolean(model.question) : state.shareIncludeQuestion;
    const incR = state.route === 'share' ? Boolean(model.relationLabel) : state.shareIncludeRelation;
    let dataUrl = '';
    try { dataUrl = renderResultCanvas(model, incQ, incR).toDataURL('image/png'); } catch (err) { console.error(err); }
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
    const carriedQuestion = state.reportDraft.question || state.tarotQuestion || state.yijingQuestion || state.diceQuestion || '';
    return {
      style: state.reportDraft.style || (prefs && prefs.style) || 'rational',
      length: state.reportDraft.length || (prefs && prefs.length) || 'standard',
      question: carriedQuestion
    };
  }

  function sourceStatus() {
    const rel = currentRelationInfo();
    return [
      {
        key: 'bazi', label: '生辰八字', icon: 'bazi',
        ready: Boolean(state.bazi), sample: state.baziSample,
        summary: state.bazi ? `${state.bazi.display.ganzhi}${rel ? ` · 关系：${rel.label}` : ''}` : '尚未生成四柱',
        nav: 'bazi'
      },
      {
        key: 'yijing', label: '周易卦象', icon: 'yijing',
        ready: Boolean(state.yijing), sample: state.yijingSample,
        summary: state.yijing ? `本卦 ${state.yijing.primary.name}${state.yijing.changed ? ` · 变卦 ${state.yijing.changed.name}` : ' · 静卦'}` : '尚未抽签起卦',
        nav: 'yijing'
      },
      {
        key: 'tarot', label: '塔罗牌阵', icon: 'tarot',
        ready: Boolean(state.tarot), sample: state.tarotSample,
        summary: state.tarot ? `${state.tarot.spreadLabel} · ${state.tarot.cards.map((c) => c.name).join(' / ')}` : '尚未抽牌',
        nav: 'tarot'
      },
      {
        key: 'mbti', label: 'MBTI 人格', icon: 'mbti',
        ready: Boolean(state.mbti), sample: state.mbtiSample,
        summary: state.mbti ? `${state.mbti.code} · ${state.mbti.name}（${state.mbti.groupName}）` : '尚未选择人格镜像',
        nav: 'mbti'
      },
      {
        key: 'dice', label: '星骰占星', icon: 'dice',
        ready: Boolean(state.dice), sample: state.diceSample,
        summary: state.dice ? state.dice.comboTitle : '尚未投掷星骰',
        nav: 'dice'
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
    const readyCount = status.filter((s) => s.ready).length;
    const anyReady = readyCount > 0;
    const orbitLabels = { bazi: '八字', yijing: '周易', tarot: '塔罗', mbti: 'MBTI', dice: '星骰' };
    return `<div class="view">
      ${pageHead({
        eyebrow: 'AI FUSION REPORT / AI 融合报告',
        title: 'AI 融合报告<em>工作台</em>',
        description: '围绕你的问题整理已测素材，形成反思角度、值得追问的问题和一个可尝试的小行动。',
        badge: `已就绪 ${readyCount} / 5 项`
      })}
      <div class="report-builder">
        <section class="panel report-form">
          <span class="eyebrow">COMPOSITION DESK</span>
          <h2>你带来的问题</h2>
          <form id="report-form" novalidate>
            <div class="field question-box">
              <label for="report-question">想把什么问题放进视角中观察？ <span id="question-count">${defaults.question.length} / 1000</span></label>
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

            <div class="section-label"><span class="section-label__num">已测视角 / SOURCES</span><span class="tiny-caps">已纳入 ${readyCount} / 5 项</span></div>
            <div class="source-stack">
              ${status.map((s) => `<div class="source-row ${s.ready ? 'is-ready' : ''}">
                <span class="source-row__icon">${s.ready ? icon('check') : icon(s.icon)}</span>
                <span class="source-row__main"><strong>${esc(s.label)} ${s.sample ? '<span class="badge badge--warn" style="margin-left:5px">示例</span>' : ''}</strong><span>${esc(s.summary)}</span></span>
                <span class="source-row__action">${s.ready ? `<span class="badge badge--live">就绪</span>` : `<button class="text-button" type="button" data-nav="${s.nav}">去测算 ${icon('arrow')}</button>`}</span>
              </div>`).join('')}
            </div>

            <div class="report-options">
              <div><h4>解读风格</h4><div class="option-grid">
                ${[['rational', '理性分析', '结构 / 边界'], ['gentle', '温柔陪伴', '承接 / 感受'], ['direct', '直白行动', '重点 / 下一步']].map(([key, label, desc]) => `<label class="option-card">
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
              <p>${prefs ? `已读取阅读偏好：${esc(Memory.summarize().text)}。` : '未读取个人记忆，使用当前所选风格与长度。'} ${!prefs ? `<a href="#/memory" data-nav="memory">去设置</a>` : ''}</p>
            </div>
            <div id="report-errors" class="form-errors"></div>
            <button class="btn btn--primary btn--block btn--lg" type="submit" ${!anyReady ? 'disabled' : ''}>${icon('report')}${anyReady ? `生成报告（纳入 ${readyCount} 项视角）` : '请先完成至少 1 项测算'}</button>
            <div class="form-panel__foot" style="margin-top:12px">
              <button class="text-button text-button--muted" type="button" data-action="load-sample-sources">${icon('sparkle')}一键载入 5 项全套示例数据</button>
              <span class="tiny-caps">SIMULATED AI</span>
            </div>
          </form>
        </section>

        <aside class="panel compose-panel">
          <div class="compose-panel__head"><div><span class="eyebrow">FIVE MIRRORS</span><h3>五重镜像 · 合参</h3></div><span class="badge">${readyCount} / 5</span></div>
          <div class="compose-orbit compose-orbit--five">
            <span class="compose-orbit__ring"></span><span class="compose-orbit__ring"></span><span class="compose-orbit__ring"></span>
            <span class="compose-orbit__center">合</span>
            ${status.map((s, i) => `<span class="compose-node compose-node--p${i + 1} ${s.ready ? 'is-ready' : ''}">${icon(s.icon)}<span>${orbitLabels[s.key] || s.label}</span></span>`).join('')}
          </div>
          <p class="compose-panel__caption">单测一项即出专属报告；多项同测自动并置异同、给出综合反思与可执行建议。<strong style="color:var(--paper)">不是预测，而是并置阅读。</strong></p>
          <div class="compose-panel__engine">
            <span class="engine-note">${icon('shield')}${esc(AIReport.getEngineInfo().label)} · 本地规则</span>
            <span class="badge badge--muted">LOCAL</span>
          </div>
        </aside>
      </div>
    </div>`;
  }

  function renderReportView(report) {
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
      ${renderReportResultStage(report)}
      ${renderReportDocument(report)}
    </div>`;
  }

  function renderReportMaterials(report) {
    if (!report || !report.sources) return '';
    const entries = Object.values(report.sources).filter(Boolean);
    if (!entries.length) return '';
    return `<section class="report-materials" aria-label="本次素材">
      <div class="report-materials__head">
        <div>
          <span class="eyebrow">01 / MATERIALS</span>
          <h2>本次素材</h2>
        </div>
        <span class="badge">象征反思素材 · 非确定预测</span>
      </div>
      <div class="report-materials__grid">
        ${entries.map((item) => `<div class="report-material-item">
          <span class="report-material-item__label">${esc(item.label || '')}</span>
          <strong class="report-material-item__val">${esc(item.summary || '')}</strong>
        </div>`).join('')}
      </div>
    </section>`;
  }

  function renderReportDocument(report) {
    const dt = formatDateTime(report.createdAt);
    const sourceCount = report.sources ? Object.values(report.sources).filter(Boolean).length : 0;
    const actions = Array.isArray(report.actions) ? report.actions : [];
    const primaryAction = actions[0] || null;
    const extraActions = actions.slice(1);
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
          <div class="report-meta-item"><span>SOURCES</span><strong>${sourceCount} 项探索素材</strong></div>
          <div class="report-meta-item"><span>ENGINE</span><strong>${esc(report.engineLabel || '本地模拟 AI')}</strong></div>
        </div>
        ${report.isSample ? `<div class="compare-extra" style="margin-top:16px">本报告包含一套明确标注的示例数据，仅用于展示完整流程。示例结果不代表任何真实个人的排盘、起卦或抽牌。</div>` : ''}
      </header>

      ${renderReportMaterials(report)}

      <section class="report-opening">
        <span class="eyebrow">${esc((report.opening && report.opening.eyebrow) || 'SYMBOLIC MIRROR')}</span>
        ${(report.opening && report.opening.paragraphs ? report.opening.paragraphs : []).map((p) => `<p>${esc(p)}</p>`).join('')}
        ${report.opening && report.opening.chips && report.opening.chips.length ? `<div class="chip-row">${chipHTML(report.opening.chips)}</div>` : ''}
      </section>

      ${(report.sections || []).map((section) => `<section class="report-section">
        <div class="report-section__marker">
          <span class="report-section__index">${esc(section.index || '')}</span>
          <h2>${esc(section.title)}</h2>
          <span class="eyebrow">SYMBOLIC PERSPECTIVE · 象征反思</span>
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
        <h2 style="font-family:var(--font-serif);font-size:28px;font-weight:400;margin-top:6px">值得追问的问题</h2>
        <p class="report-reflection__intro">${esc(report.reflectionIntro || '把解释放下之后，把注意力放回你自己的真实处境。')}</p>
        <div class="reflection-list">
          ${(report.reflection || []).map((q) => `<div class="reflection-item"><p>${esc(q)}</p></div>`).join('')}
        </div>
      </section>

      <section class="report-actions">
        <span class="eyebrow">ONE SMALL STEP / 可自行决定是否尝试</span>
        <h2 style="font-family:var(--font-serif);font-size:28px;font-weight:400;margin-top:6px">一个小行动</h2>
        ${primaryAction ? `<article class="primary-action-card">
          <div class="primary-action-card__top">
            <span class="badge badge--live">优先尝试</span>
            <span class="action-card__time">${esc(primaryAction.timeframe || '接下来 48 小时')}</span>
          </div>
          <h4>${esc(primaryAction.title)}</h4>
          <p>${esc(primaryAction.body)}</p>
          <small>来源：${esc(primaryAction.source || '综合反思')} · 你可以自行决定是否尝试这一步</small>
        </article>` : ''}
        ${extraActions.length ? `<details class="more-actions mt-16">
          <summary>查看更多备选行动（${extraActions.length} 项） <span>${icon('chevron')}</span></summary>
          <div class="action-grid mt-12">
            ${extraActions.map((a, i) => `<article class="action-card">
              <div class="action-card__top"><span class="action-card__num">0${i + 2}</span><span class="action-card__time">${esc(a.timeframe || '')}</span></div>
              <h4>${esc(a.title)}</h4><p>${esc(a.body)}</p><small>${esc(a.source || '综合反思')}</small>
            </article>`).join('')}
          </div>
        </details>` : ''}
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
    if (!compare || !compare.intro) return '';
    const columns = Array.isArray(compare.columns) && compare.columns.length
      ? compare.columns
      : [{ key: 'bazi', label: '八字' }, { key: 'yijing', label: '周易' }, { key: 'tarot', label: '塔罗' }];
    const axesRows = (compare.axes || []).filter((a) => a && a.lens);
    return `<section class="report-compare">
      <div class="report-compare__head"><div><span class="eyebrow">DIALOGUE / 交集与分歧</span><h2>不同视角的交集与分歧</h2></div><span class="badge">NO SYNTHETIC SCORE</span></div>
      <p class="report-compare__intro">${esc(compare.intro || '')}</p>
      ${compare.sharedLabels && compare.sharedLabels.length ? `<div class="chip-row mt-16">${compare.sharedLabels.map((l) => `<span class="chip chip--gold">${esc(l)}</span>`).join('')}</div>` : ''}
      <div class="compare-cards">
        ${(compare.differences || []).map((d) => `<article class="compare-card"><h4>${esc(d.title)}</h4><p>${esc(d.text)}</p></article>`).join('')}
      </div>
      ${axesRows.length ? `<div class="axis-table-wrap"><table class="axis-table"><thead><tr><th>比较轴</th>${columns.map((c) => `<th>${esc(c.label)}</th>`).join('')}</tr></thead><tbody>
        ${axesRows.map((a) => `<tr><td>${esc(a.lens)}</td>${columns.map((c) => `<td>${esc(a[c.key] || '—')}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>` : ''}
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
    const srcItems = report.sources ? Object.values(report.sources).filter(Boolean) : [];
    if (srcItems.length) {
      lines.push('【本次素材】');
      srcItems.forEach((s) => lines.push(`- ${s.label}：${s.summary}`));
      lines.push('');
    }
    (report.opening && report.opening.paragraphs || []).forEach((p) => { lines.push(p); lines.push(''); });
    (report.sections || []).forEach((section) => {
      lines.push(`【${section.title}】`);
      (section.paragraphs || []).forEach((p) => lines.push(p));
      lines.push('');
    });
    if (report.compare && report.compare.intro) {
      lines.push('【不同视角的交集与分歧】');
      lines.push(report.compare.intro || '');
      (report.compare.differences || []).forEach((d) => lines.push(`${d.title}：${d.text}`));
      lines.push('');
    }
    lines.push('【值得追问的问题】');
    (report.reflection || []).forEach((q, i) => lines.push(`${i + 1}. ${q}`));
    lines.push('');
    lines.push('【一个小行动】');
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
          <span class="toggle-copy"><strong>同时将本次抽到的镭射卡牌收入「卡牌仓库」</strong><small>默认开启。卡牌独立珍藏在仓库中，随时可 3D 把玩与直接分享，不含生日隐私。</small></span>
          <span class="switch"><input id="save-to-vault" name="saveToVault" type="checkbox" value="1" checked><span class="switch__track"></span></span>
        </label>
        <label class="toggle-row">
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
    const saveVaultCheck = document.getElementById('save-to-vault');
    let vaulted = false;
    if (saveVaultCheck && saveVaultCheck.checked) {
      const model = state.shareModel || buildSessionModel(report.scope || 'all');
      if (model) {
        vaulted = saveModelToVault(model, { sourceType: 'report' });
      }
    }
    state.reportSaved = true;
    closeModal(false);
    showToast(vaulted ? '报告已保存至历史，镭射卡牌已同步收入「卡牌仓库」！' : '报告已保存到本地历史。');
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
        eyebrow: 'LOCAL MEMORY / 个人记忆',
        title: '让下一次阅读，<em>更贴近你</em>',
        description: '仅保存你主动确认的解读风格、长度与主题偏好，不含出生信息与私人问题。',
        badge: m.consent ? '已授权读取' : '未授权读取'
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
          <div class="storage-meter"><span class="storage-meter__bar"><span class="storage-meter__fill" style="--usage:${Math.min(100, Math.max(2, (usage.kb / 1024) * 100))}%"></span></span><span>${usage.historyCount} 份报告 · ${usage.vaultCount} 张卡牌</span></div>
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
        eyebrow: 'LOCAL ARCHIVE / 历史报告',
        title: '把走过的<em>分岔路</em>留在这里',
        description: '仅保存你确认写入本地的报告，按时间倒序排列，与个人记忆分开管理。',
        badge: `${history.length} 份报告`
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
          const sourceNames = { bazi: '八字', yijing: '周易', tarot: '塔罗', mbti: 'MBTI', dice: '星骰' };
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
        <p>玄境 25 是一个本地文化与心理探索原型。它将五种来自不同传统的视角并置，用于文化展示与自我反思，不声称它们经过科学验证，也不提供确定性预测。</p>
        <div class="sources-list">
          <div class="source-item"><span class="source-item__num">壹</span><div><h4>八字 · 本地计算模块</h4><p>公历输入、固定时区偏移；年柱以立春为界，月柱以节气为界，日柱按儒略日推算，时柱按五鼠遁。出生时间可选：未提供时只计算可确定的柱，绝不默认补全 00:00 或 12:00。</p></div></div>
          <div class="source-item"><span class="source-item__num">贰</span><div><h4>周易 · 经典文本参考本</h4><p>六十四卦的卦辞、爻辞与《象》文据公开电子整理本辑录，未经逐字校勘。支持自选灵签与三枚铜钱六爻起卦，老阴老阳为动爻。</p></div></div>
          <div class="source-item"><span class="source-item__num">叁</span><div><h4>塔罗 · 78 牌象征传统</h4><p>牌名、牌组结构与基础牌义参考 Tarotoo 开放数据集（MIT License）；中文阐释与卡面视觉为玄境 25 原创或改编。</p></div></div>
          <div class="source-item"><span class="source-item__num">肆</span><div><h4>MBTI 与星骰 · 心理与现代占星镜像</h4><p>MBTI 十六型人格与 4 题直觉快测用于观察日常认知偏好；星骰（行星 × 星座 × 宫位）用于轻量灵感投射与自我觉察。</p></div></div>
          <div class="source-item"><span class="source-item__num">伍</span><div><h4>AI 报告 · 本地模拟</h4><p>当前版本由本地规则与模板生成，不调用外部大模型。DeepSeek 接口以安全代理方式预留，前端不保存 API Key。</p></div></div>
        </div>
        <h3>阅读边界</h3>
        <ul>
          <li>八字是节律与结构模型，不是人格定论。</li>
          <li>周易是变化与行动模型，不是结果保证；经典文本标注为未经逐字校勘的参考本。</li>
          <li>塔罗与星骰是象征与直觉投射模型，不是事实核查或确定预言。</li>
          <li>MBTI 用于观察日常信息与决策偏好，不限定能力或成长方向。</li>
          <li>不同文化与心理体系不能被合成一个「科学预测分数」。</li>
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
        <p>玄境 25 是一次关于「如何在数字产品中并置东方智慧、西方象征与现代心理镜像」的设计实验。它把八字、周易、塔罗、MBTI 与星骰作为五面独立的镜子，而不是一套混合的算命公式。</p>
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
    state.baziForm = Object.assign({}, state.baziForm, {
      date: '1996-08-18', hour: '09', minute: '30', timezone: '8', rule: 'zi00'
    });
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

    const relationNote = String(data.get('relationNote') != null ? data.get('relationNote') : (state.baziForm.relationNote || '')).trim().slice(0, 20);

    state.baziForm = {
      date,
      hour,
      minute,
      timezone: String(timezone),
      rule,
      relation: state.baziForm.relation || 'self',
      relationNote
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

  function handleShuffleTarotDeck() {
    state.tarotDeckOrder = Tarot.shuffle(Tarot.all().map((c) => c.id), Math.random);
    state.tarotPicked = [];
    state.tarot = null;
    state.tarotSample = false;
    state.tarotDeckOpen = true;
    renderCurrent({ preserveScroll: true });
    showToast('78 张塔罗牌已重新洗牌展开，请亲手点选。', 'info');
  }

  function handlePickTarotCard(cardId) {
    const id = Number(cardId);
    const spread = Tarot.SPREADS[state.tarotSpread] || Tarot.SPREADS.three;
    if (state.tarotPicked.includes(id)) return;
    if (state.tarot && state.tarotPicked.length >= spread.count) {
      // 用户重新开始挑牌
      state.tarotPicked = [];
      state.tarot = null;
    }
    state.tarotPicked.push(id);
    if (state.tarotPicked.length >= spread.count) {
      invalidateReportForNewSources();
      state.tarot = buildTarotDrawFromPicks(state.tarotPicked.slice(0, spread.count), state.tarotSpread);
      state.tarotSample = false;
      state.tarotDeckOpen = false;
      state.tarotRevealing = true;
      renderCurrent({ preserveScroll: true });
      revealDrawnCards();
      showToast(`你亲手抽定了${spread.label}！牌背已自动收起，点击牌面可看详义。`);
    } else {
      const nextPos = spread.positions[state.tarotPicked.length];
      renderCurrent({ preserveScroll: true });
      showToast(`已选第 ${state.tarotPicked.length} 张，请继续选择「${nextPos ? nextPos.label : '下一张'}」。`, 'info');
    }
  }

  function handleShakeLots() {
    if (state.yijingDrawing) return;
    state.yijingDrawing = true;
    state.yijingPickedLot = null;
    renderCurrent({ preserveScroll: true });
    if (state.yijingTimer) clearTimeout(state.yijingTimer);
    state.yijingTimer = setTimeout(() => {
      state.yijingLots = shuffleList(Array.from({ length: 64 }, (_, i) => i + 1)).slice(0, 18);
      state.yijingDrawing = false;
      renderCurrent({ preserveScroll: true });
      showToast('灵签已摇匀，请亲手点选一支有感应的签。', 'info');
    }, 650);
  }

  function handlePickLot(idx) {
    if (state.yijingDrawing) return;
    const lotIndex = Number(idx);
    const chosenHexId = state.yijingLots[lotIndex];
    state.yijingPickedLot = lotIndex;
    state.yijingDrawing = true;
    renderCurrent({ preserveScroll: true });
    if (state.yijingTimer) clearTimeout(state.yijingTimer);
    state.yijingTimer = setTimeout(() => {
      invalidateReportForNewSources();
      state.yijing = Yijing.castFromPrimaryId ? Yijing.castFromPrimaryId(chosenHexId, Math.random) : Yijing.cast(Math.random);
      state.yijingSample = false;
      state.yijingDrawing = false;
      renderCurrent({ preserveScroll: true });
      showToast(`你抽中了第 ${state.yijing.primary.id} 卦「${state.yijing.primary.fullName}」！`);
    }, 550);
  }

  function handleRollDice() {
    if (state.diceRolling || !AstroDice) return;
    state.diceRolling = true;
    renderCurrent({ preserveScroll: true });
    if (state.diceTimer) clearTimeout(state.diceTimer);
    state.diceTimer = setTimeout(() => {
      invalidateReportForNewSources();
      state.dice = AstroDice.roll(Math.random, { topic: state.diceTopic, question: state.diceQuestion });
      state.diceSample = false;
      state.diceRolling = false;
      renderCurrent({ preserveScroll: true });
      showToast(`星骰落定：${state.dice.comboTitle}`);
    }, 750);
  }

  async function clearVault() {
    const ok = await confirmAction({
      title: '清空卡牌仓库？',
      message: '所有已收藏的典藏镭射卡将被永久移除，历史报告不受影响。',
      confirmLabel: '清空仓库'
    });
    if (!ok) return;
    Storage.clearVault();
    showToast('卡牌仓库已清空。');
    renderCurrent({ preserveScroll: true });
  }

  function handleDrawTarot() {
    if (state.tarotDrawing) return;
    state.tarotDrawing = true;
    renderCurrent({ preserveScroll: true });
    if (state.tarotTimer) clearTimeout(state.tarotTimer);
    state.tarotTimer = setTimeout(() => {
      invalidateReportForNewSources();
      state.tarot = Tarot.drawSpread(state.tarotSpread, Math.random);
      state.tarot.question = state.tarotQuestion.trim().slice(0, 160);
      state.tarotPicked = state.tarot.cards.map((c) => c.cardId);
      state.tarotSample = false;
      state.tarotDeckOpen = false;
      state.tarotDrawing = false;
      state.tarotRevealing = true;
      renderCurrent({ preserveScroll: true });
      revealDrawnCards();
      showToast('牌阵已落定。牌背已自动收起，点击任意牌面查看完整牌义。');
    }, 900);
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
    if (!state.dice && AstroDice) {
      state.dice = AstroDice.roll(rng, { topic: 'crush', question: '这段关系下一步会如何展开？' });
      state.diceSample = true;
    }
    if (state.baziForm.relation === 'self') {
      state.baziForm.relation = 'crush';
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

  async function handleModuleReport(moduleKey) {
    const rel = currentRelationInfo();
    const map = {
      bazi: { ready: Boolean(state.bazi), label: '生辰八字', ctx: { bazi: state.bazi, relation: rel } },
      yijing: { ready: Boolean(state.yijing), label: '周易卦象', ctx: { yijing: state.yijing, relation: rel } },
      tarot: { ready: Boolean(state.tarot), label: '塔罗牌阵', ctx: { tarot: state.tarot, relation: rel } },
      mbti: { ready: Boolean(state.mbti), label: 'MBTI 人格', ctx: { mbti: state.mbti, relation: rel } },
      dice: { ready: Boolean(state.dice), label: '星骰占星', ctx: { dice: state.dice, relation: rel } }
    };
    const item = map[moduleKey];
    if (!item || !item.ready) {
      showToast('请先完成该模块的测算，再生成专属报告。', 'error');
      return;
    }
    const defaults = reportDefaults();
    const preferences = Memory.getAuthorized();
    if (preferences) preferences.authorized = true;
    const question = currentQuestionText(moduleKey) || `关于本次「${item.label}」的结果，我此刻最值得看见什么？`;
    const report = await AIReport.generate(Object.assign({
      scope: moduleKey,
      question,
      preferences,
      options: { style: defaults.style, length: defaults.length }
    }, item.ctx));
    if (!report || !report.ok) {
      showToast((report && report.errors && report.errors[0]) || '专属报告生成失败。', 'error');
      return;
    }
    report.isSample = Boolean(
      (moduleKey === 'bazi' && state.baziSample) ||
      (moduleKey === 'yijing' && state.yijingSample) ||
      (moduleKey === 'tarot' && state.tarotSample) ||
      (moduleKey === 'mbti' && state.mbtiSample) ||
      (moduleKey === 'dice' && state.diceSample)
    );
    state.report = report;
    state.reportSaved = false;
    state.shareModel = buildSessionModel(moduleKey);
    navigate('report');
    showToast(`已生成「${item.label}」专属报告与 3D 镭射卡片！`);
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
    const status = sourceStatus();
    if (question.length < 4) {
      if (errors) { errors.textContent = '请先写下至少 4 个字的问题，让各个视角有可回应的入口。'; errors.classList.add('is-visible'); }
      showToast('问题太短了，再写下一点。', 'error');
      return;
    }
    if (!status.some((s) => s.ready)) {
      if (errors) { errors.textContent = '请至少完成八字、周易、塔罗、MBTI 或星骰中的任意一项，或一键载入示例数据。'; errors.classList.add('is-visible'); }
      showToast('还没有任何已测素材。', 'error');
      return;
    }
    if (errors) errors.classList.remove('is-visible');

    document.body.insertAdjacentHTML('beforeend', `<div class="generating-overlay" id="generating-overlay">
      <div class="generating-card">
        <div class="generating-sigil">合</div>
        <h3>正在整理已测视角</h3>
        <p>读取当前已完成的测算结果，寻找交集也保留差异。此过程完全在本地完成。</p>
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
        mbti: state.mbti,
        dice: state.dice,
        relation: currentRelationInfo(),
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
    report.isSample = Boolean(state.baziSample || state.yijingSample || state.tarotSample || state.mbtiSample || state.diceSample);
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
      message: '个人记忆、全部历史报告与卡牌仓库都会被永久删除。此操作无法撤销，但不会影响当前会话中尚未保存的内容。',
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
      else if (route === 'dice') app.innerHTML = renderDice();
      else if (route === 'report') app.innerHTML = renderReportPage();
      else if (route === 'vault') app.innerHTML = renderVault();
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
    const homeSample = event.target.closest('[data-home-sample]');
    if (homeSample) {
      const q = homeSample.dataset.homeSample || '';
      syncHomeQuestion(q);
      const input = document.getElementById('home-question-input');
      if (input) {
        input.value = q;
        input.focus();
      }
      return;
    }

    const startFlow = event.target.closest('[data-start-flow]');
    if (startFlow) {
      const input = document.getElementById('home-question-input');
      if (input && input.value.trim()) {
        syncHomeQuestion(input.value.trim());
      }
      const target = startFlow.dataset.startFlow;
      if (target === 'tarot') state.tarotTab = 'draw';
      if (target === 'yijing') state.yijingTab = 'cast';
      navigate(target);
      return;
    }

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
      invalidateReportForNewSources();
      state.tarotSpread = spread.dataset.spread;
      state.tarotPicked = [];
      state.tarot = null;
      state.tarotDeckOpen = true;
      renderCurrent({ preserveScroll: true });
      return;
    }

    const yijingTab = event.target.closest('[data-yijing-tab]');
    if (yijingTab) {
      state.yijingTab = yijingTab.dataset.yijingTab;
      renderCurrent({ preserveScroll: true });
      return;
    }

    const tarotTab = event.target.closest('[data-tarot-tab]');
    if (tarotTab) {
      state.tarotTab = tarotTab.dataset.tarotTab;
      renderCurrent({ preserveScroll: true });
      return;
    }

    const baziRel = event.target.closest('[data-bazi-relation]');
    if (baziRel) {
      const nextRel = baziRel.dataset.baziRelation;
      if (state.baziForm.relation !== nextRel) {
        invalidateReportForNewSources();
        state.baziForm.relation = nextRel;
        if (nextRel === 'crush') state.diceTopic = 'crush';
        else if (nextRel === 'lover') state.diceTopic = 'love';
        else if (nextRel === 'colleague') state.diceTopic = 'career';
      }
      renderCurrent({ preserveScroll: true });
      return;
    }

    const yijingMode = event.target.closest('[data-yijing-mode]');
    if (yijingMode) {
      state.yijingMode = yijingMode.dataset.yijingMode;
      renderCurrent({ preserveScroll: true });
      return;
    }

    const pickLot = event.target.closest('[data-pick-lot]');
    if (pickLot) {
      handlePickLot(pickLot.dataset.pickLot);
      return;
    }

    const pickTarot = event.target.closest('[data-pick-tarot]');
    if (pickTarot) {
      handlePickTarotCard(pickTarot.dataset.pickTarot);
      return;
    }

    const diceTopic = event.target.closest('[data-dice-topic]');
    if (diceTopic) {
      state.diceTopic = diceTopic.dataset.diceTopic;
      renderCurrent({ preserveScroll: true });
      return;
    }

    const vaultFilter = event.target.closest('[data-vault-filter]');
    if (vaultFilter) {
      state.vaultFilter = vaultFilter.dataset.vaultFilter;
      renderCurrent({ preserveScroll: true });
      return;
    }

    const vaultOpen = event.target.closest('[data-vault-open]');
    if (vaultOpen) {
      openVaultCardModal(vaultOpen.dataset.vaultOpen);
      return;
    }

    const deleteVault = event.target.closest('[data-delete-vault]');
    if (deleteVault) {
      Storage.deleteFromVault(deleteVault.dataset.deleteVault);
      showToast('已将该卡牌移出仓库。', 'info');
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
      invalidateReportForNewSources();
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
        invalidateReportForNewSources();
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
      case 'shake-lots': handleShakeLots(); break;
      case 'toggle-tarot-deck':
        state.tarotDeckOpen = !state.tarotDeckOpen;
        renderCurrent({ preserveScroll: true });
        break;
      case 'shuffle-tarot-deck': handleShuffleTarotDeck(); break;
      case 'draw-tarot': handleDrawTarot(); break;
      case 'roll-dice': handleRollDice(); break;
      case 'generate-module-report':
        handleModuleReport(actionEl.dataset.module);
        break;
      case 'save-card-to-vault': {
        const model = state.shareModel || buildSessionModel('all');
        saveModelToVault(model, { sourceType: state.route === 'report' ? 'report' : 'tarot' });
        break;
      }
      case 'save-dice-to-vault': {
        if (!state.dice) { showToast('请先投掷一次星骰。', 'error'); break; }
        const diceModel = buildSessionModel('dice');
        saveModelToVault(diceModel, { sourceType: 'dice', diceSummary: state.dice.synthesis });
        break;
      }
      case 'export-vault': {
        const json = Storage.exportVaultJSON();
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `xuanjing25-vault-${formatDateCN(new Date()).replace(/[^\d]/g, '')}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast('卡牌仓库备份文件 (.json) 已导出，换设备或清缓存后可随时导入恢复。');
        break;
      }
      case 'import-vault': {
        const input = document.getElementById('vault-import-input');
        if (input) input.click();
        break;
      }
      case 'clear-vault': clearVault(); break;
      case 'clear-mbti':
        invalidateReportForNewSources();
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
    } else if (event.target.id === 'home-question-input') {
      syncHomeQuestion(event.target.value);
    } else if (event.target.id === 'cast-question-input') {
      state.yijingQuestion = event.target.value;
    } else if (event.target.id === 'tarot-question-input') {
      state.tarotQuestion = event.target.value;
    } else if (event.target.id === 'bazi-relation-note') {
      state.baziForm.relationNote = event.target.value;
    } else if (event.target.id === 'dice-question') {
      state.diceQuestion = event.target.value;
    }
  });

  document.addEventListener('change', (event) => {
    if (event.target.id === 'vault-import-input') {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = Storage.importVaultJSON(String(reader.result || ''));
        if (res.ok) {
          showToast(`恢复成功！新增 ${res.added} 张卡牌，当前共收藏 ${res.total} 张。`);
          renderCurrent({ preserveScroll: true });
        } else {
          showToast('备份文件格式无法识别，请选择本应用导出的 JSON 文件。', 'error');
        }
      };
      reader.readAsText(file);
      event.target.value = '';
      return;
    }
    if (event.target.matches('[data-action="toggle-share-question"]') || event.target.matches('[data-action="toggle-share-relation"]')) {
      if (event.target.matches('[data-action="toggle-share-question"]')) {
        state.shareIncludeQuestion = Boolean(event.target.checked);
      } else {
        state.shareIncludeRelation = Boolean(event.target.checked);
      }
      const modalOpen = !modalRoot.hidden && document.getElementById('gacha-card-modal');
      if (modalOpen && state.shareModel) {
        const box = modalRoot.querySelector('.gacha-modal');
        if (box) {
          box.innerHTML = `${renderResultCard(state.shareModel, { animate: false, id: 'gacha-card-modal', showQuestion: state.shareIncludeQuestion, showRelation: state.shareIncludeRelation })}${renderSharePrivacyControl(state.shareModel)}`;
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
