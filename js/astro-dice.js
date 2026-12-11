/**
 * 玄境 25 · 星骰（占星骰子 / Astro Dice，模仿「测测」核心玩法）
 * ------------------------------------------------------------
 * 纯逻辑与数据模块，零 DOM 依赖，可直接复制到微信小程序 core/astro-dice.js 复用。
 * 三颗 12 面骰子：行星（做什么能量） × 星座（用什么方式） × 宫位（发生在哪个领域）。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.AstroDice = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PLANETS = [
    { id: 0, name: '太阳', en: 'Sun', symbol: '☉', keyword: '核心自我与光彩', meaning: '代表主动意志、焦点所在与被看见的渴望，提示这件事值得你坦然站在台前。', color: '#f4cf7a' },
    { id: 1, name: '月亮', en: 'Moon', symbol: '☽', keyword: '情绪与安全感', meaning: '代表内心真实感受、依恋需求与直觉波动，答案藏在你的情绪反应里。', color: '#b7d4ff' },
    { id: 2, name: '水星', en: 'Mercury', symbol: '☿', keyword: '沟通与信息', meaning: '代表表达、思考、消息往来与细节核对，适合先聊清楚再做判断。', color: '#7ce8dc' },
    { id: 3, name: '金星', en: 'Venus', symbol: '♀', keyword: '吸引与愉悦', meaning: '代表好感、审美、亲密互动与价值交换，强调顺滑、欣赏与互相吸引。', color: '#ff9ec4' },
    { id: 4, name: '火星', en: 'Mars', symbol: '♂', keyword: '冲动与行动', meaning: '代表行动力、直率、竞争或摩擦，提示需要果断迈出一步，同时留意火气。', color: '#ff8a6b' },
    { id: 5, name: '木星', en: 'Jupiter', symbol: '♃', keyword: '扩张与好运', meaning: '代表机会、乐观、贵人助力与更大格局，鼓励你把视野放宽一点。', color: '#e6b8ff' },
    { id: 6, name: '土星', en: 'Saturn', symbol: '♄', keyword: '现实与考验', meaning: '代表责任、延迟、边界与长期积累，慢一点反而更稳，切忌急功近利。', color: '#b4bcc8' },
    { id: 7, name: '天王星', en: 'Uranus', symbol: '♅', keyword: '突变与破界', meaning: '代表意料之外的转折、独立与打破常规，按老办法走不通，试试新路径。', color: '#6ee7ff' },
    { id: 8, name: '海王星', en: 'Neptune', symbol: '♆', keyword: '浪漫与迷雾', meaning: '代表想象力、滤镜、共情与模糊边界，既动人也容易理想化，需核对事实。', color: '#9ea8ff' },
    { id: 9, name: '冥王星', en: 'Pluto', symbol: '♇', keyword: '深度与蜕变', meaning: '代表强烈执念、彻底翻篇与深层重构，触及真正重要的底层议题。', color: '#d482b8' },
    { id: 10, name: '北交点', en: 'North Node', symbol: '☊', keyword: '成长方向', meaning: '代表虽然陌生但值得尝试的新课题，跨出舒适区会带来长期成长。', color: '#86ebb6' },
    { id: 11, name: '南交点', en: 'South Node', symbol: '☋', keyword: '惯性与旧模式', meaning: '代表熟悉却容易重复消耗的旧习惯，提醒你识别惯性、适度放下。', color: '#d8bc90' }
  ];

  const SIGNS = [
    { id: 0, name: '白羊座', symbol: '♈', element: '火', style: '直接、炽热、想到就做', meaning: '以坦率、干脆、不绕弯子的方式推进，重在抢占先机与真诚表达。' },
    { id: 1, name: '金牛座', symbol: '♉', element: '土', style: '稳健、慢热、重质感', meaning: '以踏实、耐心、看重实际行动与长期兑现的方式展开，急不得。' },
    { id: 2, name: '双子座', symbol: '♊', element: '风', style: '灵动、好奇、多线沟通', meaning: '以轻松聊天、交换信息、保持弹性与新鲜感的方式互动。' },
    { id: 3, name: '巨蟹座', symbol: '♋', element: '水', style: '细腻、保护、重归属', meaning: '以温柔照顾、情绪试探与防御壳的方式呈现，需要先建立信任。' },
    { id: 4, name: '狮子座', symbol: '♌', element: '火', style: '大方、耀眼、重认可', meaning: '以自信、热情、渴望被肯定和仪式感的方式表达。' },
    { id: 5, name: '处女座', symbol: '♍', element: '土', style: '细致、挑剔、求精准', meaning: '以观察细节、反复权衡、务实修正的方式处理，留意别过度内耗。' },
    { id: 6, name: '天秤座', symbol: '♎', element: '风', style: '优雅、权衡、求和谐', meaning: '以礼貌体面、双向衡量、寻找平衡点的方式互动，避免硬碰硬。' },
    { id: 7, name: '天蝎座', symbol: '♏', element: '水', style: '深沉、敏锐、全情投入', meaning: '以高度专注、洞察试探、不轻易交底但一旦认定就很深的方式展开。' },
    { id: 8, name: '射手座', symbol: '♐', element: '火', style: '洒脱、乐观、向往自由', meaning: '以坦荡、爱玩、看重精神共鸣与呼吸感的方式推进，别绑太紧。' },
    { id: 9, name: '摩羯座', symbol: '♑', element: '土', style: '克制、务实、目标明确', meaning: '以冷静、低表达高行动、看重长期结果与现实规划的方式呈现。' },
    { id: 10, name: '水瓶座', symbol: '♒', element: '风', style: '抽离、独特、重同频', meaning: '以理性、忽近忽远、看重灵魂默契与个人空间的方式相处。' },
    { id: 11, name: '双鱼座', symbol: '♓', element: '水', style: '柔软、浪漫、凭直觉', meaning: '以氛围感、共情、顺其自然与微醺般的想象力推进。' }
  ];

  const HOUSES = [
    { id: 1, name: '第 1 宫', area: '自我与第一印象', meaning: '聚焦在你自身的态度、外在状态与主动选择，主动权在你手里。' },
    { id: 2, name: '第 2 宫', area: '价值与安全感', meaning: '聚焦在金钱资源、自我价值感与“值不值得投入”的现实考量。' },
    { id: 3, name: '第 3 宫', area: '沟通与日常互动', meaning: '聚焦在微信聊天、日常交流、短途出行或一次关键对话。' },
    { id: 4, name: '第 4 宫', area: '家庭与内心港湾', meaning: '聚焦在私密情绪、原生家庭、居住环境与内心深处的安定感。' },
    { id: 5, name: '第 5 宫', area: '心动、恋爱与创作', meaning: '聚焦在暧昧拉扯、Crush 悸动、玩乐约会与自我表达的愉悦感。' },
    { id: 6, name: '第 6 宫', area: '日常、工作与节律', meaning: '聚焦在具体事务、工作细节、生活习惯与点滴付出的服务感。' },
    { id: 7, name: '第 7 宫', area: '一对一亲密与合作', meaning: '聚焦在伴侣关系、明确承诺、合作搭档与彼此镜像的平等互动。' },
    { id: 8, name: '第 8 宫', area: '深层纠葛与秘密', meaning: '聚焦在强烈情绪、隐秘心事、资源共享与突破表层的深度连接。' },
    { id: 9, name: '第 9 宫', area: '远方、学习与三观', meaning: '聚焦在视野拓展、异地/旅行、进修提升与精神理念的契合度。' },
    { id: 10, name: '第 10 宫', area: '事业与公开身份', meaning: '聚焦在职业发展、外界评价、阶段目标与长期社会角色。' },
    { id: 11, name: '第 11 宫', area: '朋友、圈子与愿景', meaning: '聚焦在友情、共同好友圈、社交互动与从朋友走向更多可能。' },
    { id: 12, name: '第 12 宫', area: '暗恋、潜意识与留白', meaning: '聚焦在藏在心底没说出口的想法、暗中观察、独处消化与休整。' }
  ];

  const TOPICS = [
    { key: 'crush', label: 'Crush / 心动' },
    { key: 'love', label: '感情 / 关系' },
    { key: 'career', label: '事业 / 学业' },
    { key: 'choice', label: '选择 / 决定' },
    { key: 'mood', label: '今日状态' }
  ];

  function roll(randomFn, opts = {}) {
    const rng = typeof randomFn === 'function' ? randomFn : Math.random;
    const planet = PLANETS[Math.floor(rng() * PLANETS.length)];
    const sign = SIGNS[Math.floor(rng() * SIGNS.length)];
    const house = HOUSES[Math.floor(rng() * HOUSES.length)];
    const topic = opts.topic || 'crush';
    const question = String(opts.question || '').trim().slice(0, 120);

    const comboTitle = `${planet.name} · ${sign.name} · ${house.name}`;
    const synthesis = `在「${house.area}」这个场景里，这股能量由【${planet.name}（${planet.keyword}）】主导，并以【${sign.name}（${sign.style}）】的方式流露出来。`;
    const advice = buildAdvice(planet, sign, house, topic);

    return {
      ok: true,
      id: `dice-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      rolledAt: new Date().toISOString(),
      planet,
      sign,
      house,
      topic,
      question,
      comboTitle,
      synthesis,
      advice,
      disclaimer: '星骰为现代占星符号文化体验与自我觉察工具，不构成确定性预测。'
    };
  }

  function buildAdvice(planet, sign, house, topic) {
    if (topic === 'crush' || topic === 'love') {
      if ([3, 5, 7, 11].includes(house.id)) {
        return `先用「${sign.style.split('、')[0]}」的节奏在${house.area}上递出一个轻松的小信号，观察对方的回应，比独自猜想更有效。`;
      }
      if (house.id === 12) {
        return `当前落在 12 宫，心意可能还藏在水面下。不必急着摊牌，先借${planet.keyword}温和靠近，给彼此留出安全空间。`;
      }
    }
    return `把注意力先放回「${house.area}」，顺着${sign.name}「${sign.style.split('、')[0]}」的风格，围绕${planet.keyword}做一个具体的小动作。`;
  }

  return {
    PLANETS,
    SIGNS,
    HOUSES,
    TOPICS,
    roll
  };
});
