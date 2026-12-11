/**
 * 玄境 25 · 周易六十四卦
 * ------------------------------------------------------------
 * - 卦画自下而上；binary 第一位是最下方的初爻。
 * - 铜钱起卦使用三枚铜钱：2 为阴面、3 为阳面；6 老阴、7 少阳、8 少阴、9 老阳。
 * - 六次投掷自下而上成卦；老阴 / 老阳为动爻，阴阳翻转后得到变卦。
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.Yijing = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const data = (root.XUANJING_DATA && root.XUANJING_DATA.yijing) || null;
  if (!data) throw new Error('Yijing 模块缺少 XUANJING_DATA.yijing，请先加载 js/data.js');

  const byId = new Map(data.hexagrams.map((h) => [h.id, h]));
  const byBinary = new Map(data.hexagrams.map((h) => [h.binary, h]));
  const LINE_META = {
    6: { name: '老阴', symbol: '⚋ ×', polarity: 'yin', changing: true, value: '6' },
    7: { name: '少阳', symbol: '⚊', polarity: 'yang', changing: false, value: '7' },
    8: { name: '少阴', symbol: '⚋', polarity: 'yin', changing: false, value: '8' },
    9: { name: '老阳', symbol: '⚊ ○', polarity: 'yang', changing: true, value: '9' }
  };
  const POSITION_LABELS = ['初', '二', '三', '四', '五', '上'];

  function mod(n, m) { return ((n % m) + m) % m; }

  function all() { return data.hexagrams.slice(); }
  function trigrams() { return data.trigrams.slice(); }
  function getById(id) { return byId.get(Number(id)) || null; }
  function getByBinary(binary) { return byBinary.get(String(binary)) || null; }
  function getByTrigrams(upperName, lowerName) {
    return data.hexagrams.find((h) => h.upper === upperName && h.lower === lowerName) || null;
  }

  function lineNameFor(polarity, position) {
    const prefix = POSITION_LABELS[position - 1];
    if (position === 1) return `${prefix}${polarity === 'yang' ? '九' : '六'}`;
    if (position === 6) return `${prefix}${polarity === 'yang' ? '九' : '六'}`;
    return `${polarity === 'yang' ? '九' : '六'}${prefix}`;
  }

  function attachLines(hex) {
    if (!hex) return null;
    return Object.assign({}, hex, {
      lineDetails: hex.lines.map((line) => Object.assign({}, line, {
        label: line.name || lineNameFor(line.polarity, line.position),
        isYang: line.polarity === 'yang'
      }))
    });
  }

  function fromBinary(binary) {
    return attachLines(getByBinary(binary));
  }

  function castLine(randomFn) {
    const rng = typeof randomFn === 'function' ? randomFn : Math.random;
    const coins = [0, 0, 0].map(() => (rng() < 0.5 ? 3 : 2));
    const value = coins.reduce((a, b) => a + b, 0);
    return Object.assign({}, LINE_META[value], {
      valueNumber: value,
      coins,
      coinText: coins.map((c) => (c === 3 ? '阳' : '阴')).join(' · ')
    });
  }

  function fromLineValues(values) {
    if (!Array.isArray(values) || values.length !== 6 || values.some((v) => ![6, 7, 8, 9].includes(Number(v)))) {
      return { ok: false, errors: ['需要 6 个有效爻值（6 / 7 / 8 / 9）。'] };
    }
    const lines = values.map((value, index) => {
      const meta = LINE_META[Number(value)];
      return Object.assign({}, meta, {
        position: index + 1,
        valueNumber: Number(value),
        label: lineNameFor(meta.polarity, index + 1),
        isYang: meta.polarity === 'yang',
        isChanging: meta.changing
      });
    });
    const primaryBinary = lines.map((l) => (l.polarity === 'yang' ? '1' : '0')).join('');
    const primary = fromBinary(primaryBinary);
    if (!primary) return { ok: false, errors: ['未能匹配到六十四卦数据。'] };
    const movingPositions = lines.filter((l) => l.isChanging).map((l) => l.position);
    const changedBinary = lines.map((l) => (l.changing ? (l.polarity === 'yang' ? '0' : '1') : (l.polarity === 'yang' ? '1' : '0'))).join('');
    const changed = movingPositions.length ? fromBinary(changedBinary) : null;
    const movingLines = primary.lineDetails.filter((l) => movingPositions.includes(l.position));
    return {
      ok: true,
      method: 'three-coin',
      methodLabel: '三枚铜钱 · 六爻',
      castAt: new Date().toISOString(),
      lines,
      primaryBinary,
      primary,
      changedBinary,
      changed,
      movingPositions,
      movingLines,
      hasMoving: movingPositions.length > 0,
      primaryId: primary.id,
      changedId: changed ? changed.id : null,
      summary: changed
        ? `本卦「${primary.fullName}」，${movingPositions.length} 个动爻，变卦「${changed.fullName}」。`
        : `本卦「${primary.fullName}」，无动爻，为静卦。`,
      disclaimer: data.meta.disclaimer
    };
  }

  function cast(randomFn) {
    const values = [];
    for (let i = 0; i < 6; i += 1) {
      const line = castLine(randomFn);
      values.push(line.valueNumber);
    }
    return fromLineValues(values);
  }

  /** 根据指定卦号（如自选抽签）生成本卦与随机动爻（按三枚铜钱 1/4 动爻概率）。 */
  function castFromPrimaryId(hexId, randomFn) {
    const hex = getById(hexId);
    if (!hex) return cast(randomFn);
    const rng = typeof randomFn === 'function' ? randomFn : Math.random;
    const values = hex.binary.split('').map((bit) => {
      const moving = rng() < 0.25;
      if (bit === '1') return moving ? 9 : 7;
      return moving ? 6 : 8;
    });
    const res = fromLineValues(values);
    if (res && res.ok) {
      res.method = 'lot';
      res.methodLabel = '静心抽签 · 自选灵签';
    }
    return res;
  }

  /** 同一日期稳定地给出一卦，供首页「今日文化探索」使用。 */
  function daily(date) {
    const d = date instanceof Date ? date : new Date(date || Date.now());
    const key = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    const dayNumber = Math.floor(key / 86400000);
    return attachLines(data.hexagrams[mod(dayNumber, data.hexagrams.length)]);
  }

  function dailyKey(date) {
    const d = date instanceof Date ? date : new Date(date || Date.now());
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function relationBetween(hexA, hexB) {
    if (!hexA || !hexB) return null;
    const nuclear = hexA.binary[1] + hexA.binary[2] + hexA.binary[3] + hexA.binary[2] + hexA.binary[3] + hexA.binary[4];
    const opposite = hexA.binary.split('').map((b) => (b === '1' ? '0' : '1')).join('');
    const reverse = hexA.binary.split('').reverse().join('');
    return {
      nuclear: getByBinary(nuclear),
      opposite: getByBinary(opposite),
      reversed: getByBinary(reverse)
    };
  }

  return {
    meta: data.meta,
    LINE_META,
    POSITION_LABELS,
    all,
    trigrams,
    getById,
    getByBinary,
    getByTrigrams,
    attachLines,
    fromLineValues,
    castLine,
    cast,
    castFromPrimaryId,
    daily,
    dailyKey,
    relationBetween,
    disclaimer: data.meta.disclaimer
  };
});
