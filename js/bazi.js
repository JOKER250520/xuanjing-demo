/**
 * 玄境 25 · 生辰八字（四柱）本地计算引擎
 * ------------------------------------------------------------
 * 这是一个独立、可测试的文化演示引擎，不调用 AI、不访问网络。
 *
 * 采用的规则（页面也会明示）：
 * 1. 输入公历日期、当地时间与固定时区偏移（不自动处理夏令时）。
 * 2. 年柱以立春为界。
 * 3. 月柱以太阳黄经每 15° 的「节」为界（立春起寅月）。
 * 4. 日柱以儒略日数推算六十甲子。
 * 5. 时柱按「五鼠遁」；日界可选 00:00 民用日或 23:00 子初换日。
 * 6. 太阳黄经采用 Meeus 低精度视黄经公式，节气边界通常可精确到分钟量级，
 *    但并非专业天文历书；临近节气边界会给出提醒。
 *
 * 结果用于文化展示与自我反思，不是命理诊断，也不构成确定预测。
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.Bazi = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const DAY_MS = 86400000;
  const HOUR_MS = 3600000;
  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const ELEMENTS = ['木', '火', '土', '金', '水'];
  const STEM_ELEMENT = {
    甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土',
    己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水'
  };
  const STEM_YINYANG = {
    甲: '阳', 乙: '阴', 丙: '阳', 丁: '阴', 戊: '阳',
    己: '阴', 庚: '阳', 辛: '阴', 壬: '阳', 癸: '阴'
  };
  const BRANCH_ELEMENT = {
    子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
    午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水'
  };
  const BRANCH_YINYANG = {
    子: '阳', 丑: '阴', 寅: '阳', 卯: '阴', 辰: '阳', 巳: '阴',
    午: '阳', 未: '阴', 申: '阳', 酉: '阴', 戌: '阳', 亥: '阴'
  };
  const HIDDEN_STEMS = {
    子: ['癸'], 丑: ['己', '癸', '辛'], 寅: ['甲', '丙', '戊'], 卯: ['乙'],
    辰: ['戊', '乙', '癸'], 巳: ['丙', '庚', '戊'], 午: ['丁', '己'], 未: ['己', '丁', '乙'],
    申: ['庚', '壬', '戊'], 酉: ['辛'], 戌: ['戊', '辛', '丁'], 亥: ['壬', '甲']
  };
  const STEM_PROFILES = {
    甲: '如乔木向上，重视方向与成长空间，也容易把责任扛得过早。',
    乙: '如藤蔓柔韧，擅长借力与适应，也需要清楚自己的边界。',
    丙: '如太阳外放，愿意照亮他人，需留意能量分配与被看见的渴望。',
    丁: '如灯火专注，感受细腻、洞察力强，需防止内在耗损。',
    戊: '如山地厚重，可靠、有承载力，也要防止过度固定。',
    己: '如田园包容，善于整合资源，需留意过度照顾与自我忽略。',
    庚: '如金属果断，重原则与效率，需为关系保留温度。',
    辛: '如珠玉精细，重视品质与分寸，需防止自我苛责。',
    壬: '如江海流动，视野开阔、适应力强，需为方向建立堤岸。',
    癸: '如雨露渗透，敏感而有滋养力，需保护自己的能量边界。'
  };
  const BRANCH_PROFILES = {
    子: '水的深流，象征潜藏、直觉与周期起点。',
    丑: '湿土蓄藏，象征耐心、积累与缓慢转暖。',
    寅: '初春木气，象征启动、勇气与生长。',
    卯: '仲春之木，象征舒展、关系与审美。',
    辰: '湿土含木，象征转换、整合与过渡。',
    巳: '初夏火气，象征表达、洞察与热度。',
    午: '盛夏之火，象征高峰、显明与消耗。',
    未: '燥土含火，象征收束、滋养与调和。',
    申: '初秋金气，象征判断、效率与变化。',
    酉: '仲秋之金，象征精炼、边界与完成。',
    戌: '燥土藏火，象征守护、责任与收尾。',
    亥: '初冬之水，象征包容、休息与潜流。'
  };
  const PHASES = {
    木: { 木: '旺', 火: '相', 水: '休', 金: '囚', 土: '死' },
    火: { 火: '旺', 土: '相', 木: '休', 水: '囚', 金: '死' },
    土: { 土: '旺', 金: '相', 火: '休', 木: '囚', 水: '死' },
    金: { 金: '旺', 水: '相', 土: '休', 火: '囚', 木: '死' },
    水: { 水: '旺', 木: '相', 金: '休', 土: '囚', 火: '死' }
  };
  const PHASE_TEXT = {
    旺: '当令之气，容易被看见，也容易过强。',
    相: '受当令之气所生，具有顺势展开的潜力。',
    休: '生养当令之气后自身暂歇，适合恢复与观察。',
    囚: '受当令之气所克，宜收敛锋芒、保存实力。',
    死: '被当令之气耗尽，提示需要补给而非继续输出。'
  };
  const TIMEZONES = [
    { value: 8, label: '中国标准时间 · UTC+08:00', hint: '北京 / 上海 / 广州' },
    { value: 9, label: '日本标准时间 · UTC+09:00', hint: '东京 / 首尔' },
    { value: 7, label: '中南半岛时间 · UTC+07:00', hint: '曼谷 / 河内' },
    { value: 0, label: '格林尼治标准时间 · UTC+00:00', hint: '伦敦（冬令时）' },
    { value: 1, label: '中欧时间 · UTC+01:00', hint: '柏林 / 巴黎（冬令时）' },
    { value: -5, label: '北美东部时间 · UTC-05:00', hint: '纽约（冬令时）' },
    { value: -8, label: '北美太平洋时间 · UTC-08:00', hint: '洛杉矶（冬令时）' },
    { value: 10, label: '澳东标准时间 · UTC+10:00', hint: '悉尼（冬令时）' },
    { value: 5.5, label: '印度标准时间 · UTC+05:30', hint: '新德里' }
  ];
  const RULES = [
    { key: 'zi00', label: '00:00 民用日换日', hint: '与多数万年历的日柱一致，推荐初次体验使用。' },
    { key: 'zi23', label: '23:00 子初换日', hint: '部分子平法流派以子时初刻作为新一日。' }
  ];
  const SOLAR_TERMS = [
    { name: '小寒', lon: 285, month: 1, day: 5 }, { name: '大寒', lon: 300, month: 1, day: 20 },
    { name: '立春', lon: 315, month: 2, day: 4 }, { name: '雨水', lon: 330, month: 2, day: 19 },
    { name: '惊蛰', lon: 345, month: 3, day: 5 }, { name: '春分', lon: 0, month: 3, day: 20 },
    { name: '清明', lon: 15, month: 4, day: 5 }, { name: '谷雨', lon: 30, month: 4, day: 20 },
    { name: '立夏', lon: 45, month: 5, day: 5 }, { name: '小满', lon: 60, month: 5, day: 21 },
    { name: '芒种', lon: 75, month: 6, day: 5 }, { name: '夏至', lon: 90, month: 6, day: 21 },
    { name: '小暑', lon: 105, month: 7, day: 7 }, { name: '大暑', lon: 120, month: 7, day: 23 },
    { name: '立秋', lon: 135, month: 8, day: 7 }, { name: '处暑', lon: 150, month: 8, day: 23 },
    { name: '白露', lon: 165, month: 9, day: 7 }, { name: '秋分', lon: 180, month: 9, day: 23 },
    { name: '寒露', lon: 195, month: 10, day: 8 }, { name: '霜降', lon: 210, month: 10, day: 23 },
    { name: '立冬', lon: 225, month: 11, day: 7 }, { name: '小雪', lon: 240, month: 11, day: 22 },
    { name: '大雪', lon: 255, month: 12, day: 7 }, { name: '冬至', lon: 270, month: 12, day: 22 }
  ];
  const MONTH_TERMS = ['立春', '惊蛰', '清明', '立夏', '芒种', '小暑', '立秋', '白露', '寒露', '立冬', '大雪', '小寒'];

  function mod(n, m) { return ((n % m) + m) % m; }
  function norm360(n) { return mod(n, 360); }
  function norm180(n) { return mod(n + 180, 360) - 180; }
  function deg2rad(d) { return (d * Math.PI) / 180; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function round(n, digits) { const f = Math.pow(10, digits || 0); return Math.round(n * f) / f; }

  function julianDay(date) {
    return date.getTime() / DAY_MS + 2440587.5;
  }

  /** Meeus 低精度太阳视黄经（度）。 */
  function solarApparentLongitude(date) {
    const T = (julianDay(date) - 2451545.0) / 36525;
    const L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
    const M = deg2rad(norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T));
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M) +
      (0.019993 - 0.000101 * T) * Math.sin(2 * M) +
      0.000289 * Math.sin(3 * M);
    const omega = deg2rad(125.04452 - 1934.136261 * T);
    return norm360(L0 + C - 0.00569 - 0.00478 * Math.sin(omega));
  }

  /** 找到太阳视黄经经过 target 的 UTC 时刻，near 提供 ±数周的搜索中心。 */
  function findSolarLongitudeTime(target, near) {
    const targetLon = norm360(target);
    const nearDate = near instanceof Date ? near : new Date(near);
    const lonAtNear = solarApparentLongitude(nearDate);
    const diff = norm180(targetLon - lonAtNear);
    const guessMs = nearDate.getTime() + (diff / 0.98564736) * DAY_MS;
    let lo = guessMs - 2 * DAY_MS;
    let hi = guessMs + 2 * DAY_MS;
    const f = (ms) => norm180(solarApparentLongitude(new Date(ms)) - targetLon);
    let flo = f(lo);
    let fhi = f(hi);
    let guard = 0;
    while ((flo > 0 || fhi < 0) && guard < 12) {
      if (flo > 0) lo -= 5 * DAY_MS;
      if (fhi < 0) hi += 5 * DAY_MS;
      flo = f(lo);
      fhi = f(hi);
      guard += 1;
    }
    if (flo > 0 || fhi < 0) {
      // 极端情况下的保守回退：以 2 小时精度扫描。
      lo = guessMs - 10 * DAY_MS;
      hi = guessMs + 10 * DAY_MS;
      for (let i = 0; i < 240; i += 1) {
        const a = lo + ((hi - lo) * i) / 240;
        const b = lo + ((hi - lo) * (i + 1)) / 240;
        if (f(a) <= 0 && f(b) >= 0) { lo = a; hi = b; break; }
      }
    }
    for (let i = 0; i < 54; i += 1) {
      const mid = (lo + hi) / 2;
      if (f(mid) < 0) lo = mid; else hi = mid;
    }
    return new Date((lo + hi) / 2);
  }

  function jdnFromCivil(year, month, day) {
    const a = Math.floor((14 - month) / 12);
    const y = year + 4800 - a;
    const m = month + 12 * a - 3;
    return day + Math.floor((153 * m + 2) / 5) + 365 * y +
      Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  }

  function formatOffset(offset) {
    const sign = offset >= 0 ? '+' : '-';
    const abs = Math.abs(offset);
    const h = Math.floor(abs);
    const m = Math.round((abs - h) * 60);
    return `UTC${sign}${pad(h)}:${pad(m)}`;
  }

  function formatLocal(date, offset) {
    const shifted = new Date(date.getTime() + offset * HOUR_MS);
    return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())} ` +
      `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
  }

  function termNameForLongitude(lon) {
    const target = norm360(lon);
    const exact = SOLAR_TERMS.find((t) => t.lon === target);
    if (exact) return exact.name;
    const monthOrder = Math.floor(norm360(target - 315) / 30);
    return MONTH_TERMS[monthOrder];
  }

  function validateInput(input) {
    const errors = [];
    const value = input || {};
    const rawTime = value.time;
    const hasTime = rawTime !== undefined && rawTime !== null && String(rawTime).trim() !== '';

    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value.date || ''))) errors.push('请选择有效的公历出生日期。');
    if (!Number.isFinite(Number(value.timezone))) errors.push('请选择有效的时区。');
    if (!RULES.some((r) => r.key === value.rule)) errors.push('请选择有效的排盘规则。');

    let hh = null;
    let mm = null;
    if (hasTime) {
      if (!/^\d{2}:\d{2}$/.test(String(rawTime).trim())) {
        errors.push('出生时间需要同时包含小时和分钟；如不知道具体时间，请清空出生时间。');
      } else {
        const parts = String(rawTime).trim().split(':').map(Number);
        hh = parts[0];
        mm = parts[1];
        if (hh > 23 || mm > 59) errors.push('出生时间超出有效范围。');
      }
    }
    if (errors.length) return { ok: false, errors };

    const [y, m, d] = value.date.split('-').map(Number);
    if (y < 1900 || y > 2100) errors.push('演示计算范围是 1900–2100 年。');
    if (m < 1 || m > 12 || d < 1 || d > 31) errors.push('日期超出有效范围。');
    const probe = new Date(Date.UTC(y, m - 1, d, hasTime ? hh : 0, hasTime ? mm : 0));
    if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
      errors.push('这一天在公历中不存在，请检查日期。');
    }
    const tz = Number(value.timezone);
    if (tz < -12 || tz > 14) errors.push('时区偏移需在 UTC-12:00 到 UTC+14:00 之间。');
    return {
      ok: errors.length === 0,
      errors,
      normalized: {
        y, m, d,
        hh: hasTime ? hh : null,
        mm: hasTime ? mm : null,
        tz,
        hasTime,
        time: hasTime ? `${pad(hh)}:${pad(mm)}` : ''
      }
    };
  }

  function buildPillar(label, stemIndex, branchIndex) {
    const stem = STEMS[mod(stemIndex, 10)];
    const branch = BRANCHES[mod(branchIndex, 12)];
    return {
      label,
      stem,
      branch,
      ganzhi: stem + branch,
      stemIndex: mod(stemIndex, 10),
      branchIndex: mod(branchIndex, 12),
      stemElement: STEM_ELEMENT[stem],
      branchElement: BRANCH_ELEMENT[branch],
      stemYinYang: STEM_YINYANG[stem],
      branchYinYang: BRANCH_YINYANG[branch],
      hiddenStems: HIDDEN_STEMS[branch].slice(),
      hiddenElements: HIDDEN_STEMS[branch].map((s) => STEM_ELEMENT[s]),
      unknown: false
    };
  }

  function buildUnknownPillar(label, reason, displayText) {
    return {
      label,
      stem: null,
      branch: null,
      ganzhi: displayText || '未提供',
      stemIndex: null,
      branchIndex: null,
      stemElement: null,
      branchElement: null,
      stemYinYang: null,
      branchYinYang: null,
      hiddenStems: [],
      hiddenElements: [],
      unknown: true,
      reason: reason || '未提供'
    };
  }

  function solarStateAt(instant, calendarYear) {
    const lichun = findSolarLongitudeTime(315, new Date(Date.UTC(calendarYear, 1, 4, 12)));
    const baziYear = instant.getTime() < lichun.getTime() ? calendarYear - 1 : calendarYear;
    const lon = solarApparentLongitude(instant);
    return {
      lichun,
      baziYear,
      lon,
      monthOrder: Math.floor(norm360(lon - 315) / 30)
    };
  }

  function calculate(input) {
    const check = validateInput(input);
    if (!check.ok) {
      return { ok: false, errors: check.errors };
    }
    const { y, m, d, hh, mm, tz, hasTime, time } = check.normalized;
    const rule = RULES.find((r) => r.key === input.rule);
    const dayStartUtc = new Date(Date.UTC(y, m - 1, d, 0, 0) - tz * HOUR_MS);
    const dayEndUtc = new Date(dayStartUtc.getTime() + DAY_MS);
    const birthUtc = hasTime ? new Date(Date.UTC(y, m - 1, d, hh, mm) - tz * HOUR_MS) : null;
    const referenceUtc = hasTime ? birthUtc : dayStartUtc;

    // 没有出生时间时，只用「出生日期这一天」检查节气交接，不替用户选择 00:00 / 12:00。
    // 如果年柱/月柱在当天内发生切换，则无法唯一确定，明确标记为待定。
    const startState = hasTime ? solarStateAt(birthUtc, y) : solarStateAt(dayStartUtc, y);
    const endState = hasTime ? startState : solarStateAt(new Date(dayEndUtc.getTime() - 1), y);
    const yearUncertain = !hasTime && startState.baziYear !== endState.baziYear;
    const monthUncertain = !hasTime && (startState.monthOrder !== endState.monthOrder || yearUncertain);
    const yearKnown = !yearUncertain;
    const monthKnown = !monthUncertain;
    const baziYear = startState.baziYear;
    const yearStem = yearKnown ? mod(baziYear - 4, 10) : null;
    const yearBranch = yearKnown ? mod(baziYear - 4, 12) : null;
    const monthOrder = monthKnown ? startState.monthOrder : null;
    const monthBranchIndex = monthKnown ? mod(2 + monthOrder, 12) : null;
    const monthStem = (yearKnown && monthKnown) ? mod(yearStem * 2 + monthOrder + 2, 10) : null;
    const lichun = startState.lichun;
    const lon = hasTime ? solarApparentLongitude(birthUtc) : null;

    let monthStart = null;
    let monthEnd = null;
    let monthStartTarget = null;
    let monthEndTarget = null;
    let termName = null;
    let nextTermName = null;
    if (monthKnown) {
      monthStartTarget = norm360(315 + monthOrder * 30);
      monthEndTarget = norm360(monthStartTarget + 30);
      monthStart = findSolarLongitudeTime(monthStartTarget, new Date(referenceUtc.getTime() - 15 * DAY_MS));
      monthEnd = findSolarLongitudeTime(monthEndTarget, new Date(referenceUtc.getTime() + 15 * DAY_MS));
      termName = termNameForLongitude(monthStartTarget);
      nextTermName = termNameForLongitude(monthEndTarget);
    }

    // 日柱：有完整时间时按所选日界规则；无时间时不预先假设 23:00 边界，按民用日期计算。
    let dayY = y, dayM = m, dayD = d;
    if (hasTime && rule.key === 'zi23' && hh >= 23) {
      const next = new Date(Date.UTC(y, m - 1, d + 1));
      dayY = next.getUTCFullYear();
      dayM = next.getUTCMonth() + 1;
      dayD = next.getUTCDate();
    }
    const dayIndex = mod(jdnFromCivil(dayY, dayM, dayD) + 49, 60);
    const dayStem = mod(dayIndex, 10);
    const dayBranch = mod(dayIndex, 12);

    // 时柱：只有提供完整时间时才计算；否则保留未知占位，绝不补值。
    let hourPillar;
    if (hasTime) {
      const hourBranchIndex = mod(Math.floor((hh + 1) / 2), 12);
      const hourStem = mod(dayStem * 2 + hourBranchIndex, 10);
      hourPillar = buildPillar('时柱', hourStem, hourBranchIndex);
    } else {
      hourPillar = buildUnknownPillar('时柱', '未提供出生时间，时柱无法计算', '未提供');
    }

    const yearPillar = yearKnown
      ? buildPillar('年柱', yearStem, yearBranch)
      : buildUnknownPillar('年柱', '出生日期恰逢节气交接，未提供时间，年柱无法唯一确定', '待定');
    const monthPillar = monthKnown
      ? buildPillar('月柱', monthStem, monthBranchIndex)
      : buildUnknownPillar('月柱', '出生日期恰逢节气交接，未提供时间，月柱无法唯一确定', '待定');
    const dayPillar = buildPillar('日柱', dayStem, dayBranch);
    const pillars = [yearPillar, monthPillar, dayPillar, hourPillar];
    const knownPillars = pillars.filter((p) => !p.unknown);

    const counts = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
    const hiddenCounts = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
    knownPillars.forEach((p) => {
      counts[p.stemElement] += 1;
      counts[p.branchElement] += 1;
      p.hiddenElements.forEach((e) => { hiddenCounts[e] += 1; });
    });
    const values = ELEMENTS.map((e) => counts[e]);
    const max = Math.max.apply(null, values);
    const min = Math.min.apply(null, values);
    const strongest = ELEMENTS.filter((e) => counts[e] === max);
    const weakest = ELEMENTS.filter((e) => counts[e] === min);
    const monthElement = monthKnown ? BRANCH_ELEMENT[BRANCHES[monthBranchIndex]] : null;
    const phases = monthElement
      ? ELEMENTS.reduce((acc, e) => { acc[e] = PHASES[monthElement][e]; return acc; }, {})
      : {};
    const yinYang = knownPillars.reduce((acc, p) => {
      acc[p.stemYinYang] += 1;
      acc[p.branchYinYang] += 1;
      return acc;
    }, { 阳: 0, 阴: 0 });

    let boundaryWarning = false;
    let warningText = '';
    if (hasTime) {
      const tenDayBoundary = 24 * HOUR_MS;
      const nearStart = monthStart ? Math.abs(birthUtc - monthStart) < tenDayBoundary : false;
      const nearEnd = monthEnd ? Math.abs(birthUtc - monthEnd) < tenDayBoundary : false;
      const nearLichun = Math.abs(birthUtc - lichun) < tenDayBoundary;
      boundaryWarning = nearStart || nearEnd || nearLichun;
      warningText = boundaryWarning
        ? '出生时刻非常接近节气交替点。本引擎采用低精度天文公式，边界前后可能相差数十分钟；若用于严肃研究，请以专业历书复核。'
        : '';
    } else if (yearUncertain || monthUncertain) {
      boundaryWarning = true;
      warningText = '出生日期恰逢节气交接。未提供出生时间，无法唯一确定年柱或月柱；相对应的柱已标记为「待定」，且不参与五行统计。补充出生时间后可重新排盘。';
    }

    const dayMaster = {
      stem: dayPillar.stem,
      branch: dayPillar.branch,
      element: STEM_ELEMENT[dayPillar.stem],
      yinYang: STEM_YINYANG[dayPillar.stem],
      profile: STEM_PROFILES[dayPillar.stem],
      branchProfile: BRANCH_PROFILES[dayPillar.branch]
    };

    const season = monthKnown ? (() => {
      const b = BRANCHES[monthBranchIndex];
      if (['寅', '卯', '辰'].includes(b)) return '春';
      if (['巳', '午', '未'].includes(b)) return '夏';
      if (['申', '酉', '戌'].includes(b)) return '秋';
      return '冬';
    })() : null;

    const timeNote = hasTime
      ? ''
      : '未提供出生时间：时柱未知，且不参与五行、十神或命局等依赖时柱的分析。';
    const timeKnown = hasTime;
    const displayPillars = pillars.map((p) => p.ganzhi);
    const displayGanzhi = pillars.map((p) => (p.unknown ? `${p.label}${p.ganzhi}` : p.ganzhi)).join(' · ');
    const monthSummary = monthKnown ? `${BRANCHES[monthBranchIndex]}月 · ${season}` : '月柱待定';
    const summary = `${dayMaster.stem}${dayMaster.element}日主 · ${monthSummary}${hasTime ? '' : ' · 时柱未提供'}`;
    const notes = [
      '年柱以立春为界；月柱以太阳黄经每 15° 的「节」为界。',
      hasTime
        ? '日柱按儒略日数推算六十甲子；时柱按五鼠遁。'
        : '未提供出生时间：日柱按出生日期所在民用日推算，不预先应用 23:00 子初换日；时柱未计算。',
      hasTime ? `日界规则：${rule.label}。` : '日界规则仅在提供完整出生时间时适用。',
      '时区使用固定偏移，不自动应用夏令时；请按出生地的标准时选择。',
      '太阳黄经采用 Meeus 低精度公式，非专业天文历书，临近节气边界可能有时刻误差。',
      hasTime
        ? '五行计数为四柱天干与地支本气的 8 字统计，不含藏干加权；旺相休囚死为简化文化模型。'
        : '五行计数只使用已知柱的天干与地支本气；时柱未提供，不参与统计。'
    ];
    if (yearUncertain || monthUncertain) {
      notes.push('出生日期恰逢节气交接，未提供时间时年柱/月柱无法唯一确定；对应柱标记为待定。');
    }

    const result = {
      ok: true,
      input: {
        date: input.date,
        time,
        timeKnown: hasTime,
        timezone: tz,
        timezoneLabel: formatOffset(tz),
        rule: rule.key,
        ruleLabel: hasTime ? rule.label : '未提供时间 · 日界规则未应用'
      },
      pillars,
      dayMaster,
      elements: {
        counts,
        hiddenCounts,
        total: knownPillars.length * 2,
        expectedTotal: 8,
        knownPillars: knownPillars.map((p) => p.label),
        timeIncluded: hasTime,
        order: ELEMENTS.slice(),
        strongest,
        weakest,
        balanced: max - min <= 1,
        phases,
        phaseText: monthElement ? PHASES[monthElement] : null,
        monthElement,
        monthPhase: monthElement ? phases[monthElement] : null
      },
      yinYang,
      season,
      timeKnown,
      timeNote,
      month: {
        order: monthOrder,
        branch: monthKnown ? BRANCHES[monthBranchIndex] : null,
        termName,
        nextTermName,
        startUtc: monthStart ? monthStart.toISOString() : null,
        endUtc: monthEnd ? monthEnd.toISOString() : null,
        startLocal: monthStart ? formatLocal(monthStart, tz) : null,
        endLocal: monthEnd ? formatLocal(monthEnd, tz) : null,
        solarLongitude: lon === null ? null : round(lon, 4),
        uncertain: monthUncertain
      },
      lichun: {
        utc: lichun.toISOString(),
        local: formatLocal(lichun, tz)
      },
      uncertainty: {
        year: yearUncertain,
        month: monthUncertain,
        time: !hasTime,
        dayBoundaryDeferred: !hasTime
      },
      boundaryWarning,
      warningText,
      method: {
        id: 'xj25-bazi-astronomical-v1',
        label: '本地天文节气 + 干支推算',
        confidence: hasTime ? 'approximate' : 'partial',
        timeKnown: hasTime,
        timezone: formatOffset(tz),
        rule: hasTime ? rule.label : '未提供时间 · 日界规则未应用',
        notes
      },
      display: {
        pillars: displayPillars,
        ganzhi: displayGanzhi,
        summary
      },
      disclaimer: '四柱与五行为传统文化模型，用于文化展示与自我反思，不构成命理诊断、确定预测或医疗/投资建议。',
      engine: 'xj25-bazi-astronomical-v1',
      version: 1
    };
    return result;
  }

  /** 报告只需要派生结构，不保存出生日期 / 时间 / 原始输入。 */
  function toSnapshot(result) {
    if (!result || !result.ok) return null;
    return {
      pillars: result.pillars.map((p) => ({
        label: p.label, ganzhi: p.ganzhi, stem: p.stem, branch: p.branch,
        stemElement: p.stemElement, branchElement: p.branchElement,
        stemYinYang: p.stemYinYang, hiddenStems: p.hiddenStems.slice(),
        unknown: Boolean(p.unknown), reason: p.reason || ''
      })),
      dayMaster: {
        stem: result.dayMaster.stem, element: result.dayMaster.element,
        yinYang: result.dayMaster.yinYang, profile: result.dayMaster.profile
      },
      elements: {
        counts: Object.assign({}, result.elements.counts),
        strongest: result.elements.strongest.slice(),
        weakest: result.elements.weakest.slice(),
        balanced: result.elements.balanced,
        phases: Object.assign({}, result.elements.phases),
        monthElement: result.elements.monthElement,
        total: result.elements.total,
        expectedTotal: result.elements.expectedTotal,
        knownPillars: result.elements.knownPillars.slice(),
        timeIncluded: result.elements.timeIncluded
      },
      season: result.season,
      monthBranch: result.month.branch,
      termName: result.month.termName,
      timeKnown: result.timeKnown,
      timeNote: result.timeNote,
      yearUncertain: Boolean(result.uncertainty && result.uncertainty.year),
      monthUncertain: Boolean(result.uncertainty && result.uncertainty.month),
      boundaryWarning: result.boundaryWarning,
      warningText: result.warningText,
      methodLabel: result.method.label,
      ruleLabel: result.method.rule,
      timezone: result.input.timezoneLabel,
      disclaimer: result.disclaimer
    };
  }

  return {
    STEMS, BRANCHES, ELEMENTS, STEM_ELEMENT, BRANCH_ELEMENT, STEM_YINYANG,
    STEM_PROFILES, BRANCH_PROFILES, HIDDEN_STEMS, PHASES, PHASE_TEXT,
    TIMEZONES, RULES, SOLAR_TERMS, MONTH_TERMS,
    calculate, validateInput, toSnapshot,
    solarApparentLongitude, findSolarLongitudeTime, jdnFromCivil,
    formatOffset, formatLocal,
    _internal: { mod, norm360, norm180, julianDay }
  };
});
