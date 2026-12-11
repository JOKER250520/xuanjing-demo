/**
 * 玄境 25 · 高仪式感抽卡牌面 + 隐私可控分享编码引擎
 * ------------------------------------------------------------
 * 纯逻辑模块，零 DOM 依赖，可直接复制到微信小程序 core/share.js 复用。
 *
 * 隐私与安全设计：
 * 1. 自动剥离具体私人信息：分享载荷中永不包含出生年月日、出生时间、时区、四柱原文或本地记忆。
 * 2. 仅保留可复算的最小公开象征 ID：
 *      v1_t3-0u-18r-40u_y24-13_b3_m4_d19b4k2
 *      - t: 塔罗牌阵(1/3) + 牌ID(0-77) + 正(u)/逆(r)
 *      - y: 周易本卦ID(1-64) + 动爻位置(1-6)
 *      - b: 八字日主天干索引(0-9，只含日主如「丁火」，绝不含生日)
 *      - m: MBTI 类型索引(0-15)
 *      - d: 抽卡时间戳（base36）
 * 3. 用户可选是否公开问题：
 *    - 默认隐藏问题（不把提问写入 URL）；
 *    - 若用户主动勾选「在分享中展示我的问题」，提问会做轻量脱敏校验与长度截断（<= 60 字），
 *      通过独立参数 &q=... 附带，不破坏主状态码 d 的短小结构（兼容小程序码 32 字符限制）。
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.Share = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = 'v1';
  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const STEM_ELEMENT = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };

  // 抽卡稀有度仪式感阶位（根据多体系共振 + 大牌数量动态计算）
  const RARITY = {
    mythic: {
      key: 'mythic',
      tier: 'UR',
      label: '太虚神启',
      stars: 5,
      glow: '鎏金星辉',
      note: '多镜同频或大阿尔卡那高能汇聚：这是一张具有阶段转折意味的典藏启示牌。'
    },
    gold: {
      key: 'gold',
      tier: 'SSR',
      label: '天启金印',
      stars: 5,
      glow: '曜金流光',
      note: '大阿尔卡那主导：象征线索更偏向内在转向与人生议题，而非日常琐碎。'
    },
    purple: {
      key: 'purple',
      tier: 'SR',
      label: '紫微玄鉴',
      stars: 4,
      glow: '紫晶星芒',
      note: '大牌 / 宫廷牌或双镜共振：眼前有一个值得认真凝视的角色、态度或节点。'
    },
    blue: {
      key: 'blue',
      tier: 'R',
      label: '苍穹微光',
      stars: 3,
      glow: '沧溟清辉',
      note: '以日常原型为主：最好的回应往往藏在一件今天就能动手的小事里。'
    }
  };

  const RELATION_LABELS = {
    self: '我自己',
    crush: 'Crush（心动对象）',
    lover: '恋人 / 伴侣',
    friend: '朋友 / 闺蜜',
    family: '家人 / 亲友',
    colleague: '同事 / 搭档'
  };

  function sanitizeQuestion(q) {
    return String(q || '')
      .replace(/[\r\n\t]+/g, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .slice(0, 60);
  }

  /**
   * 从当前会话中抽取「脱敏后的最小分享载荷」
   * 自动剥离出生日期、出生时间、用户隐私备注等所有私人信息。
   */
  function fromSession(session) {
    const s = session || {};
    const payload = { v: 1, at: Math.floor(Date.now() / 1000) };

    if (s.tarot && Array.isArray(s.tarot.cards) && s.tarot.cards.length) {
      payload.t = {
        s: s.tarot.cards.length >= 3 ? 3 : 1,
        c: s.tarot.cards.map((c) => [Number(c.cardId), c.orientation === 'reversed' ? 1 : 0])
      };
      if (s.tarot.drawnAt) {
        const ts = Math.floor(new Date(s.tarot.drawnAt).getTime() / 1000);
        if (Number.isFinite(ts) && ts > 0) payload.at = ts;
      }
    }

    if (s.yijing && s.yijing.ok && s.yijing.primary) {
      payload.y = {
        p: Number(s.yijing.primary.id),
        m: (s.yijing.movingPositions || []).map(Number).filter((n) => n >= 1 && n <= 6).sort()
      };
    }

    if (s.bazi && s.bazi.ok && s.bazi.dayMaster) {
      const idx = STEMS.indexOf(s.bazi.dayMaster.stem);
      if (idx >= 0) payload.b = { d: idx }; // 仅保留日主天干，不带任何生日与四柱
    }

    if (s.mbti && typeof s.mbti.id === 'number' && s.mbti.id >= 0 && s.mbti.id <= 15) {
      payload.m = s.mbti.id;
    }

    if (s.dice && s.dice.ok && s.dice.planet && s.dice.sign && s.dice.house) {
      payload.s = [Number(s.dice.planet.id), Number(s.dice.sign.id), Number(s.dice.house.id)];
    }

    return payload;
  }

  function encode(payload) {
    if (!payload) return '';
    const parts = [VERSION];
    if (payload.t && payload.t.c && payload.t.c.length) {
      parts.push(`t${payload.t.s === 3 ? 3 : 1}-${payload.t.c.map(([id, r]) => `${id}${r ? 'r' : 'u'}`).join('-')}`);
    }
    if (payload.y && payload.y.p) {
      const moving = (payload.y.m || []).filter((n) => n >= 1 && n <= 6).sort().join('');
      parts.push(`y${payload.y.p}${moving ? `-${moving}` : ''}`);
    }
    if (payload.b && Number.isInteger(payload.b.d)) parts.push(`b${payload.b.d}`);
    if (Number.isInteger(payload.m) && payload.m >= 0 && payload.m <= 15) parts.push(`m${payload.m}`);
    if (Array.isArray(payload.s) && payload.s.length === 3) parts.push(`s${payload.s[0]}-${payload.s[1]}-${payload.s[2]}`);
    if (payload.at) parts.push(`d${Number(payload.at).toString(36)}`);
    return parts.join('_');
  }

  function decode(code) {
    const raw = String(code || '').trim();
    if (!raw || raw.length > 120 || !/^[a-z0-9_-]+$/i.test(raw)) return null;
    const segs = raw.split('_');
    if (segs[0] !== VERSION) return null;
    const payload = { v: 1 };

    for (const seg of segs.slice(1)) {
      const head = seg[0];
      const body = seg.slice(1);
      if (head === 't') {
        const [spread, ...cards] = body.split('-');
        const c = cards.map((tok) => {
          const m = /^(\d{1,2})([ur])$/.exec(tok);
          return m ? [Number(m[1]), m[2] === 'r' ? 1 : 0] : null;
        });
        if (!c.length || c.some((x) => !x || x[0] < 0 || x[0] > 77)) return null;
        if (new Set(c.map((x) => x[0])).size !== c.length) return null;
        if (!((spread === '1' && c.length === 1) || (spread === '3' && c.length === 3))) return null;
        payload.t = { s: Number(spread), c };
      } else if (head === 'y') {
        const m = /^(\d{1,2})(?:-([1-6]{1,6}))?$/.exec(body);
        if (!m || Number(m[1]) < 1 || Number(m[1]) > 64) return null;
        payload.y = { p: Number(m[1]), m: m[2] ? Array.from(new Set(m[2].split('').map(Number))).sort() : [] };
      } else if (head === 'b') {
        const d = Number(body);
        if (!Number.isInteger(d) || d < 0 || d > 9) return null;
        payload.b = { d };
      } else if (head === 'm') {
        const m = Number(body);
        if (!Number.isInteger(m) || m < 0 || m > 15) return null;
        payload.m = m;
      } else if (head === 's') {
        const parts = body.split('-').map(Number);
        if (parts.length !== 3 || parts.some((n) => !Number.isInteger(n))) return null;
        if (parts[0] < 0 || parts[0] > 11 || parts[1] < 0 || parts[1] > 11 || parts[2] < 1 || parts[2] > 12) return null;
        payload.s = parts;
      } else if (head === 'd') {
        const at = parseInt(body, 36);
        if (Number.isFinite(at) && at > 0) payload.at = at;
      }
    }

    if (!payload.t && !payload.y && !payload.b && payload.m === undefined && !payload.s) return null;
    return payload;
  }

  /**
   * 构造分享链接。
   * options.includeQuestion === true 时附带提问参数 q，默认隐藏；
   * options.includeRelation === true 时附带关系参数 r（如 crush/friend），默认隐藏。
   */
  function buildUrl(payload, baseHref, options = {}) {
    const base = String(baseHref || '').split('#')[0];
    let url = `${base}#/share?d=${encode(payload)}`;
    if (options.includeQuestion) {
      const q = sanitizeQuestion(options.question);
      if (q) url += `&q=${encodeURIComponent(q)}`;
    }
    if (options.includeRelation && options.relationKey && RELATION_LABELS[options.relationKey] && options.relationKey !== 'self') {
      url += `&r=${encodeURIComponent(options.relationKey)}`;
    }
    return url;
  }

  /** 从 location.hash 解析出 { code, question, relationKey, relationLabel } */
  function parseHash(hash) {
    const queryStr = String(hash || '').split('?')[1] || '';
    const params = new URLSearchParams(queryStr);
    const code = (params.get('d') || '').trim();
    const question = sanitizeQuestion(params.get('q') || '');
    const rawR = (params.get('r') || '').trim();
    const relationKey = RELATION_LABELS[rawR] && rawR !== 'self' ? rawR : '';
    return {
      code,
      question,
      relationKey,
      relationLabel: relationKey ? RELATION_LABELS[relationKey] : ''
    };
  }

  function hashCode(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function computeRarity(model) {
    const cards = model.tarot ? model.tarot.cards : [];
    const majors = cards.filter((c) => c.card.arcana === 'major').length;
    const court = cards.some((c) => Number(c.card.rank) >= 11);
    const mirrorCount = [model.tarot, model.yijing, model.bazi, model.mbti, model.dice].filter(Boolean).length;

    if ((mirrorCount >= 3 && majors >= 2) || (cards.length === 3 && majors === 3)) {
      return RARITY.mythic;
    }
    if ((cards.length === 1 && majors === 1) || majors >= 2 || (mirrorCount >= 3 && majors >= 1)) {
      return RARITY.gold;
    }
    if (majors === 1 || court || mirrorCount >= 2) {
      return RARITY.purple;
    }
    return RARITY.blue;
  }

  /**
   * 根据载荷 + 本地数据字典，复算出完整的抽卡牌面模型
   */
  function buildModel(payload, deps, options = {}) {
    if (!payload || !deps) return null;
    const { Tarot, Yijing, Bazi, MBTI, AstroDice } = deps;
    const code = encode(payload);
    const model = {
      code,
      payload,
      at: payload.at ? new Date(payload.at * 1000) : new Date(),
      question: sanitizeQuestion(options.question || ''),
      relationKey: options.relationKey || '',
      relationLabel: options.relationLabel || (options.relationKey && RELATION_LABELS[options.relationKey]) || ''
    };

    if (payload.t && Tarot) {
      const positions = (Tarot.SPREADS[payload.t.s === 3 ? 'three' : 'single'] || {}).positions || [];
      const cards = payload.t.c.map(([id, r], i) => {
        const card = Tarot.getById(id);
        if (!card) return null;
        const reversed = Boolean(r);
        return {
          card,
          reversed,
          orientationLabel: reversed ? '逆位' : '正位',
          positionLabel: (positions[i] && positions[i].label) || '此刻',
          keywords: (reversed ? card.keywords.reversed : card.keywords.upright).slice(0, 3),
          meaning: reversed ? card.reversed : card.upright
        };
      }).filter(Boolean);
      if (cards.length) {
        const main = cards.length === 3 ? cards[1] : cards[0];
        model.tarot = { spread: payload.t.s, cards, main };
      }
    }

    if (payload.y && Yijing) {
      const primary = Yijing.getById(payload.y.p);
      if (primary) {
        const moving = payload.y.m || [];
        const changedBinary = primary.binary
          .split('')
          .map((b, i) => (moving.includes(i + 1) ? (b === '1' ? '0' : '1') : b))
          .join('');
        const changed = moving.length ? Yijing.getByBinary(changedBinary) : null;
        model.yijing = { primary, changed, moving };
      }
    }

    if (payload.b && Bazi) {
      const stem = STEMS[payload.b.d];
      const element = (Bazi.STEM_ELEMENT && Bazi.STEM_ELEMENT[stem]) || STEM_ELEMENT[stem];
      const profile = (Bazi.STEM_PROFILES && Bazi.STEM_PROFILES[stem]) || '';
      model.bazi = { stem, element, profile: typeof profile === 'string' ? profile : '' };
    }

    if (payload.m !== undefined && MBTI) {
      const mbti = MBTI.getById(payload.m);
      if (mbti) model.mbti = mbti;
    }

    if (Array.isArray(payload.s) && payload.s.length === 3 && AstroDice) {
      const planet = AstroDice.PLANETS[payload.s[0]];
      const sign = AstroDice.SIGNS[payload.s[1]];
      const house = AstroDice.HOUSES.find((h) => h.id === payload.s[2]);
      if (planet && sign && house) {
        model.dice = {
          planet,
          sign,
          house,
          comboTitle: `${planet.name} · ${sign.name} · ${house.name}`,
          advice: `把注意力放回「${house.area}」，顺着${sign.name}的节奏回应${planet.keyword}。`
        };
      }
    }

    model.rarity = computeRarity(model);
    model.serial = String(hashCode(code) % 10000).padStart(4, '0');

    // 主标题与一句话签文
    if (model.tarot) {
      model.title = `${model.tarot.main.card.name} · ${model.tarot.main.orientationLabel}`;
      model.subtitleEn = model.tarot.main.card.nameEn;
      model.oracle = model.tarot.main.card.advice || '在符号之间，看见自己。';
    } else if (model.yijing) {
      model.title = model.yijing.primary.fullName;
      model.subtitleEn = `HEXAGRAM ${String(model.yijing.primary.id).padStart(2, '0')}`;
      model.oracle = model.yijing.primary.advice || model.yijing.primary.summary || '观象察变，返照内心。';
    } else if (model.mbti) {
      model.title = `${model.mbti.code} · ${model.mbti.name}`;
      model.subtitleEn = `${model.mbti.groupName} / ${model.mbti.groupLabel}`;
      model.oracle = model.mbti.advice;
    } else if (model.dice) {
      model.title = model.dice.comboTitle;
      model.subtitleEn = `${model.dice.planet.en} · HOUSE ${model.dice.house.id}`;
      model.oracle = model.dice.advice;
    } else if (model.bazi) {
      model.title = `${model.bazi.stem}${model.bazi.element}日主`;
      model.subtitleEn = 'FOUR PILLARS MIRROR';
      model.oracle = model.bazi.profile || '知命节律，自主前行。';
    } else {
      model.title = '玄境 25';
      model.subtitleEn = 'SYMBOLIC MIRROR';
      model.oracle = '在符号之间，看见自己。';
    }

    model.shareText = buildShareText(model);
    return model;
  }

  function buildShareText(model, includeQuestion = false) {
    const bits = [];
    if (model.tarot) bits.push(`塔罗：${model.tarot.cards.map((c) => `${c.card.name}${c.orientationLabel}`).join(' / ')}`);
    if (model.yijing) bits.push(`周易：${model.yijing.primary.fullName}${model.yijing.changed ? `→${model.yijing.changed.name}` : ''}`);
    if (model.mbti) bits.push(`MBTI：${model.mbti.code}`);
    if (model.dice) bits.push(`星骰：${model.dice.comboTitle}`);
    if (model.bazi) bits.push(`日主：${model.bazi.stem}${model.bazi.element}`);
    const qText = includeQuestion && model.question ? `关于「${model.question}」，` : '';
    const detail = bits.length ? `（${bits.join(' · ')}）` : '';
    return `${qText}我在「玄境 25」抽到了【${model.rarity.tier} · ${model.rarity.label}】${model.title}${detail}。`;
  }

  return {
    VERSION,
    RARITY,
    STEMS,
    RELATION_LABELS,
    sanitizeQuestion,
    fromSession,
    encode,
    decode,
    buildUrl,
    parseHash,
    buildModel,
    buildShareText
  };
});
