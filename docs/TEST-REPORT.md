# 玄境 25 · 测试与验证记录

- 测试日期：2026-11-05（Asia/Shanghai）
- 测试环境：Windows 10/11 · Microsoft Edge 156.0.4314.58（Chromium Headless） · Node.js v24.21.0
- 项目运行方式：`file:///.../xuanjing-demo/index.html`（直接打开）与本地静态文件
- 浏览器自动化：Chrome DevTools Protocol（自定义 smoke harness，无 Playwright/Puppeteer 依赖）
- 结果：**核心测试与浏览器端到端流程全部通过，控制台无异常。**

> 说明：自动测试使用 `--force-prefers-reduced-motion`，用于让截图与断言在动画结束后稳定。正常浏览器中的动画已人工检查。

---

## 1. 文件与语法检查

| 项目 | 命令 / 方法 | 结果 |
| --- | --- | --- |
| 项目文件完整性 | 检查 `index.html`、`css/*`、`js/*`、`data/*`、assets、docs | 通过 |
| JavaScript 语法 | 对 `js/*.js` 逐个执行 `node --check` | 通过，无语法错误 |
| 数据 JSON | 解析 3 个 JSON 文件 | 通过 |
| 数据完整性 | 64 卦 / 78 牌 / 22 大牌 / 4 组各 14 张 | 通过 |
| 直接 file:// 打开 | Edge Headless 加载并执行脚本 | 通过 |
| 外部网络依赖 | 运行时无 fetch / 字体 CDN / 图片 CDN | 通过（DeepSeek 默认关闭） |

数据校验输出：

```text
yijing 64 binaries 64 lines {6}
tarot 78 major 22 suits {'wands': 14, 'cups': 14, 'swords': 14, 'pentacles': 14}
report sections 7 styles 3 lengths 3
```

---

## 2. 核心模块回归测试

执行：

```powershell
node tests/core.test.mjs
```

输出：

```text
ALL CORE TESTS PASSED — 43 assertions groups.
```

覆盖：

- **八字**
  - `2000-01-01 00:00 UTC+8 / 00:00 换日` → `己卯 · 丙子 · 戊午 · 壬子`，与常用万年历一致；
  - `2024-02-10 12:00 UTC+8` → `甲辰 · 丙寅 · 甲辰 · 庚午`；
  - 23:30 在 `00:00 换日` 与 `23:00 子初换日` 下得到不同日柱与时柱；
  - 立春边界触发提醒；
  - 非法日期被拒绝；
  - 八字快照不包含出生日期 / 时间；
  - 五行计数总和为 8；
  - **A. 只填出生日期**：生成年/月/日三柱，时柱为“未提供”，五行只统计 6 个已知字；
  - **C. 只有小时没有分钟**：核心时间格式校验拒绝，不静默补分钟；
  - **D. 没有出生日期**：被拒绝；
  - 无时间时，阴阳与五行统计均排除时柱；
  - 出生日期恰逢节气交接且无时间时，年/月柱标记为“待定”，不猜测；
  - 旧版完整四柱快照仍被识别为 `timeKnown: true`。
- **周易**
  - 64 个唯一 ID 与 64 个唯一 binary；
  - 每卦都有卦辞、象辞与 6 条爻辞；
  - 全静爻得到乾卦无变卦；
  - 全动阴爻由坤变乾；
  - 伪随机源固定时结果可复现。
- **塔罗**
  - 78 张牌、22 张大牌、四组各 14 张；
  - 正位 / 逆位、关键词与象征字段完整；
  - 三张牌唯一、正逆位合法；
  - 快照不含用户问题。
- **存储与记忆**
  - 偏好写入/读取；
  - 只有 `consent=true` 时 Memory 授权；
  - 逐项删除；
  - 清空记忆不影响历史；
  - `Storage.configureAdapter()` 可替换底层存储（迁移预检）。
- **AI 报告**
  - 三体系融合、3 个章节、3 条行动、3 个反思问题；
  - 标题不直接复制原问题；
  - 模式标记为 simulation，包含边界声明；
  - 八字快照不含出生信息；
  - 缺素材时 partial 报告正确标记 missing；
  - 空问题 / 无素材被拒绝；
  - 历史保存默认隐藏原始问题；
  - 历史倒序、单条删除；
  - 清空历史不影响记忆；
  - **无出生时间仍能生成融合报告**，并明确写出“未提供出生时间”；
  - DeepSeek 提示词包含 `timeKnown: false`、`timePolicy` 和“不得推测/补全时柱、不要因此拒绝生成”的约束；
  - 无时柱报告可保存到历史，快照保留未知状态。
