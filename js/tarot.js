/**
 * 玄境 25 · 塔罗 78 牌
 * ------------------------------------------------------------
 * 纯数据 + 随机抽牌逻辑，不依赖 DOM。
 * 牌面素材不引用第三方扫描图；卡面视觉由 app.js 根据 card.tone / glyph 程序化绘制。
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.Tarot = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const data = (root.XUANJING_DATA && root.XUANJING_DATA.tarot) || null;
  if (!data) throw new Error('Tarot 模块缺少 XUANJING_DATA.tarot，请先加载 js/data.js');

  const byId = new Map(data.cards.map((card) => [card.id, card]));
  const templates = (root.XUANJING_DATA && root.XUANJING_DATA.reportTemplates) || {};
  const SPREADS = {
    single: {
      key: 'single', label: '单张牌', count: 1,
      description: '一张牌作为此刻的象征镜像，适合聚焦一个问题。',
      positions: [{ key: 'now', label: '此刻的象征', prompt: templates.tarotPositions?.single?.prompt || '这张牌不回答‘会不会’，而是把问题照亮成一个可以观察的意象。' }]
    },
    three: {
      key: 'three', label: '三张牌阵', count: 3,
      description: '来处 / 此刻 / 走向，用三个位置构成一段象征叙事，而非确定预言。',
      positions: templates.tarotPositions?.three || [
        { key: 'past', label: '来处', prompt: '已经发生、仍在影响你的部分。' },
        { key: 'present', label: '此刻', prompt: '当下最值得被看见的能量。' },
        { key: 'path', label: '走向', prompt: '如果保持当前方向，可能展开的象征性趋势。' }
      ]
    }
  };
  const SUIT_ORDER = ['wands', 'cups', 'swords', 'pentacles'];

  function mod(n, m) { return ((n % m) + m) % m; }

  function all() { return data.cards.slice(); }
  function getById(id) { return byId.get(Number(id)) || null; }
  function suits() { return data.suits.slice(); }
  function count() { return data.cards.length; }

  function shuffle(items, randomFn) {
    const rng = typeof randomFn === 'function' ? randomFn : Math.random;
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function makeId() {
    return `tarot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function drawSpread(type, randomFn) {
    const spread = SPREADS[type] || SPREADS.single;
    const rng = typeof randomFn === 'function' ? randomFn : Math.random;
    const deck = shuffle(data.cards, rng);
    const selected = deck.slice(0, spread.count);
    const cards = selected.map((card, index) => {
      const orientation = rng() < 0.5 ? 'upright' : 'reversed';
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
      id: makeId(),
      spread: spread.key,
      spreadLabel: spread.label,
      spreadDescription: spread.description,
      drawnAt: new Date().toISOString(),
      cards,
      majorCount: cards.filter((c) => c.arcana === 'major').length,
      suitCounts: cards.reduce((acc, c) => {
        if (c.suit) acc[c.suit] = (acc[c.suit] || 0) + 1;
        return acc;
      }, {}),
      disclaimer: data.meta.disclaimer,
      artNote: data.meta.artNote
    };
    draw.summary = summarize(draw);
    draw.dominantSuit = dominantSuit(draw);
    return draw;
  }

  function meaningOf(cardId, orientation) {
    const card = getById(cardId);
    if (!card) return null;
    const upright = orientation !== 'reversed';
    return {
      card,
      orientation: upright ? 'upright' : 'reversed',
      orientationLabel: upright ? '正位' : '逆位',
      keywords: upright ? card.keywords.upright : card.keywords.reversed,
      meaning: upright ? card.upright : card.reversed
    };
  }

  function dominantSuit(draw) {
    if (!draw || !draw.cards || !draw.cards.length) return null;
    const minors = draw.cards.filter((c) => c.suit);
    if (!minors.length) return null;
    const counts = minors.reduce((acc, c) => {
      acc[c.suit] = (acc[c.suit] || 0) + 1;
      return acc;
    }, {});
    const top = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    return { suit: top, count: counts[top], name: (data.suits.find((s) => s.key === top) || {}).name || top };
  }

  function summarize(draw) {
    if (!draw || !draw.cards) return '';
    const parts = draw.cards.map((c) => `${c.positionLabel}：「${c.name}」${c.orientationLabel}`);
    const major = draw.cards.filter((c) => c.arcana === 'major').length;
    const dom = dominantSuit(draw);
    let closing = '';
    if (major >= 2) closing = `大阿尔卡那占 ${major} 张，主题更偏向人生阶段或内在转向，而不是日常小事。`;
    else if (dom) closing = `牌面中 ${dom.name} 的能量较突出，可把它当作这组牌的主要象征线索。`;
    else closing = '这组牌以日常能量为主，适合从小处观察，而不必把它抬升为命运判断。';
    return `${parts.join('；')}。${closing}`;
  }

  /** 首页每日一牌，使用日期与牌序稳定映射。 */
  function daily(date) {
    const d = date instanceof Date ? date : new Date(date || Date.now());
    const dayNumber = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    const card = data.cards[mod(dayNumber * 7 + 3, data.cards.length)];
    const reversed = mod(dayNumber, 3) === 0;
    return {
      card,
      orientation: reversed ? 'reversed' : 'upright',
      orientationLabel: reversed ? '逆位' : '正位',
      keywords: reversed ? card.keywords.reversed : card.keywords.upright,
      meaning: reversed ? card.reversed : card.upright
    };
  }

  function filter(options) {
    const opts = options || {};
    const query = String(opts.query || '').trim().toLowerCase();
    return data.cards.filter((card) => {
      if (opts.arcana && opts.arcana !== 'all' && card.arcana !== opts.arcana) return false;
      if (opts.suit && opts.suit !== 'all' && card.suit !== opts.suit) return false;
      if (query) {
        const haystack = [card.name, card.nameEn, card.suitName, card.rankLabel, card.keywords.upright.join(' '), card.keywords.reversed.join(' ')]
          .join(' ').toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }

  function galleryGroups() {
    return {
      major: data.cards.filter((c) => c.arcana === 'major'),
      wands: data.cards.filter((c) => c.suit === 'wands'),
      cups: data.cards.filter((c) => c.suit === 'cups'),
      swords: data.cards.filter((c) => c.suit === 'swords'),
      pentacles: data.cards.filter((c) => c.suit === 'pentacles')
    };
  }

  function toSnapshot(draw) {
    if (!draw) return null;
    return {
      id: draw.id,
      spread: draw.spread,
      spreadLabel: draw.spreadLabel,
      drawnAt: draw.drawnAt,
      cards: draw.cards.map((c) => ({
        cardId: c.cardId, name: c.name, nameEn: c.nameEn, orientation: c.orientation,
        orientationLabel: c.orientationLabel, positionKey: c.positionKey, positionLabel: c.positionLabel,
        meaning: c.meaning, keywords: c.keywords.slice(), suit: c.suit, suitName: c.suitName, arcana: c.arcana
      })),
      summary: draw.summary,
      dominantSuit: draw.dominantSuit,
      majorCount: draw.majorCount,
      disclaimer: draw.disclaimer
    };
  }

  return {
    meta: data.meta,
    SPREADS,
    SUIT_ORDER,
    all,
    getById,
    suits,
    count,
    shuffle,
    drawSpread,
    meaningOf,
    dominantSuit,
    summarize,
    daily,
    filter,
    galleryGroups,
    toSnapshot,
    disclaimer: data.meta.disclaimer
  };
});
