/**
 * 玄境 25 · MBTI 十六型人格（心理学镜像）
 * ------------------------------------------------------------
 * 纯逻辑与数据模块，不依赖 DOM，可直接复用至微信小程序。
 * 用作现代心理学的第四面镜子，与东方历法、周易、塔罗并置反思。
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.MBTI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const GROUPS = {
    NT: { key: 'NT', name: '分析家', label: '理性与架构', tone: 'purple', color: '#bfa6e6' },
    NF: { key: 'NF', name: '外交家', label: '共情与意义', tone: 'jade', color: '#8bb9a5' },
    SJ: { key: 'SJ', name: '守护者', label: '秩序与承诺', tone: 'tide', color: '#7faebe' },
    SP: { key: 'SP', name: '探险家', label: '体验与行动', tone: 'gold', color: '#d7bc89' }
  };

  const TYPES = [
    { id: 0, code: 'INTJ', name: '建筑师', group: 'NT', glyph: '策', keywords: ['长远推演', '独立架构', '本质洞察'], summary: '习惯在喧嚣之外先看清系统结构，用冷静的长期视角拆解问题。', advice: '给你的理性蓝图留出一份允许“试错”与人情温度的余地。' },
    { id: 1, code: 'INTP', name: '逻辑学家', group: 'NT', glyph: '思', keywords: ['好奇解构', '逻辑自洽', '思想实验'], summary: '喜欢追问表象背后的底层原理，比起急着表态更在意是否想透。', advice: '想法不必等到 100% 完美才落地，先做一次最小验证。' },
    { id: 2, code: 'ENTJ', name: '指挥官', group: 'NT', glyph: '决', keywords: ['目标导向', '果断推进', '统筹全局'], summary: '天生善于把混沌变成秩序，面对挑战第一反应是寻找突破路径。', advice: '推进节奏很快时，偶尔慢半拍倾听情绪，反而能少走弯路。' },
    { id: 3, code: 'ENTP', name: '辩论家', group: 'NT', glyph: '变', keywords: ['破界联想', '思维敏捷', '多元可能'], summary: '擅长在别人觉得理所当然的地方发现新角度，热爱脑力碰撞。', advice: '在众多灵感里挑出最打动你的那一个，给它一段专注收口的时间。' },

    { id: 4, code: 'INFJ', name: '提倡者', group: 'NF', glyph: '觉', keywords: ['深层共情', '意义追寻', '静水深流'], summary: '对人心的细微变化极为敏锐，渴望把内在的理想温和地落到现实。', advice: '照顾他人感受之前，记得先替自己的能量拉好边界。' },
    { id: 5, code: 'INFP', name: '调停者', group: 'NF', glyph: '诗', keywords: ['真诚内核', '价值坚守', '温柔想象'], summary: '内心有一套不轻易妥协的价值罗盘，珍视纯粹的情感与真实表达。', advice: '不必苛求一切都契合理想，允许自己从一件小而具体的事开始。' },
    { id: 6, code: 'ENFJ', name: '主人公', group: 'NF', glyph: '曜', keywords: ['凝聚人心', '温暖鼓舞', '使命驱动'], summary: '能自然照见他人的潜能，愿意用热情与行动力把大家连在一起。', advice: '你不必为所有人的期待负责，偶尔也要允许自己被照顾。' },
    { id: 7, code: 'ENFP', name: '竞选者', group: 'NF', glyph: '燃', keywords: ['灵感丰沛', '自由真诚', '热忱探索'], summary: '对世界保持鲜活的好奇，总能在人与故事之间点亮新的火花。', advice: '给跳跃的灵感配一个简单锚点，让热情沉淀成可见的成果。' },

    { id: 8, code: 'ISTJ', name: '物流师', group: 'SJ', glyph: '守', keywords: ['言出必行', '扎实可靠', '清晰秩序'], summary: '信奉事实与积累，习惯把承诺拆解成一步步稳妥可核对的行动。', advice: '在遵循成熟经验的同时，不妨给意外的新方法开一扇小窗。' },
    { id: 9, code: 'ISFJ', name: '守卫者', group: 'SJ', glyph: '护', keywords: ['细腻体贴', '润物无声', '长情笃定'], summary: '记住别人忽略的细节，用安静而持久的方式守护在意的人和事。', advice: '把你对别人的温柔分一半给自己，勇敢说出你的真实需求。' },
    { id: 10, code: 'ESTJ', name: '总经理', group: 'SJ', glyph: '纲', keywords: ['高效执行', '规则清晰', '担当务实'], summary: '看重效率与结果，面对复杂局面总能迅速定下标准并推动执行。', advice: '在追求确定性的过程中，试着接纳一点“暂时没有标准答案”的留白。' },
    { id: 11, code: 'ESFJ', name: '执政官', group: 'SJ', glyph: '和', keywords: ['热忱周到', '社群连接', '温暖协同'], summary: '擅长营造融洽氛围，乐于通过实际行动让身边的人感到安心。', advice: '维系和谐固然可贵，但无需为了迎合而委屈自己内心的真实判断。' },

    { id: 12, code: 'ISTP', name: '鉴赏家', group: 'SP', glyph: '匠', keywords: ['冷静实操', '临机应变', '崇尚自由'], summary: '在动手与实践中理解世界，面对突发状况往往比旁人更沉着。', advice: '如果心里有了清晰的判断，不妨多向身边人分享一步你的想法。' },
    { id: 13, code: 'ISFP', name: '探险家', group: 'SP', glyph: '韵', keywords: ['审美敏锐', '活在当下', '柔和独立'], summary: '用感官与直觉感受生活质地，在安静中保有自己独特的节奏与品位。', advice: '信任你对美与舒适的直觉，但关键节点别忘了为未来留好余量。' },
    { id: 14, code: 'ESTP', name: '企业家', group: 'SP', glyph: '锋', keywords: ['当机立断', '鲜活敏锐', '破局实干'], summary: '擅长在变化中迅速捕捉机会，边做边调整是你最顺手的节奏。', advice: '踩下油门前花三分钟看看长远方向，能让你的冲劲更有回报。' },
    { id: 15, code: 'ESFP', name: '表演者', group: 'SP', glyph: '悦', keywords: ['明亮感染', '乐于分享', '体验当下'], summary: '自带让人放松的生命力，善于把平凡日常过出鲜活的烟火气。', advice: '在尽情体验当下的同时，把真正重要的小目标稳稳放进口袋。' }
  ];

  const byCode = new Map(TYPES.map((t) => [t.code, t]));
  const byId = new Map(TYPES.map((t) => [t.id, t]));

  // 4 道轻量化直觉快测题（每题决定一个维度），用于不知道自己 MBTI 的用户快速感知
  const QUICK_QUIZ = [
    {
      dim: 'EI',
      question: '忙碌了一整周，哪种方式更能帮你回血？',
      a: { val: 'E', label: '约熟人聊聊天、出去逛逛，在互动中恢复能量' },
      b: { val: 'I', label: '关掉消息独自待着，安静放空或沉浸在自己的事里' }
    },
    {
      dim: 'SN',
      question: '面对一个全新的陌生机会，你第一反应更关注？',
      a: { val: 'S', label: '具体的细节、现有条件和眼下能不能落地' },
      b: { val: 'N', label: '背后的趋势、隐喻和未来可能展开的想象空间' }
    },
    {
      dim: 'TF',
      question: '朋友向你倾诉纠结时，你更自然会先做什么？',
      a: { val: 'T', label: '帮 TA 拆解利弊、理清客观逻辑和可行选项' },
      b: { val: 'F', label: '先接住 TA 的情绪感受，再站在 TA 的立场共情' }
    },
    {
      dim: 'JP',
      question: '安排一次短途旅行，你更偏爱哪种节奏？',
      a: { val: 'J', label: '提前定好大致行程和备选，心中有底才踏实' },
      b: { val: 'P', label: '只定大方向，到了当地随心情和偶遇灵活决定' }
    }
  ];

  function all() { return TYPES.slice(); }
  function groups() { return Object.values(GROUPS); }
  function getByCode(code) { return byCode.get(String(code || '').toUpperCase().trim()) || null; }
  function getById(id) { return byId.get(Number(id)) || null; }
  function getGroup(groupKey) { return GROUPS[groupKey] || GROUPS.NT; }

  function enrich(type) {
    if (!type) return null;
    const g = getGroup(type.group);
    return Object.assign({}, type, {
      groupName: g.name,
      groupLabel: g.label,
      tone: g.tone,
      color: g.color,
      fullLabel: `${type.code} · ${type.name}`
    });
  }

  function resolve(codeOrId) {
    if (typeof codeOrId === 'number' || /^\d+$/.test(String(codeOrId))) {
      return enrich(getById(Number(codeOrId)));
    }
    return enrich(getByCode(codeOrId));
  }

  function fromQuiz(answers) {
    if (!answers || !answers.EI || !answers.SN || !answers.TF || !answers.JP) return null;
    return resolve(`${answers.EI}${answers.SN}${answers.TF}${answers.JP}`);
  }

  return {
    GROUPS,
    QUICK_QUIZ,
    all: () => TYPES.map(enrich),
    groups,
    getByCode: (c) => enrich(getByCode(c)),
    getById: (id) => enrich(getById(id)),
    resolve,
    fromQuiz
  };
});