- **安全边界**
  - 前端源码无 `sk-...` 格式 Key；
  - 配置中无 `apiKey` 字段；
  - DeepSeek 未配置时请求被拒绝；
  - 当前报告引擎未启用远程请求。

---

## 3. 浏览器端到端（CDP）

执行的用户路径：

1. 打开首页，确认 7 个导航项、品牌主视觉、今日卦象/牌面；
2. 进入八字，分别测试：只填日期、日期 + 完整时间、只填小时、只填分钟、无日期；得到 / 校验对应结果；
3. 进入周易，写入问题，点击「铜钱起卦」，等待 1.35s 动画，得到本卦、动爻、变卦；
4. 搜索「乾」，图鉴从 64 条过滤为 1 条；点击结果打开含卦辞的详情弹窗；
5. 进入塔罗，洗牌抽三张牌，得到 3 张翻牌、3 个位置与说明；打开牌义弹窗；
6. 筛选大阿尔卡那（22 张）、搜索「月亮」；
7. 进入报告页，确认 3/3 素材就绪；填写问题并生成报告；
8. 报告显示 3 个体系章节 + 异同 + 反思 + 行动；
9. 保存报告，确认默认隐藏原始提问；检查 `localStorage` 中 `question === ''`、`questionRedacted === true`、标题不含原问题，并对整条历史 JSON 做字符串检查，确认正文中的原问题引用已被替换；
10. **Page.reload 后**进入历史，报告仍存在；打开完整报告可见「原始提问未保存」；删除报告，历史归零；
11. 在记忆页保存「温柔陪伴 / 深度 / 事业 / 阅读偏好 / 授权」；检查 `localStorage` 值；
12. **Page.reload 后**记忆摘要仍显示「温柔陪伴」；
13. 逐项删除「阅读偏好」，其余字段保留；
14. 清空记忆，确认偏好 Key 被删除；
15. 390px 视口遍历 7 个页面，横向溢出均为 0–2px 内；
16. 移动端打开抽屉导航、打开塔罗详情弹窗、关闭。

最终输出：

```text
CONSOLE_ERRORS []
SMOKE TEST OK
```

### 出生时间选填专项测试（CDP）

在同一套本地构建上执行了独立的 A/B/C/D 路径。测试脚本最后输出：

```text
A {
  error: "",
  unknown: 1,
  result: "丙子 · 丙申 · 丁亥 · 时柱未提供 · 秋季 · 立秋起月",
  visible: "VISIBLE 6 CHARACTERS · 时柱未提供"
}
B {
  error: "",
  unknown: 0,
  result: "丙子 · 丙申 · 丁亥 · 乙巳 · 秋季 · 立秋起月",
  visible: "VISIBLE 8 CHARACTERS"
}
C {
  error: "已填写出生小时，请补全出生分钟；如果不知道具体时间，请把小时和分钟都留空。",
  pillars: []
}
D {
  error: "请选择有效的公历出生日期。",
  pillars: []
}
REPORT no-time contains: true true
OPTIONAL TIME BROWSER TEST OK
```

说明：

- A 的 `result` 明确包含“时柱未提供”，五行卡只显示 6 个已知字。
- B 时柱为 `乙巳`，五行恢复为 8 个已知字。
- C 不进入排盘计算，不补默认时间。
- D 不进入排盘计算，日期错误被拦截。
- A 场景继续完成周易起卦、塔罗抽牌与无时柱融合报告；报告正文包含“未提供出生时间”，不包含时柱或 8 字统计。

### 完整时间报告回归

完整时间路径单独验证：

```text
label: 出生时间（选填）
24h
sources ready 3
full-report has no-time text: false
full-report has four-pillar count: true
saved snapshot: true 乙巳
FULL TIME REPORT TEST OK
```

保存到历史后的派生快照仍然保留完整时柱 `乙巳`，但不包含出生日期 `1996-08-18`。

### 打印样式验证

