#!/usr/bin/env node
/**
 * 玄境 25 · 核心模块回归测试（无需浏览器、无需第三方依赖）
 * 运行：node tests/core.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const require = createRequire(import.meta.url);

// --- Minimal browser shims for the UMD modules -----------------------------
const fakeStorage = (() => {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => map.clear(),
    key: (i) => Array.from(map.keys())[i] ?? null,
    get length() { return map.size; }
  };
})();
globalThis.window = globalThis;
globalThis.localStorage = fakeStorage;

require(resolve(root, 'js/config.js'));
require(resolve(root, 'js/data.js'));
require(resolve(root, 'js/storage.js'));
require(resolve(root, 'js/bazi.js'));
require(resolve(root, 'js/yijing.js'));
require(resolve(root, 'js/tarot.js'));
require(resolve(root, 'js/mbti.js'));
require(resolve(root, 'js/astro-dice.js'));
require(resolve(root, 'js/share.js'));
require(resolve(root, 'js/memory.js'));
require(resolve(root, 'js/ai-report.js'));

const { Bazi, Yijing, Tarot, MBTI, AstroDice, Share, Storage, Memory, AIReport } = globalThis.Xuanjing;
let passed = 0;
function ok(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    console.error(`  ✗ ${name}`);
    throw error;
  }
}
function section(name) { console.log(`\n${name}`); }

// ---------------------------------------------------------------------------
section('八字计算引擎');
const known = Bazi.calculate({ date: '2000-01-01', time: '00:00', timezone: 8, rule: 'zi00' });
ok('已知日期四柱与黄历一致', () => {
  assert.equal(known.ok, true);
  assert.equal(known.display.ganzhi, '己卯 · 丙子 · 戊午 · 壬子');
});
ok('2024-02-10 四柱可重复计算', () => {
  const r = Bazi.calculate({ date: '2024-02-10', time: '12:00', timezone: 8, rule: 'zi00' });
  assert.equal(r.display.ganzhi, '甲辰 · 丙寅 · 甲辰 · 庚午');
});
ok('子初换日与民用日换日产生不同日柱', () => {
  const a = Bazi.calculate({ date: '2000-01-01', time: '23:30', timezone: 8, rule: 'zi00' });
  const b = Bazi.calculate({ date: '2000-01-01', time: '23:30', timezone: 8, rule: 'zi23' });
  assert.equal(a.pillars[2].ganzhi, '戊午');
  assert.equal(b.pillars[2].ganzhi, '己未');
  assert.equal(a.pillars[3].ganzhi, '壬子');
  assert.equal(b.pillars[3].ganzhi, '甲子');
});
ok('立春边界给出明确提醒', () => {
  const r = Bazi.calculate({ date: '2024-02-04', time: '18:00', timezone: 8, rule: 'zi00' });
  assert.equal(r.ok, true);
  assert.equal(r.boundaryWarning, true);
  assert.match(r.warningText, /节气/);
});
ok('拒绝不存在的公历日期', () => {
  const r = Bazi.calculate({ date: '2024-02-30', time: '10:00', timezone: 8, rule: 'zi00' });
  assert.equal(r.ok, false);
  assert.ok(r.errors.length > 0);
});
ok('八字快照不包含出生日期或时间', () => {
  const snap = Bazi.toSnapshot(known);
  const text = JSON.stringify(snap);
  assert.ok(!text.includes('2000-01-01'));
  assert.ok(!snap.input);
  assert.ok(!snap.time);
  assert.ok(!snap.date);
});
ok('五行统计总和为 8', () => {
  const total = Object.values(known.elements.counts).reduce((a, b) => a + b, 0);
  assert.equal(total, 8);
});

// A. 只填写出生日期
const dateOnly = Bazi.calculate({ date: '1996-08-18', timezone: 8, rule: 'zi00' });
ok('A. 只填出生日期可生成基础排盘', () => {
  assert.equal(dateOnly.ok, true);
  assert.equal(dateOnly.timeKnown, false);
  assert.equal(dateOnly.pillars.length, 4);
  assert.equal(dateOnly.pillars[3].unknown, true);
  assert.equal(dateOnly.pillars[3].ganzhi, '未提供');
  assert.equal(dateOnly.pillars[0].unknown, false);
  assert.equal(dateOnly.pillars[1].unknown, false);
  assert.equal(dateOnly.pillars[2].unknown, false);
});
ok('A. 未知时柱不参与五行与阴阳统计', () => {
  const total = Object.values(dateOnly.elements.counts).reduce((a, b) => a + b, 0);
  assert.equal(total, 6);
  assert.equal(dateOnly.elements.total, 6);
  assert.equal(dateOnly.elements.timeIncluded, false);
  assert.equal(dateOnly.yinYang.阳 + dateOnly.yinYang.阴, 6);
  assert.equal(dateOnly.pillars[3].stem, null);
  assert.equal(dateOnly.pillars[3].branch, null);
  assert.equal(dateOnly.pillars[3].hiddenStems.length, 0);
});
ok('A. 未知时柱快照标记明确且不含默认时间', () => {
  const snap = Bazi.toSnapshot(dateOnly);
  const serialized = JSON.stringify(snap);
  assert.equal(snap.timeKnown, false);
  assert.equal(snap.pillars[3].unknown, true);
  assert.equal(snap.pillars[3].ganzhi, '未提供');
  assert.equal(snap.elements.total, 6);
  assert.ok(!serialized.includes('1996-08-18'));
  assert.ok(!('input' in snap));
  assert.ok(!('time' in snap));
});
ok('边界日无时间只计算可唯一确定的柱', () => {
  const r = Bazi.calculate({ date: '2024-02-04', timezone: 8, rule: 'zi00' });
  assert.equal(r.ok, true);
  assert.equal(r.uncertainty.year, true);
  assert.equal(r.uncertainty.month, true);
  assert.equal(r.pillars[0].unknown, true);
  assert.equal(r.pillars[1].unknown, true);
  assert.equal(r.pillars[2].unknown, false);
  assert.equal(r.elements.total, 2);
  assert.match(r.warningText, /节气/);
});
ok('C. 核心计算拒绝只有小时没有分钟的字符串', () => {
  const r = Bazi.calculate({ date: '1996-08-18', time: '09', timezone: 8, rule: 'zi00' });
  assert.equal(r.ok, false);
  assert.match(r.errors.join(' '), /小时和分钟|分钟/);
});
ok('D. 没有出生日期会被拒绝', () => {
  const r = Bazi.calculate({ date: '', timezone: 8, rule: 'zi00' });
  assert.equal(r.ok, false);
  assert.match(r.errors.join(' '), /出生日期/);
});
ok('旧版完整四柱快照仍被识别为“时间已知”', () => {
  const oldSnapshot = JSON.parse(JSON.stringify(Bazi.toSnapshot(known)));
  delete oldSnapshot.timeKnown;
  delete oldSnapshot.timeNote;
  const normalized = AIReport._internal.normalizeBazi(oldSnapshot);
  assert.equal(normalized.timeKnown, true);
  assert.equal(normalized.pillars[3].ganzhi, '壬子');
});

// ---------------------------------------------------------------------------
section('周易数据与起卦');
ok('六十四卦 ID 与 binary 唯一', () => {
  const ids = new Set(Yijing.all().map((h) => h.id));
  const binaries = new Set(Yijing.all().map((h) => h.binary));
  assert.equal(ids.size, 64);
  assert.equal(binaries.size, 64);
});
ok('每卦有卦辞、象辞与六爻爻辞', () => {
  for (const h of Yijing.all()) {
    assert.equal(h.lines.length, 6);
    assert.ok(h.guaci.length > 0);
    assert.ok(h.xiang.length > 0);
    assert.ok(h.lines.every((l) => l.text && l.name));
  }
});
ok('全静爻得到乾卦且没有变卦', () => {
  const cast = Yijing.fromLineValues([7, 7, 7, 7, 7, 7]);
  assert.equal(cast.ok, true);
  assert.equal(cast.primary.name, '乾');
  assert.equal(cast.changed, null);
  assert.equal(cast.movingPositions.length, 0);
});
ok('全动阴爻由坤变乾', () => {
  const cast = Yijing.fromLineValues([6, 6, 6, 6, 6, 6]);
  assert.equal(cast.primary.name, '坤');
  assert.equal(cast.changed.name, '乾');
  assert.deepEqual(cast.movingPositions, [1, 2, 3, 4, 5, 6]);
});
ok('随机源可复现时铜钱起卦可重复', () => {
  let seed = 42;
  const rng = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  let seed2 = 42;
  const rng2 = () => { seed2 = (seed2 * 1664525 + 1013904223) >>> 0; return seed2 / 4294967296; };
  const a = Yijing.cast(rng);
  const b = Yijing.cast(rng2);
  assert.equal(a.primaryBinary, b.primaryBinary);
  assert.deepEqual(a.movingPositions, b.movingPositions);
});

// ---------------------------------------------------------------------------
section('塔罗数据与抽牌');
ok('78 张牌、22 张大牌、四组各 14 张', () => {
  assert.equal(Tarot.count(), 78);
  assert.equal(Tarot.all().filter((c) => c.arcana === 'major').length, 22);
  for (const suit of ['wands', 'cups', 'swords', 'pentacles']) {
    assert.equal(Tarot.all().filter((c) => c.suit === suit).length, 14);
  }
});
ok('每张牌包含完整字段', () => {
  for (const c of Tarot.all()) {
    assert.ok(c.name && c.nameEn && c.upright && c.reversed && c.symbolism);
    assert.ok(Array.isArray(c.keywords.upright) && c.keywords.upright.length >= 3);
    assert.ok(Array.isArray(c.keywords.reversed) && c.keywords.reversed.length >= 3);
  }
});
ok('三张牌阵不重复且正逆位合法', () => {
  const draw = Tarot.drawSpread('three', Math.random);
  assert.equal(draw.cards.length, 3);
  assert.equal(new Set(draw.cards.map((c) => c.cardId)).size, 3);
  assert.ok(draw.cards.every((c) => ['upright', 'reversed'].includes(c.orientation)));
  assert.ok(draw.summary.length > 10);
});
ok('塔罗快照不包含无关用户数据', () => {
  const draw = Tarot.drawSpread('single', Math.random);
  const snap = Tarot.toSnapshot(draw);
  assert.ok(!JSON.stringify(snap).includes('question'));
});

// ---------------------------------------------------------------------------
section('存储与记忆');
Storage.clearAll();
const savedPrefs = Storage.savePreferences({
  style: 'gentle', length: 'deep', topics: ['career', 'growth'], note: '希望更温柔但行动具体。', consent: true
});
ok('偏好写入后可读取', () => {
  assert.equal(savedPrefs.ok, true);
  const prefs = Storage.getPreferences();
  assert.equal(prefs.style, 'gentle');
  assert.equal(prefs.length, 'deep');
  assert.deepEqual(prefs.topics, ['career', 'growth']);
  assert.equal(prefs.consent, true);
  assert.equal(Storage.isPersistent(), true);
});
ok('Memory 只授权 consent 的偏好', () => {
  const authorized = Memory.getAuthorized();
  assert.equal(authorized.style, 'gentle');
  assert.equal(authorized.topics.length, 2);
  Storage.savePreferences({ consent: false });
  assert.equal(Memory.getAuthorized(), null);
  Storage.savePreferences({ consent: true });
});
ok('逐项删除记忆后其他字段保留', () => {
  Memory.removeField('note');
  const prefs = Storage.getPreferences();
  assert.equal(prefs.note, '');
  assert.equal(prefs.style, 'gentle');
});
ok('清空记忆不影响历史（此时历史为空）', () => {
  Memory.clear();
  const prefs = Storage.getPreferences();
  assert.equal(prefs.configured, false);
  assert.equal(Storage.getHistory().length, 0);
});
ok('存储适配器可替换（为小程序迁移预留）', () => {
  const customMap = new Map();
  const customAdapter = {
    persistent: true,
    getItem: (k) => (customMap.has(k) ? customMap.get(k) : null),
    setItem: (k, v) => { customMap.set(k, String(v)); },
    removeItem: (k) => { customMap.delete(k); }
  };
  const result = Storage.configureAdapter(customAdapter);
  assert.equal(result.ok, true);
  assert.equal(Storage.isPersistent(), true);
  Storage.savePreferences({ style: 'direct', consent: true });
  assert.ok(customMap.has('xj25.preferences.v1'));
  assert.equal(Storage.getPreferences().style, 'direct');
  Storage.configureAdapter(fakeStorage);
  Storage.clearAll();
});

// ---------------------------------------------------------------------------
section('AI 融合报告');
Storage.clearAll();
const bazi = Bazi.calculate({ date: '1996-08-18', time: '09:30', timezone: 8, rule: 'zi00' });
const yijing = Yijing.fromLineValues([7, 8, 9, 7, 8, 6]);
const tarot = Tarot.drawSpread('three', (() => {
  let seed = 20261103;
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
})());
const report = AIReport.build({
  question: '我是否应该离开现在的工作，转向新的方向？',
  bazi, yijing, tarot,
  preferences: { style: 'gentle', length: 'deep', topics: ['career'], note: '希望报告直接一点。', authorized: true },
  options: { style: 'gentle', length: 'standard' }
});
ok('生成三体系融合报告', () => {
  assert.equal(report.ok, true);
  assert.equal(report.sections.length, 3);
  assert.deepEqual(report.sections.map((s) => s.id), ['bazi', 'yijing', 'tarot']);
  assert.ok(report.compare.intro.length > 20);
  assert.equal(report.reflection.length, 3);
  assert.equal(report.actions.length, 3);
  assert.equal(report.preferencesUsed, true);
  assert.equal(report.style, 'gentle');
  assert.equal(report.length, 'standard');
});
ok('报告标题不直接复制原始问题（隐私）', () => {
  assert.ok(!report.title.includes('离开现在的工作'));
  assert.ok(report.title.includes('事业'));
});
ok('报告明确标注模拟引擎与文化边界', () => {
  assert.equal(report.mode, 'simulation');
  assert.match(report.disclaimer, /模拟|科学验证|预测/);
  assert.ok(report.engineLabel.includes('模拟'));
});
ok('报告只携带派生八字快照', () => {
  const text = JSON.stringify(report.sources.bazi.snapshot);
  assert.ok(!text.includes('1996-08-18'));
  assert.ok(!text.includes('09:30'));
  assert.ok(!('input' in report.sources.bazi.snapshot));
});
ok('无素材会被拒绝；空/短问题在有素材时走默认提问', () => {
  const fallback = AIReport.build({ question: '好', bazi, yijing, tarot });
  assert.equal(fallback.ok, true);
  assert.ok(fallback.question.length >= 4);
  const r = AIReport.build({ question: '我该怎么做？', bazi: null, yijing: null, tarot: null });
  assert.equal(r.ok, false);
});
ok('缺少体系时报告可生成并标记 missing', () => {
  const partial = AIReport.build({ question: '我该怎样看待现在的变化？', bazi, yijing: null, tarot: null });
  assert.equal(partial.ok, true);
  assert.equal(partial.sections.length, 1);
  assert.deepEqual(partial.missing, ['周易', '塔罗', 'MBTI', '星骰']);
});

const noTimeReport = AIReport.build({
  question: '我该怎样理解最近反复出现的疲惫？',
  bazi: dateOnly, yijing, tarot,
  preferences: null,
  options: { style: 'rational', length: 'standard' }
});
ok('A. 无出生时间仍能生成融合报告', () => {
  assert.equal(noTimeReport.ok, true);
  assert.equal(noTimeReport.sections.length, 3);
  const baziSection = noTimeReport.sections.find((s) => s.id === 'bazi');
  const text = baziSection.paragraphs.join('');
  assert.match(text, /未提供出生时间/);
  assert.match(text, /已知年、月、日三柱/);
  assert.ok(baziSection.chips.some((chip) => chip.includes('时柱 未提供')));
  assert.ok(!text.includes('四柱的可见五行计数'));
  assert.equal(noTimeReport.sources.bazi.snapshot.timeKnown, false);
  assert.equal(noTimeReport.sources.bazi.snapshot.pillars[3].unknown, true);
});
ok('DeepSeek 提示词明确禁止补全时柱并允许继续生成', () => {
  const messages = AIReport.buildDeepSeekMessages({
    question: '我该怎样理解最近反复出现的疲惫？',
    bazi: dateOnly, yijing, tarot
  });
  const system = messages.find((m) => m.role === 'system').content;
  const user = messages.find((m) => m.role === 'user').content;
  assert.match(system, /timeKnown 为 false/);
  assert.match(system, /不得推测|不得补全/);
  assert.match(system, /不要因此拒绝/);
  assert.match(user, /时柱未知，禁止推测或补全/);
  assert.match(user, /"timeKnown": false/);
});
ok('无时柱报告可保存到历史且快照保留未知状态', () => {
  const noTimeStored = { ...noTimeReport, title: '疲惫与节律 · 三重镜像', questionRedacted: true, question: '' };
  const result = Storage.saveReport(noTimeStored);
  assert.equal(result.ok, true);
  const loaded = Storage.getReport(noTimeReport.id);
  assert.equal(loaded.sources.bazi.snapshot.timeKnown, false);
  assert.equal(loaded.sources.bazi.snapshot.pillars[3].ganzhi, '未提供');
  Storage.deleteReport(noTimeReport.id);
});

let stored = JSON.parse(JSON.stringify(report));
stored.title = '事业与选择 · 三重镜像';
stored.isSample = false;
stored = AIReport.redactQuestion(stored);
const saveResult = Storage.saveReport(stored);
ok('确认保存后可读取历史，且原始问题在整份记录中脱敏', () => {
  assert.equal(saveResult.ok, true);
  const history = Storage.getHistory();
  assert.equal(history.length, 1);
  assert.equal(history[0].question, '');
  assert.equal(history[0].questionRedacted, true);
  assert.equal(history[0].isSample, false);
  assert.equal(history[0].sections.length, 3);
  const serialized = JSON.stringify(history[0]);
  assert.ok(!serialized.includes('我是否应该离开现在的工作'));
  assert.ok(!serialized.includes('转向新的方向'));
  assert.ok(serialized.includes('（原始提问未保存）'));
});
ok('历史按时间排序并可独立删除', () => {
  const second = { ...stored, id: 'rpt-second', title: '第二份', createdAt: new Date(Date.now() + 10).toISOString() };
  Storage.saveReport(second);
  assert.equal(Storage.getHistory().length, 2);
  Storage.deleteReport('rpt-second');
  assert.equal(Storage.getHistory().length, 1);
});
ok('清空历史不影响记忆（记忆已清空时仍为空）', () => {
  Storage.savePreferences({ style: 'direct', consent: true });
  Storage.clearHistory();
  assert.equal(Storage.getHistory().length, 0);
  assert.equal(Storage.getPreferences().style, 'direct');
  Storage.clearAll();
});

// ---------------------------------------------------------------------------
section('安全边界');
ok('前端配置不含真实 API Key 或 secret', () => {
  const configText = readFileSync(resolve(root, 'js/config.js'), 'utf8');
  assert.ok(!/sk-[a-zA-Z0-9]{10,}/.test(configText));
  assert.equal(globalThis.XUANJING_CONFIG.deepseek.enabled, false);
  assert.equal(globalThis.XUANJING_CONFIG.deepseek.endpoint, '');
  assert.ok(!('apiKey' in globalThis.XUANJING_CONFIG.deepseek));
});
await assert.rejects(() => AIReport.requestDeepSeek({ question: '测试' }), /未配置/);
passed += 1;
console.log('  ✓ DeepSeek 请求默认拒绝执行');
ok('报告生成使用本地同步模板，不发起网络请求', () => {
  assert.equal(typeof AIReport.build, 'function');
  assert.equal(AIReport.getEngineInfo().remoteEnabled, false);
});

// ---------------------------------------------------------------------------
section('五体系融合、星骰、分享编码与卡牌仓库');
ok('周易自选签号可生成对应本卦', () => {
  const res = Yijing.castFromPrimaryId(18, () => 0.5);
  assert.equal(res.ok, true);
  assert.equal(res.primary.id, 18);
  assert.equal(res.method, 'lot');
});
ok('五体系报告动态生成对比列，单模块报告不输出异同表', () => {
  const mbti = MBTI.getByCode('INFJ');
  const dice = AstroDice.roll(() => 0.3, { topic: 'crush', question: '下一步怎么推进？' });
  const five = AIReport.build({ question: '我该如何平衡事业与关系？', bazi, yijing, tarot, mbti, dice });
  assert.equal(five.ok, true);
  assert.equal(five.sections.length, 5);
  assert.equal(five.compare.columns.length, 5);
  assert.ok(five.compare.axes.every((row) => typeof row.lens === 'string' && row.mbti && row.dice));
  const solo = AIReport.build({ scope: 'dice', question: '今天状态如何？', dice });
  assert.equal(solo.ok, true);
  assert.equal(solo.scope, 'dice');
  assert.equal(solo.compare, null);
});
ok('星骰分享编码、文案与卡牌仓库备份恢复一致', () => {
  const dice = AstroDice.roll(() => 0.25, { topic: 'crush' });
  const payload = Share.fromSession({ dice });
  const code = Share.encode(payload);
  const decoded = Share.decode(code);
  assert.deepEqual(decoded.s, payload.s);
  const model = Share.buildModel(decoded, { Tarot, Yijing, Bazi, MBTI, AstroDice });
  assert.ok(model.dice);
  assert.ok(model.shareText.includes('星骰：'));
  assert.ok(!model.shareText.includes('（）'));

  Storage.clearVault();
  Storage.saveToVault({
    code: model.code,
    title: model.title,
    rarityKey: model.rarity.key,
    rarityTier: model.rarity.tier,
    rarityLabel: model.rarity.label,
    serial: model.serial,
    relationKey: 'crush',
    relationLabel: 'Crush（心动对象）'
  });
  const backup = Storage.exportVaultJSON();
  Storage.clearVault();
  assert.equal(Storage.getVault().length, 0);
  const restored = Storage.importVaultJSON(backup);
  assert.equal(restored.ok, true);
  assert.equal(restored.added, 1);
  assert.equal(Storage.getVault()[0].relationKey, 'crush');
  Storage.clearAll();
});

console.log(`\nALL CORE TESTS PASSED — ${passed} assertions groups.`);
