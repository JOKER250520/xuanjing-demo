/**
 * 玄境 25 · AI 融合报告（本地模拟引擎）
 * ------------------------------------------------------------
 * 第一阶段不连接真实大模型：所有文字由本地规则、模板与已生成的三体系结果组合而成。
 * 预留 DeepSeek 安全代理接口，但前端不包含、不读取任何 API Key。
 *
 * 设计边界：
 * - 不重新计算八字，不编造排盘结果；
 * - 不伪造经典文本，周易引文只来自 data/yijing.json（参考本，未经逐字校勘）；
 * - 不输出确定性预测，不替代医疗、法律、投资建议；
 * - 不把三套体系伪装成同一种科学。
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.AIReport = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const templates = (root.XUANJING_DATA && root.XUANJING_DATA.reportTemplates) || {};
  const Bazi = root.Xuanjing && root.Xuanjing.Bazi;
  const Yijing = root.Xuanjing && root.Xuanjing.Yijing;
  const Tarot = root.Xuanjing && root.Xuanjing.Tarot;
  if (!Bazi || !Yijing || !Tarot) throw new Error('AIReport 依赖 Bazi / Yijing / Tarot 模块');

  const STYLE_LABELS = { rational: '理性分析', gentle: '温柔陪伴', direct: '直白行动' };
  const LENGTH_LABELS = { brief: '精简', standard: '标准', deep: '深度' };
  const LENGTHS = { brief: { paragraphs: 1, actions: 2, questions: 2 }, standard: { paragraphs: 2, actions: 3, questions: 3 }, deep: { paragraphs: 3, actions: 4, questions: 4 } };
  const ELEMENT_THEME = { 木: 'beginning', 火: 'action', 土: 'structure', 金: 'clarity', 水: 'inner' };
  const THEME_LABELS = {
    action: '行动与推进', rest: '停歇与恢复', relation: '关系与连接', clarity: '清晰与判断',
    structure: '结构与秩序', inner: '内在与直觉', change: '变化与转折', risk: '风险与边界',
    abundance: '资源与丰盛', release: '结束与放下', beginning: '开始与生长', trust: '信任与承诺',
    discipline: '纪律与练习', communication: '表达与沟通', self: '自我与边界'
  };
  const TOPIC_KEYWORDS = [
    { key: 'career', label: '事业与选择', words: ['工作', '事业', '职业', '公司', '创业', '升职', '跳槽', '项目', '同事', '老板', '面试'] },
    { key: 'relationship', label: '关系与连接', words: ['关系', '感情', '爱', '伴侣', '男朋友', '女朋友', '婚姻', '朋友', '喜欢', '分手', '沟通'] },
    { key: 'decision', label: '重要抉择', words: ['选择', '要不要', '该不该', '是否应该', '决定', '犹豫', '去留', '机会', '离开', '转向', '方向', '尝试'] },
    { key: 'learning', label: '学习与创作', words: ['学习', '考试', '论文', '创作', '写作', '研究', '作品', '课程'] },
    { key: 'wealth', label: '财富与资源', words: ['钱', '收入', '财务', '投资', '财富', '预算', '存款', '成本'] },
    { key: 'body', label: '身心节律', words: ['焦虑', '健康', '睡眠', '累', '身体', '压力', '疲惫', '情绪'] },
    { key: 'family', label: '家庭与归属', words: ['家庭', '父母', '家人', '孩子', '亲人', '回家', '婚姻'] }
  ];
  const TOPIC_QUESTIONS = {
    career: '你愿意把力气投向哪里，又需要什么结构来承载它？',
    relationship: '你如何在靠近他人与保留自我之间取得平衡？',
    decision: '你真正害怕失去的是什么：机会、安全感，还是某种自我形象？',
    learning: '你需要的更多是方法、时间，还是一个允许自己笨拙的空间？',
    wealth: '你追求的是资源本身，还是资源带来的选择权与安全感？',
    body: '你的身体正在替你承担哪一种尚未被说出的压力？',
    family: '在家庭与自我之间，哪些旧的期待需要被重新协商？',
    general: '如果暂时不寻求答案，你最需要先看清的是什么？'
  };
  const ELEMENT_ACTIONS = {
    木: '为一个长期方向设一个可重复的小步，不用一次长成。',
    火: '把热情落到一个具体的表达或作品上，并安排恢复。',
    土: '把混乱的事项写成规则、负责人和截止时间。',
    金: '删去一个不必要的承诺，把边界说得更清楚。',
    水: '给感受留出不被解释的时间，再决定下一步。'
  };

  function mod(n, m) { return ((n % m) + m) % m; }
  function escapeHTML(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function cleanText(text, max) {
    return String(text == null ? '' : text).replace(/\s+/g, ' ').trim().slice(0, max || 2000);
  }
  function unique(arr) { return Array.from(new Set(arr.filter(Boolean))); }
  function joinCN(arr) { return arr.join('、'); }
  function titleFromQuestion(question) {
    const text = cleanText(question, 60);
    return text.length > 24 ? `${text.slice(0, 24)}…` : text;
  }
  function makeId() {
    return `rpt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }
  function styleOf(context) {
    const options = context.options || {};
    const prefs = context.preferences || {};
    return STYLE_LABELS[options.style] ? options.style : (STYLE_LABELS[prefs.style] ? prefs.style : 'rational');
  }
  function lengthOf(context) {
    const options = context.options || {};
    const prefs = context.preferences || {};
    return LENGTH_LABELS[options.length] ? options.length : (LENGTH_LABELS[prefs.length] ? prefs.length : 'standard');
  }

  function detectTopics(question) {
    const text = String(question || '');
    const found = [];
    TOPIC_KEYWORDS.forEach((entry) => {
      if (entry.words.some((w) => text.includes(w))) found.push(entry);
    });
    return found.slice(0, 3);
  }

  function snapshotTimeKnown(snapshot) {
    if (!snapshot) return true;
    if (typeof snapshot.timeKnown === 'boolean') return snapshot.timeKnown;
    const timePillar = (snapshot.pillars || []).find((p) => p.label === '时柱');
    if (!timePillar) return true; // 兼容早期没有时柱字段的数据
    return !(timePillar.unknown || timePillar.ganzhi === '未提供' || !timePillar.stem);
  }

  function normalizeBazi(bazi) {
    if (!bazi) return null;
    if (bazi.ok) {
      return {
        raw: bazi,
        snapshot: Bazi.toSnapshot(bazi),
        pillars: bazi.pillars,
        dayMaster: bazi.dayMaster,
        counts: bazi.elements.counts,
        total: bazi.elements.total,
        strongest: bazi.elements.strongest,
        weakest: bazi.elements.weakest,
        phases: bazi.elements.phases,
        monthElement: bazi.elements.monthElement,
        monthBranch: bazi.month.branch,
        season: bazi.season,
        termName: bazi.month.termName,
        ruleLabel: bazi.method.rule,
        timezone: bazi.input.timezoneLabel,
        boundaryWarning: bazi.boundaryWarning,
        warningText: bazi.warningText,
        timeKnown: bazi.timeKnown !== false,
        timeNote: bazi.timeNote || '',
        yearUncertain: Boolean(bazi.uncertainty && bazi.uncertainty.year),
        monthUncertain: Boolean(bazi.uncertainty && bazi.uncertainty.month),
        ganzhi: bazi.display.ganzhi
      };
    }
    if (bazi.pillars) {
      const s = bazi;
      const counts = s.elements && s.elements.counts ? s.elements.counts : { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
      const timeKnown = snapshotTimeKnown(s);
      return {
        raw: null,
        snapshot: s,
        pillars: s.pillars,
        dayMaster: s.dayMaster,
        counts,
        total: s.elements?.total || Object.values(counts).reduce((a, b) => a + b, 0),
        strongest: s.elements?.strongest || ['木'],
        weakest: s.elements?.weakest || ['水'],
        phases: s.elements?.phases || {},
        monthElement: s.elements?.monthElement ?? null,
        monthBranch: s.monthBranch ?? null,
        season: s.season || null,
        termName: s.termName || null,
        ruleLabel: s.ruleLabel,
        timezone: s.timezone,
        boundaryWarning: s.boundaryWarning,
        warningText: s.warningText || '',
        timeKnown,
        timeNote: s.timeNote || (timeKnown ? '' : '未提供出生时间：时柱未知，且不参与依赖时柱的分析。'),
        yearUncertain: Boolean(s.yearUncertain || (s.uncertainty && s.uncertainty.year)),
        monthUncertain: Boolean(s.monthUncertain || (s.uncertainty && s.uncertainty.month)),
        ganzhi: (s.pillars || []).map((p) => (p.unknown ? `${p.label}${p.ganzhi}` : p.ganzhi)).join(' · ')
      };
    }
    return null;
  }

  function normalizeYijing(yijing) {
    if (!yijing) return null;
    if (yijing.ok) {
      return {
        raw: yijing,
        primary: yijing.primary,
        changed: yijing.changed,
        movingPositions: yijing.movingPositions || [],
        movingLines: yijing.movingLines || [],
        hasMoving: Boolean(yijing.hasMoving),
        snapshot: {
          primary: {
            id: yijing.primary.id, name: yijing.primary.name, fullName: yijing.primary.fullName,
            reading: yijing.primary.reading, advice: yijing.primary.advice, themes: yijing.primary.themes.slice()
          },
          changed: yijing.changed ? {
            id: yijing.changed.id, name: yijing.changed.name, fullName: yijing.changed.fullName,
            reading: yijing.changed.reading, advice: yijing.changed.advice
          } : null,
          movingPositions: (yijing.movingPositions || []).slice(),
          movingLines: (yijing.movingLines || []).map((l) => ({ name: l.name, text: l.text })),
          summary: yijing.summary
        }
      };
    }
    if (yijing.primary || yijing.primaryName) {
      const p = yijing.primary || yijing;
      const c = yijing.changed || null;
      return {
        raw: null,
        primary: p,
        changed: c,
        movingPositions: yijing.movingPositions || [],
        movingLines: yijing.movingLines || [],
        hasMoving: Boolean((yijing.movingPositions || []).length),
        snapshot: {
          primary: p, changed: c,
          movingPositions: yijing.movingPositions || [],
          movingLines: yijing.movingLines || [],
          summary: yijing.summary
        }
      };
    }
    return null;
  }

  function normalizeTarot(draw) {
    if (!draw) return null;
    if (draw.ok) {
      return {
        raw: draw,
        spread: draw.spread,
        cards: draw.cards,
        summary: draw.summary,
        majorCount: draw.majorCount,
        dominantSuit: draw.dominantSuit,
        snapshot: Tarot.toSnapshot(draw)
      };
    }
    if (draw.cards) {
      return {
        raw: null,
        spread: draw.spread,
        cards: draw.cards,
        summary: draw.summary,
        majorCount: draw.majorCount,
        dominantSuit: draw.dominantSuit,
        snapshot: draw
      };
    }
    return null;
  }

  function styleOpening(style, question, detected, preferencesUsed, preferences, activeNames = []) {
    const q = cleanText(question, 500);
    const topicText = detected.length ? `问题更靠近「${joinCN(detected.map((t) => t.label))}」。` : '问题没有被归类，也不影响阅读；它仍然可以成为一面镜子。';
    const prefText = preferencesUsed ? '生成时读取了你已授权的阅读偏好。' : '本次未读取个人记忆，使用中性默认设置。';
    const prefTopics = preferences && preferences.topics && preferences.topics.length
      ? ` 你还长期标记了对「${joinCN(preferences.topics.map((key) => {
        const found = (templates.topics || []).find((t) => t.key === key);
        return found ? found.label : key;
      }))}」的关注，下面的建议会更靠近这些方向。`
      : '';
    const count = activeNames.length || 1;
    const namesText = activeNames.length ? joinCN(activeNames) : '所选视角';
    if (style === 'gentle') {
      return [
        `在分析之前，先把这句话放回你手里：「${q}」`,
        `它不需要立刻被解决，也不需要被符号系统替你决定。下面通过${count === 1 ? `「${namesText}」这面镜子` : `「${namesText}」这 ${count} 个视角`}陪你慢慢看清它。${topicText}${prefText}${prefTopics}`
      ];
    }
    if (style === 'direct') {
      return [
        `你的问题是：「${q}」`,
        `先说清楚：这不是预测，也不会给你一个‘吉/凶’分数。下面把${namesText}展开，指出各自看到的结构、处境与提示，再给出一小组可执行动作。${topicText}${prefText}${prefTopics}`
      ];
    }
    return [
      count === 1
        ? `这份专属报告用「${namesText}」作为一面镜子，帮助你重新观察「${q}」。`
        : `这份报告把「${q}」放进 ${count} 种不同的视角（${namesText}）里并置阅读，而不是把它们混成一套答案。`,
      count === 1
        ? `单一视角擅长照亮一个切片，但不等于全部真相——你可以借它打开思路，最后仍然由你判断。${topicText}${prefText}${prefTopics}`
        : `不同体系来自各自的文化与心理传统，它们会互相照亮，也会互相限制——最后仍然由你判断。${topicText}${prefText}${prefTopics}`
    ];
  }

  function buildBaziSection(bazi, question, allowedParagraphs) {
    const topics = detectTopics(question);
    const topicQ = topics.length ? TOPIC_QUESTIONS[topics[0].key] : TOPIC_QUESTIONS.general;
    const dm = bazi.dayMaster;
    const counts = bazi.counts;
    const total = bazi.total || Object.values(counts).reduce((a, b) => a + b, 0);
    const countText = ['木', '火', '土', '金', '水'].map((e) => `${e}${counts[e]}`).join(' · ');
    const strongest = bazi.strongest;
    const weakest = bazi.weakest;
    const phase = bazi.phases || {};
    const timeKnown = bazi.timeKnown !== false;
    const monthKnown = Boolean(bazi.monthBranch && bazi.monthElement && !bazi.monthUncertain);
    const strongText = strongest.map((e) => `${e}（${phase[e] || '—'}）`).join('、');
    const weakText = weakest.map((e) => `${e}（${phase[e] || '—'}）`).join('、');
    const stemProfile = dm.profile || Bazi.STEM_PROFILES[dm.stem] || '';
    const voice = (templates.elements && templates.elements[strongest[0]] && templates.elements[strongest[0]].voice) || '自身擅长的能量';
    const shadow = (templates.elements && templates.elements[strongest[0]] && templates.elements[strongest[0]].shadow) || '能量使用过度';
    const questionVoice = (templates.elements && templates.elements[strongest[0]] && templates.elements[strongest[0]].question) || topicQ;
    const strongPhase = phase[strongest[0]] || '—';
    const strongIsSupported = strongPhase === '旺' || strongPhase === '相';
    const timeNotice = timeKnown ? '' : '你未提供出生时间，因此时柱为「未提供」，不参与五行、十神或命局统计。';
    const boundaryNotice = (!timeKnown && (bazi.yearUncertain || bazi.monthUncertain))
      ? '出生日期恰逢节气交接，未提供时间时年柱或月柱无法唯一确定，对应内容会标记为待定。'
      : '';
    const monthNarrative = monthKnown
      ? `生于${bazi.monthBranch}月，${bazi.termName ? `${bazi.termName}之后、` : ''}${bazi.season}气主令。`
      : '出生日期恰逢节气交接，且未提供出生时间，月柱与季节气势无法唯一确定。';
    const strongNarrative = monthKnown
      ? (strongIsSupported
        ? `${bazi.monthElement}气当令，${strongest[0]}处于「${strongPhase}」的位置——这提示「${voice}」在当下节律中有支撑，容易成为你自然调用的资源，也可能在压力下滑向「${shadow}」。`
        : `${bazi.monthElement}气当令，数量最多的${strongest[0]}却处于「${strongPhase}」的位置——它可能是你习惯调用的能量，却未必得到当前节律的支持。越依赖「${voice}」，越需要主动补给，并留意滑向「${shadow}」的时刻。`)
      : '月令无法确定，因此这里不计算旺相休囚死，也不把某一种五行说成当令。';
    const countLabel = timeKnown
      ? (monthKnown ? '四柱的可见五行计数为' : '已知四柱中可确定部分的五行计数为')
      : (monthKnown ? '已知年、月、日三柱的可见五行计数为' : '仅使用出生日期可确定部分的五行计数为');

    const paragraphs = [
      `你的日主是「${dm.stem}${dm.element}」（${dm.yinYang}），${monthNarrative}${stemProfile} 在传统模型里，这更像是在描述你惯用的能量入口，而不是给你贴一个固定性格标签。${timeNotice}${boundaryNotice}`,
      `${countLabel}：${countText}（共 ${total} 个已知字）。其中 ${strongText} 相对集中，${weakText} 相对少见。${strongNarrative}数量最多并不等于最旺；这只是一个文化框架，不是‘缺什么补什么’的处方。`,
      `把这个问题放回结构里，它更靠近：${questionVoice} 你可以观察自己在什么时候最有力量、又在哪种条件下过度消耗；这两者往往比一个笼统的‘运势好坏’更有用。`
    ];
    return {
      id: 'bazi', index: '01', title: '八字文化视角', eyebrow: 'CALENDRICAL MIRROR',
      kicker: `${dm.stem}${dm.element}日主${monthKnown ? ` · ${bazi.monthBranch}月 · ${bazi.season}季` : ' · 月柱待定'}${timeKnown ? '' : ' · 时柱未提供'}`,
      paragraphs: paragraphs.slice(0, allowedParagraphs),
      chips: [
        `日主 ${dm.stem}${dm.element}`,
        monthKnown ? `月令 ${bazi.monthBranch}` : '月柱 待定',
        `五行 ${countText}`,
        `已知 ${total} 字`,
        ...(timeKnown ? [] : ['时柱 未提供'])
      ],
      note: timeKnown
        ? '五行计数为四柱天干与地支本气的 8 字统计，不含藏干加权；旺相休囚死为简化文化模型。'
        : '五行计数只使用已知柱的天干与地支本气；时柱未提供，不参与统计。旺相休囚死为简化文化模型。',
      source: `本地排盘 · ${timeKnown ? '四柱' : (monthKnown ? '年月日三柱' : '已知柱')} · ${timeKnown ? (bazi.ruleLabel || '节气定月') : '未提供时间，日界规则未应用'} · ${bazi.timezone || ''}`
    };
  }

  function buildYijingSection(yijing, question, allowedParagraphs) {
    if (!yijing) return null;
    const p = yijing.primary;
    const c = yijing.changed;
    const moving = yijing.movingLines || [];
    const quoted = moving.slice(0, 2).map((l) => `「${l.text || l.name}」`).join('；');
    const lineText = moving.length
      ? `你得到 ${moving.length} 个动爻${quoted ? `：${quoted}` : ''}。动爻标记的是这次提问中最不稳定的位置，不必把每一句都当成命令。`
      : '本次没有动爻，是一支静卦。读法上以本卦的整体处境为主，不额外制造变化。';
    const changeText = c
      ? `变卦是「${c.fullName}」。它把视线从当前的「${p.name}」推向「${c.name}」：${c.reading}`
      : '';
    const q = detectTopics(question);
    const topicQ = q.length ? TOPIC_QUESTIONS[q[0].key] : TOPIC_QUESTIONS.general;
    const paragraphs = [
      `你起得本卦「${p.fullName}」，关键词是${joinCN(p.keywords || [])}。${p.reading}`,
      `${lineText}${changeText ? ` ${changeText}` : ''}`,
      `把它放回你的问题，卦象给出的不是结果，而是一个行动方向：${p.advice} 如果变卦在旁提示，则再问一句：当局面继续变化时，你愿意保留什么、调整什么？${topicQ}`
    ];
    return {
      id: 'yijing', index: '02', title: '周易文化视角', eyebrow: 'BOOK OF CHANGES',
      kicker: `${p.fullName} · ${c ? `变卦 ${c.name}` : '静卦'}`,
      paragraphs: paragraphs.slice(0, allowedParagraphs),
      chips: [`本卦 ${p.name}`, moving.length ? `动爻 ${moving.length}` : '无动爻', c ? `变卦 ${c.name}` : '静卦', `关键词 ${joinCN(p.keywords || [])}`],
      note: '经典文本据公开电子整理参考本，未经逐字校勘；现代解读为本项目编辑，不冒充传统注疏定本。',
      source: '三枚铜钱 · 六爻起卦'
    };
  }

  function buildTarotSection(tarot, question, allowedParagraphs) {
    if (!tarot) return null;
    const cards = tarot.cards;
    const single = tarot.spread === 'single';
    const opener = single
      ? `你抽到「${cards[0].name}」${cards[0].orientationLabel}。作为「${cards[0].positionLabel}」，它不是对未来的判决，而是一张描述当下心理与处境的图像。`
      : `你的三张牌阵是：${cards.map((c) => `${c.positionLabel}「${c.name}」${c.orientationLabel}`).join('；')}。它把问题展开为来处、此刻与走向三个象征位置。`;
    const detail = single
      ? `${cards[0].meaning} 关键词是${joinCN(cards[0].keywords)}。`
      : cards.map((c) => `${c.positionLabel}「${c.name}」${c.orientationLabel}：${c.meaning}`).join(' ');
    const suitText = tarot.dominantSuit
      ? (templates.suitVoices && templates.suitVoices[tarot.dominantSuit.suit]) || ''
      : (tarot.majorCount >= 2 ? '大阿尔卡那占多数，主题更偏向人生阶段或内在转向，而不是日常琐事。' : '牌面没有明显的主导牌组，可以从最触动你的那张开始。');
    const q = detectTopics(question);
    const topicQ = q.length ? TOPIC_QUESTIONS[q[0].key] : TOPIC_QUESTIONS.general;
    const paragraphs = [
      opener,
      detail,
      `${suitText} 牌面只能照亮你这一侧的经验，无法证明他人的想法。把它带回问题：${topicQ} 如果只保留一个最触动你的词，它是什么？`
    ];
    return {
      id: 'tarot', index: '03', title: '塔罗象征视角', eyebrow: 'SYMBOLIC MIRROR',
      kicker: `${tarot.spread === 'single' ? '单张牌' : '三张牌阵'} · ${cards.map((c) => c.orientationLabel).join(' / ')}`,
      paragraphs: paragraphs.slice(0, allowedParagraphs),
      chips: cards.map((c) => `${c.positionLabel} ${c.name} ${c.orientationLabel}`),
      note: '逆位并非‘坏牌’，而是同一象征能量的内折、延迟、过量或需要觉察的一面。',
      source: 'Rider–Waite–Smith 象征传统 · 原创中文阐释'
    };
  }

  function themeSystems(bazi, yijing, tarot) {
    const systems = { bazi: [], yijing: [], tarot: [] };
    if (bazi) {
      bazi.strongest.forEach((e) => systems.bazi.push(ELEMENT_THEME[e]));
      systems.bazi.push('self');
    }
    if (yijing) {
      systems.yijing = (yijing.primary.themes || []).slice();
      if (yijing.changed && yijing.changed.themes) systems.yijing.push(...yijing.changed.themes);
    }
    if (tarot) {
      tarot.cards.forEach((c) => {
        const card = Tarot.getById(c.cardId);
        if (card) systems.tarot.push(...card.themes);
      });
    }
    Object.keys(systems).forEach((key) => { systems[key] = unique(systems[key]); });
    return systems;
  }

  function buildCompare(bazi, yijing, tarot, mbti, dice, style, length) {
    const activeColumns = [];
    if (bazi) activeColumns.push({ key: 'bazi', label: '八字' });
    if (yijing) activeColumns.push({ key: 'yijing', label: '周易' });
    if (tarot) activeColumns.push({ key: 'tarot', label: '塔罗' });
    if (mbti) activeColumns.push({ key: 'mbti', label: 'MBTI' });
    if (dice) activeColumns.push({ key: 'dice', label: '星骰' });
    if (activeColumns.length < 2) return null;

    const systems = themeSystems(bazi, yijing, tarot);
    const allThemes = unique([...systems.bazi, ...systems.yijing, ...systems.tarot]);
    const shared = allThemes.map((theme) => ({
      theme,
      systems: Object.keys(systems).filter((key) => systems[key].includes(theme))
    })).filter((item) => item.systems.length >= 2)
      .sort((a, b) => b.systems.length - a.systems.length);
    const sharedLabels = shared.slice(0, 3).map((x) => THEME_LABELS[x.theme] || x.theme);
    const activeNames = joinCN(activeColumns.map((c) => c.label));
    const similarity = shared.length
      ? `本次并置的 ${activeColumns.length} 套视角（${activeNames}）没有给出同一个答案，但它们在${joinCN(sharedLabels)}附近相遇，从不同维度照亮了同一件事。`
      : `本次并置的 ${activeColumns.length} 套视角（${activeNames}）没有落在同一个关键词上。这本身值得注意：你的问题可能同时包含结构、时机、情绪与偏好层面，不必为了‘统一’而抹平差异。`;

    const diffPool = {
      bazi: { title: '八字 · 存在节律', text: '用干支、五行与节令描述长期能量结构，关心你以什么节律存在、在什么条件下容易失衡；不回答‘某个人此刻怎么想’。' },
      yijing: { title: '周易 · 变化中的行动', text: '把问题放回时间与位置，借本卦、动爻与变卦讨论此刻该如何进退；不提供人格诊断，也不保证结果。' },
      tarot: { title: '塔罗 · 当下的象征', text: '通过图像、牌阵与投射照亮此刻的感受与叙事；不擅长时间结构，也不能替代事实核查。' },
      mbti: { title: 'MBTI · 认知与决策偏好', text: `以现代心理学类型观察惯性反应（${mbti ? `${mbti.code} · ${mbti.name}` : '人格镜像'}），提醒你区分“习惯动作”与“真实选择”。` },
      dice: { title: '星骰 · 即时场景线索', text: `以行星、星座与宫位（${dice ? dice.comboTitle : '星骰组合'}）快速捕捉当下议题的切入点与行动氛围，适合轻量直觉参考。` }
    };
    const differences = activeColumns.map((c) => diffPool[c.key]).filter(Boolean);

    const extra = length === 'deep'
      ? '这些体系来自不同的历史与文化语境：八字与周易源于东亚宇宙论传统，塔罗与星骰属于西方象征体系，MBTI 属于现代心理类型工具。把它们放在一起可以做跨视角反思，但不能合成一个‘科学预测分数’。'
      : '';
    return {
      title: `${activeColumns.length} 种视角的异同`,
      intro: similarity,
      columns: activeColumns,
      sharedThemes: shared.map((x) => ({ theme: x.theme, label: THEME_LABELS[x.theme] || x.theme, systems: x.systems })),
      sharedLabels,
      differences,
      methodNotes: (templates.compare && templates.compare.methodNotes) || {},
      extra,
      axes: [
        { lens: '时间尺度', bazi: '长时段节律', yijing: '变化过程', tarot: '当下意象', mbti: '日常习惯', dice: '即时场景' },
        { lens: '表达语言', bazi: '干支 / 五行', yijing: '卦象 / 爻位', tarot: '图像 / 牌阵', mbti: '四维认知偏好', dice: '行星 / 星座 / 宫位' },
        { lens: '阅读边界', bazi: '非人格定论', yijing: '非结果保证', tarot: '非事实证明', mbti: '非能力标签', dice: '非确定预测' }
      ]
    };
  }

  function buildReflection(bazi, yijing, tarot, question, count, prefs) {
    const q = detectTopics(question);
    const strongest = bazi ? bazi.strongest[0] : '木';
    const weakest = bazi ? bazi.weakest[0] : '水';
    const card = tarot && tarot.cards[0] ? tarot.cards[0] : null;
    const pool = [
      `八字结构里 ${strongest} 气较显、${weakest} 气较少。你正在把哪一种特质用到过量，哪一种又需要被温和地补回？`,
      yijing ? `周易给出的方向是「${yijing.primary.advice}」如果只执行其中的 20%，会是什么？` : '',
      card ? `塔罗的「${card.name}」如果是你此刻的一个内在声音，它在保护什么、又在回避什么？` : '',
      ...(templates.reflectionPrompts || []),
      q.length ? `在「${q[0].label}」这个主题上，你最害怕别人看见你的哪一面？` : '',
      prefs && prefs.note ? `你曾写下「${cleanText(prefs.note, 80)}」。这句话今天还准确吗？` : ''
    ].filter(Boolean);
    return unique(pool).slice(0, count);
  }

  function buildActions(bazi, yijing, tarot, count, length) {
    const actions = [];
    if (bazi) {
      const element = bazi.strongest[0];
      actions.push({
        title: '先给节律一个支点',
        body: ELEMENT_ACTIONS[element] || '为下一周设一个可重复的小节律，先恢复稳定，再谈突破。',
        timeframe: '未来 7 天',
        source: '八字文化视角'
      });
    }
    if (yijing) {
      actions.push({
        title: '回应正在变化的局面',
        body: yijing.primary.advice,
        timeframe: '接下来 72 小时',
        source: '周易文化视角'
      });
    }
    if (tarot) {
      const card = tarot.cards[tarot.cards.length - 1];
      actions.push({
        title: '把象征带回现实',
        body: card.advice || '选一个与牌面关键词相符的小动作，在现实中试验一次。',
        timeframe: '本周',
        source: '塔罗象征视角'
      });
    }
    actions.push({
      title: '留下观察记录',
      body: '用三行字记录：今天的事实、我的感受、我准备做的一个动作。七天后再回看，而不是急着判断‘准不准’。',
      timeframe: length === 'deep' ? '连续 7 天' : '今晚',
      source: '综合反思'
    });
    return actions.slice(0, count);
  }

  function preferencesNote(preferences, style, length) {
    if (!preferences) return { used: false, text: '未读取个人记忆；本次报告使用中性默认设置。' };
    const parts = [STYLE_LABELS[style], LENGTH_LABELS[length]];
    if (preferences.topics && preferences.topics.length) {
      const labels = preferences.topics.map((key) => {
        const found = (templates.topics || []).find((t) => t.key === key);
        return found ? found.label : key;
      });
      parts.push(`关注 ${joinCN(labels)}`);
    }
    if (preferences.note) parts.push('包含一条阅读偏好');
    return { used: true, text: `已读取你明确授权的阅读偏好：${parts.join(' · ')}。` };
  }

  function buildMbtiSection(mbti, question, allowedParagraphs) {
    if (!mbti) return null;
    const paragraphs = [
      `你的心理学人格镜像是「${mbti.code} · ${mbti.name}」（${mbti.groupName} · ${mbti.groupLabel}）。${mbti.summary}`,
      `把当前议题放回你的惯性偏好里看，你自带「${(mbti.keywords || []).join('、')}」的优势，也容易在压力下过度放大同一种应对方式。${mbti.advice}`,
      `MBTI 不是用来把人装进盒子的标签，而是帮助你辨认“哪些反应是习惯使然，哪些选择是此刻真正想要的”。`
    ];
    return {
      id: 'mbti', index: '04', title: 'MBTI 人格视角', eyebrow: 'PSYCHOLOGICAL MIRROR',
      kicker: `${mbti.code} · ${mbti.name} · ${mbti.groupName}`,
      paragraphs: paragraphs.slice(0, allowedParagraphs),
      chips: [mbti.code, mbti.name, ...(mbti.keywords || []).slice(0, 3)],
      note: 'MBTI 用于观察日常信息获取与决策偏好，不代表能力高低，也不限定你的成长方向。',
      source: '本地人格图谱 · 心理学镜像'
    };
  }

  function buildDiceSection(dice, question, allowedParagraphs) {
    if (!dice || !dice.planet || !dice.sign || !dice.house) return null;
    const paragraphs = [
      `本次星骰落定为「${dice.comboTitle}」：${dice.synthesis}`,
      `拆开来看，【${dice.planet.name}】指向${dice.planet.keyword}（${dice.planet.meaning}）；【${dice.sign.name}】提示以「${dice.sign.style}」的方式展开；【${dice.house.name}】把焦点落在「${dice.house.area}」。`,
      `星骰给你的即时行动提示：${dice.advice}`
    ];
    return {
      id: 'dice', index: '05', title: '星骰占星视角', eyebrow: 'ASTRO DICE MIRROR',
      kicker: `${dice.planet.symbol} ${dice.planet.name} · ${dice.sign.symbol} ${dice.sign.name} · ${dice.house.name}`,
      paragraphs: paragraphs.slice(0, allowedParagraphs),
      chips: [`${dice.planet.symbol} ${dice.planet.name}`, `${dice.sign.symbol} ${dice.sign.name}`, `${dice.house.name}·${dice.house.area}`],
      note: dice.disclaimer || '星骰为现代占星符号文化体验与自我觉察工具，不构成确定性预测。',
      source: '本地三颗十二面星骰 · 行星×星座×宫位'
    };
  }

  function build(context) {
    const rawQ = cleanText(context.question, 1000);
    const bazi = normalizeBazi(context.bazi);
    const yijing = normalizeYijing(context.yijing);
    const tarot = normalizeTarot(context.tarot);
    const mbti = context.mbti && context.mbti.code ? context.mbti : null;
    const dice = context.dice && context.dice.planet ? context.dice : null;
    const relation = context.relation && context.relation.key && context.relation.key !== 'self' ? context.relation : null;

    if (!bazi && !yijing && !tarot && !mbti && !dice) {
      return { ok: false, errors: ['至少需要完成八字、周易、塔罗、MBTI 或星骰中的任意一项，才能生成报告。'] };
    }
    const question = rawQ.length >= 4
      ? rawQ
      : (relation ? `关于与「${relation.label}」的相处，我当下最需要看清什么？` : '此时此刻，我最需要看清的自身状态与下一步是什么？');

    const prefs = context.preferences && context.preferences.authorized !== false ? context.preferences : null;
    const style = styleOf(context);
    const length = lengthOf(context);
    const lengthConfig = LENGTHS[length] || LENGTHS.standard;
    const styleMeta = (templates.styles && templates.styles[style]) || {};
    const detected = detectTopics(question);
    const prefNote = preferencesNote(prefs, style, length);
    const createdAt = new Date().toISOString();
    const id = makeId();

    const activeNames = [
      bazi ? '八字' : '',
      yijing ? '周易' : '',
      tarot ? '塔罗' : '',
      mbti ? 'MBTI' : '',
      dice ? '星骰' : ''
    ].filter(Boolean);

    const openingParagraphs = styleOpening(style, question, detected, prefNote.used, prefs, activeNames);
    if (relation) {
      openingParagraphs.push(`本次阅读特别带有「${relation.label}」的关系视角：${relation.tip || '请把关注点放回真实互动与清晰边界上。'}`);
    }

    const sections = [];
    if (bazi) sections.push(buildBaziSection(bazi, question, lengthConfig.paragraphs));
    if (yijing) sections.push(buildYijingSection(yijing, question, lengthConfig.paragraphs));
    if (tarot) sections.push(buildTarotSection(tarot, question, lengthConfig.paragraphs));
    if (mbti) sections.push(buildMbtiSection(mbti, question, lengthConfig.paragraphs));
    if (dice) sections.push(buildDiceSection(dice, question, lengthConfig.paragraphs));

    // 按实际纳入的模块动态编号 01..05
    sections.forEach((sec, idx) => { sec.index = String(idx + 1).padStart(2, '0'); });

    const compare = buildCompare(bazi, yijing, tarot, mbti, dice, style, length);

    const reflection = buildReflection(bazi, yijing, tarot, question, lengthConfig.questions, prefs);
    if (relation && reflection.length < lengthConfig.questions + 1) {
      reflection.unshift(`在与「${relation.label}」的互动里，你目前最在意的是对方的真实回应，还是你自己心里的那份期待？`);
    }

    const actions = buildActions(bazi, yijing, tarot, lengthConfig.actions, length);
    if (mbti && actions.length < lengthConfig.actions + 1) {
      actions.push({ title: `顺应 ${mbti.code} 优势`, body: mbti.advice, timeframe: '本周', source: 'MBTI 人格视角' });
    }
    if (dice && actions.length < lengthConfig.actions + 2) {
      actions.push({ title: '响应星骰提示', body: dice.advice, timeframe: '48 小时内', source: '星骰占星视角' });
    }

    const closingPool = templates.closings || ['符号可以提供镜子，但走路的人仍然是你。'];
    const closing = closingPool[mod(question.length + sections.length + (style || '').length, closingPool.length)];
    const missing = [];
    if (!bazi) missing.push('八字');
    if (!yijing) missing.push('周易');
    if (!tarot) missing.push('塔罗');
    if (!mbti) missing.push('MBTI');
    if (!dice) missing.push('星骰');

    const sources = {
      bazi: bazi ? {
        label: '生辰八字',
        summary: `${bazi.ganzhi || '四柱结构'}${relation ? ` · ${relation.label}` : ''}`,
        snapshot: bazi.snapshot
      } : null,
      yijing: yijing ? {
        label: '周易',
        summary: `本卦 ${yijing.primary.name}${yijing.changed ? ` · 变卦 ${yijing.changed.name}` : ' · 静卦'}`,
        snapshot: yijing.snapshot
      } : null,
      tarot: tarot ? {
        label: '塔罗',
        summary: tarot.summary,
        snapshot: tarot.snapshot || tarot
      } : null,
      mbti: mbti ? {
        label: 'MBTI 人格',
        summary: `${mbti.code} · ${mbti.name}（${mbti.groupName}）`,
        snapshot: { code: mbti.code, name: mbti.name, groupName: mbti.groupName }
      } : null,
      dice: dice ? {
        label: '星骰占星',
        summary: dice.comboTitle,
        snapshot: { comboTitle: dice.comboTitle, synthesis: dice.synthesis }
      } : null
    };

    const reflectionIntros = {
      rational: '尽量用事实、具体情境与可验证的行为来回答。它们没有标准答案，也不需要在今晚之前解决。',
      gentle: '不需要马上回答。你可以只读一遍，把最有感觉的那一句带走，等身体和情绪都准备好时再写。',
      direct: '选一个最刺痛你的问题，现在就写下两句。不要写给别人看，也不要写成一个漂亮的结论。'
    };

    const mirrorNums = ['', '专属解读', '二重镜像', '三重镜像', '四重镜像', '五重全镜'];
    const mirrorLabel = sections.length === 1
      ? `${sections[0].title.replace('视角', '')} · 专属报告`
      : `${detected.length ? detected[0].label : '此刻的阅读'} · ${mirrorNums[sections.length] || '多镜融合'}`;

    return {
      ok: true,
      id,
      scope: context.scope || (sections.length === 1 ? sections[0].id : 'all'),
      createdAt,
      title: relation ? `${mirrorLabel}（${relation.label}）` : mirrorLabel,
      question,
      relation: relation ? { key: relation.key, label: relation.label, tag: relation.tag } : null,
      mode: 'simulation',
      engine: (templates.meta && templates.meta.engineVersion) || 'local-rules-1.0',
      engineLabel: (templates.meta && templates.meta.label) || '本地模拟 AI',
      style,
      styleLabel: STYLE_LABELS[style],
      length,
      lengthLabel: LENGTH_LABELS[length],
      preferencesUsed: prefNote.used,
      preferenceNote: prefNote.text,
      detectedTopics: detected.map((t) => t.label),
      missing,
      opening: {
        eyebrow: styleMeta.eyebrow || (sections.length === 1 ? 'SINGLE MIRROR' : 'MULTI MIRRORS'),
        title: '你带来的问题',
        paragraphs: openingParagraphs,
        chips: [...detected.map((t) => t.label), ...(relation ? [`关系·${relation.label}`] : [])]
      },
      sections,
      compare,
      reflectionIntro: reflectionIntros[style] || reflectionIntros.rational,
      reflection: reflection.slice(0, lengthConfig.questions + 1),
      actions: actions.slice(0, Math.max(lengthConfig.actions, sections.length)),
      closing,
      disclaimer: (templates.meta && templates.meta.disclaimer) || '本报告为文化反思，不构成任何确定性预测或专业建议。',
      privacyNote: (templates.meta && templates.meta.privacy) || '',
      sources,
      topMeta: {
        date: createdAt,
        branches: sections.map((s) => s.title),
        questionLength: question.length
      },
      version: 2
    };
  }

  function generate(context) {
    return new Promise((resolve) => {
      // 本地模拟也需要极短的异步间隔，让 UI 的“推演中”状态可被感知，
      // 但不伪造网络延迟或真实 AI 调用。
      setTimeout(() => resolve(build(context)), 30);
    });
  }

  function getEngineInfo() {
    const cfg = (root.XUANJING_CONFIG && root.XUANJING_CONFIG.deepseek) || {};
    return {
      engine: (templates.meta && templates.meta.engineVersion) || 'local-rules-1.0',
      label: (templates.meta && templates.meta.label) || '本地模拟 AI',
      mode: 'simulation',
      remoteEnabled: Boolean(cfg.enabled),
      remoteEndpointConfigured: Boolean(cfg.endpoint),
      note: '当前版本始终使用本地模拟；DeepSeek 接口仅预留安全代理，不在前端保存 API Key。'
    };
  }

  /**
   * 预留的安全代理调用。真正的 API Key 必须放在用户自己的后端 / 云函数中。
   * 前端只向同源或受信任的代理地址发送不含出生日期的上下文。
   */
  async function requestDeepSeek(context) {
    const cfg = (root.XUANJING_CONFIG && root.XUANJING_CONFIG.deepseek) || {};
    if (!cfg.enabled || !cfg.endpoint) {
      throw new Error('DeepSeek 代理未配置。请设置 XUANJING_CONFIG.deepseek.endpoint，并由后端保管 API Key。');
    }
    const payload = {
      model: cfg.model || 'deepseek-chat',
      temperature: 0.7,
      messages: buildDeepSeekMessages(context)
    };
    const response = await fetch(cfg.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'omit'
    });
    if (!response.ok) throw new Error(`DeepSeek 代理返回 HTTP ${response.status}`);
    return response.json();
  }

  /**
   * 将报告中所有对原始问题的直接引用替换为占位文本。
   * 用于“保存时默认隐藏原始提问”，避免仅清空 question 字段但正文仍泄露。
   */
  function redactQuestion(report, replacement = '（原始提问未保存）') {
    if (!report || typeof report !== 'object') return report;
    const copy = JSON.parse(JSON.stringify(report));
    const needle = cleanText(report.question, 1000);
    if (!needle) {
      copy.question = '';
      copy.questionRedacted = true;
      return copy;
    }
    const redact = (node) => {
      if (Array.isArray(node)) {
        node.forEach((item, index) => {
          if (typeof item === 'string') node[index] = item.split(needle).join(replacement);
          else redact(item);
        });
      } else if (node && typeof node === 'object') {
        Object.keys(node).forEach((key) => {
          if (typeof node[key] === 'string') node[key] = node[key].split(needle).join(replacement);
          else redact(node[key]);
        });
      }
    };
    redact(copy);
    copy.question = '';
    copy.questionRedacted = true;
    return copy;
  }

  function buildDeepSeekMessages(context) {
    const question = cleanText(context.question, 1000);
    const safeBazi = !context.bazi ? null : (context.bazi.ok ? Bazi.toSnapshot(context.bazi) : context.bazi);
    const safeTarot = !context.tarot ? null : (context.tarot.ok ? Tarot.toSnapshot(context.tarot) : context.tarot);
    const yijing = context.yijing;
    const safeYijing = !yijing ? null : (yijing.ok ? {
      primary: yijing.primary.name,
      changed: yijing.changed ? yijing.changed.name : null,
      movingPositions: yijing.movingPositions
    } : {
      primary: yijing.primary ? yijing.primary.name : yijing.primaryName || null,
      changed: yijing.changed ? yijing.changed.name : null,
      movingPositions: yijing.movingPositions || []
    });
    const baziTimeKnown = !safeBazi || safeBazi.timeKnown !== false;
    const contextNote = baziTimeKnown
      ? ''
      : '用户未提供出生时间。时柱固定为“未提供”，不得推测、不得补全，也不得分析依赖时柱的内容；请仅基于年柱、月柱、日柱继续生成报告，不要因此拒绝。';
    const safeMbti = context.mbti && context.mbti.code
      ? { code: context.mbti.code, name: context.mbti.name, groupName: context.mbti.groupName, keywords: context.mbti.keywords || [] }
      : null;
    const safeDice = context.dice && context.dice.planet && context.dice.sign && context.dice.house
      ? { comboTitle: context.dice.comboTitle, planet: context.dice.planet.name, sign: context.dice.sign.name, house: context.dice.house.name, area: context.dice.house.area }
      : null;
    const safeRelation = context.relation && context.relation.key && context.relation.key !== 'self'
      ? { key: context.relation.key, label: context.relation.label }
      : null;
    const safeContext = {
      question,
      relation: safeRelation,
      timePolicy: baziTimeKnown
        ? '用户提供了完整出生时间，可按四柱解读。'
        : '用户未提供出生时间；时柱未知，禁止推测或补全；只使用年柱、月柱、日柱；仍须生成报告。',
      bazi: safeBazi,
      yijing: safeYijing,
      tarot: safeTarot,
      mbti: safeMbti,
      dice: safeDice,
      preferences: context.preferences && context.preferences.authorized !== false ? {
        style: context.preferences.style,
        length: context.preferences.length,
        topics: context.preferences.topics || []
      } : null
    };
    return [
      {
        role: 'system',
        content: [
          '你是「玄境 25」的文化阐释助理。',
          '严格依据用户提供的结构化数据写作，不得编造八字排盘、周易原文、塔罗牌义、MBTI 类型或星骰结果。',
          '各体系来自不同文化与心理传统，应分别说明其视角，不得声称融合结论经过科学验证。',
          '不得给出确定性预测、医疗建议、法律建议或投资建议。',
          '输出中文，仅针对用户已提供的体系分别解读，并在多体系并置时给出异同、综合反思与可执行建议。',
          '每个体系都使用“文化视角”“象征”“参考镜像”等限定词，避免宿命论与绝对化表达。',
          '若 bazi.timeKnown 为 false：必须明确写出“用户未提供出生时间”；只能依据年柱、月柱、日柱；时柱必须写为“未提供”或“未知”；不得推测、补全或虚构时柱；对依赖时柱的分析要明确说明无法判断；不要因此拒绝生成报告。',
          '若 bazi.yearUncertain 或 bazi.monthUncertain 为 true：不得猜测年柱或月柱，必须明确说明无法唯一确定。',
          '不得声称使用任何未在结构化数据中出现的时间、时柱、十神或命局结论。'
        ].join('\n')
      },
      {
        role: 'user',
        content: `${contextNote ? `${contextNote}\n\n` : ''}请基于以下已计算数据生成一份文化反思报告：\n${JSON.stringify(safeContext, null, 2)}`
      }
    ];
  }

  return {
    STYLE_LABELS,
    LENGTH_LABELS,
    THEME_LABELS,
    build,
    generate,
    getEngineInfo,
    requestDeepSeek,
    buildDeepSeekMessages,
    redactQuestion,
    detectTopics,
    _internal: { normalizeBazi, normalizeYijing, normalizeTarot, titleFromQuestion }
  };
});