使用 CDP `Emulation.setEmulatedMedia({ media: 'print' })` 检查：

```text
print CSS: { sheetVisible: true, toolbarDisplay: "none", sidebarDisplay: "none", sheetColor: "rgb(17, 17, 17)" }
print pdf bytes: 417596
modal print check: { appDisplay: "none", modalRootDisplay: "block", sheetVisible: true }
```

说明：

- 报告页应用侧栏与工具栏在打印时隐藏；
- 历史详情弹窗中的报告也能单独打印，背景 app shell 会隐藏；
- 生成了约 408KB 的打印 PDF 用于结构验证。

### 报告标题与隐私

最终报告标题采用主题生成，例如：

```text
重要抉择 · 三重镜像
```

不再把用户原始问题拼接进标题。保存报告时默认不保存原始提问；`AIReport.redactQuestion()` 会递归替换报告正文中的原问题引用（避免只清空 `question` 字段但卷首仍泄露），因此原问题不会通过标题、卷首或正文保存在 LocalStorage 中。

自动检查的页面（1440 与 390 视口）：

- 首页、八字、周易、塔罗、报告、记忆、历史；
- 报告阅读页与历史详情弹窗；
- 保存报告弹窗、确认删除弹窗。

---

## 4. 手动视觉检查

使用最终构建截图检查：

- 首页双栏非对称布局、品牌主视觉、主背景图；
- 桌面侧栏、顶栏、移动端抽屉；
- 八字结果四柱卡与五行图；
- 周易起卦台与卦象图鉴；
- 塔罗牌阵与 78 牌画廊；
- 报告杂志式标题、章节、比较表、反思与行动卡；
- 保存确认弹窗与开关状态；
- 桌面 1440px 与移动 390px 布局。

截图位于 `docs/screenshots/`：

- `home.jpg`
- `bazi.jpg`
- `yijing.jpg`
- `tarot.jpg`
- `report.jpg`
- `report-body.jpg`
- `mobile-home.jpg`

---

## 5. 未覆盖 / 需要真机复核的项

| 项 | 状态 | 说明 |
| --- | --- | --- |
| 真实 DeepSeek 调用 | 未启用 | 按设计仅预留代理接口，未配置 endpoint / Key |
| 浏览器原生打印对话框 | 未自动验证 | 已提供 @media print 样式，建议在 Edge/Chrome 打印预览中人工检查 |
| 剪贴板复制 | 部分验证 | 有 `navigator.clipboard` + `execCommand` 双路径 |
| Firefox / Safari | 未测 | 使用了现代 CSS 特性，建议实际浏览器复核 |
| iOS / Android 真机 | 未测 | 本轮为 Windows 桌面 + 移动视口模拟 |
| 微信小程序 | 未迁移 | 按需求仅提供迁移说明 |
| 无外部网络时的字体 | 通过 | 仅系统字体 |

---

## 6. 人工验收清单

- [x] `index.html` 双击可打开；
- [x] 7 个路由都可访问；
- [x] 八字计算与已知样例一致，边界有提醒；
- [x] 只填日期可生成基础排盘，时柱显示“未提供”；
- [x] 日期 + 完整时间可生成完整四柱；
- [x] 只有小时没有分钟会提示补全；
- [x] 没有日期会提示填写日期；
- [x] 起卦、抽牌、搜索、筛选、详情弹窗可用；
- [x] 所有按钮均有真实功能；
- [x] 报告可生成、复制、打印入口存在、保存；
- [x] 历史可查看、删除、清空；
- [x] 记忆可编辑、逐项删除、清空；
- [x] 记忆与历史分离；
- [x] 刷新后历史与记忆还在；
- [x] 默认不保存出生信息和原始问题；
- [x] 移动端无横向溢出；
- [x] 前端无 API Key；
- [x] README 与迁移说明已提供。

---

## 7. 复测方式

```powershell
# 核心测试
node tests/core.test.mjs

# 语法检查
Get-ChildItem js -Filter *.js | ForEach-Object { node --check $_.FullName }

# 浏览器
# 方式一：双击 index.html
# 方式二：VS Code Live Server
```

如需复现自动化浏览器路径，可参考本文件第 3 节的步骤，在 Edge/Chrome 中手工执行，或使用 Chrome DevTools Protocol 驱动相同操作。
