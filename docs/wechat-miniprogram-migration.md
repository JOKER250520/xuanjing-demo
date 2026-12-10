# 网页 Demo → 微信原生小程序迁移说明

> 当前版本仍然只是**本地运行的网页 Demo**。本文是迁移准备与实施说明，不代表项目已经完成小程序化。  
> 目标：保留现有功能与数据语义，把业务逻辑、存储、AI 服务与页面 UI 分层迁移。

---

## 1. 迁移原则

1. **先拆业务，再拆页面**：八字、周易、塔罗、报告生成与存储必须先成为不依赖 DOM 的模块。
2. **不把浏览器 API 带到小程序**：核心业务不得使用 `window`、`document`、`localStorage`、`fetch`、`FileReader`、`Blob` 等。
3. **不把小程序的 `wx` 直接散落到业务层**：通过适配器 / service 注入。
4. **不把 API Key 放进小程序包**：DeepSeek 必须由自己的后端 / 微信云函数调用，小程序只请求受控代理。
5. **统一字段命名**：继续沿用 `id`、`name`、`nameEn`、`binary`、`cards`、`sections` 等字段，避免页面层再翻译一遍。
6. **保留文化与隐私边界**：模拟引擎标识、经典文本的参考本性质、默认不保存出生信息与原始问题，这些在迁移中不能丢失。

---

## 2. 当前分层审计

| 层 | 文件 | 是否已与 UI 解耦 | 小程序迁移方式 |
| --- | --- | --- | --- |
| 渲染 / 路由 / 事件 | `js/app.js` | 否，DOM 专用 | 拆为小程序页面与组件 |
| 视觉 | `css/*.css` | 否 | 转 WXSS，替换不支持的属性 |
| 八字 | `js/bazi.js` | 是（纯函数，无 DOM） | 直接复用，改为 CommonJS/ESM |
| 周易 | `js/yijing.js` | 基本是（依赖全局数据注入） | 改为显式数据注入 |
| 塔罗 | `js/tarot.js` | 基本是（依赖全局数据注入） | 同上 |
| AI 报告 | `js/ai-report.js` | 基本是（依赖全局数据注入） | 数据注入 + 请求传输适配 |
| 存储 | `js/storage.js` | 是（已抽象 adapter） | 注入 `wx.getStorageSync` 适配器 |
| 记忆 | `js/memory.js` | 是（依赖 Storage） | 直接复用 |
| 数据 | `data/*.json` → `js/data.js` | 数据结构可复用 | 改为 `data/index.js` 模块导出 |
| 配置 | `js/config.js` | 是 | 拆为小程序配置与后端 endpoint |

现有代码已经具备可迁移条件：核心计算不访问 DOM，存储已通过 `Storage.configureAdapter()` 支持替换底层适配器。

---

## 3. 推荐的小程序目录

```text
miniprogram/
├── app.js
├── app.json
├── app.wxss
├── assets/
│   ├── images/xuanjing-bg.jpg
│   └── icons/
├── pages/
│   ├── home/              # 玄境总览
│   ├── bazi/              # 生辰八字
│   ├── yijing/            # 周易 / 起卦
│   ├── tarot/             # 塔罗抽牌与图鉴
│   ├── report/            # 融合报告生成 / 阅读
│   ├── memory/            # 个人记忆
│   └── history/           # 历史报告
├── components/
│   ├── xj-header/
│   ├── glass-panel/
│   ├── hexagram-lines/
│   ├── tarot-card/
│   ├── tarot-spread/
│   ├── source-chip/
│   ├── modal-sheet/
│   └── empty-state/
├── core/
│   ├── bazi.js
│   ├── yijing.js
│   ├── tarot.js
│   └── ai-report.js
├── services/
│   ├── storage.js          # Storage.configureAdapter(wxAdapter)
│   ├── memory.js
│   ├── ai.js               # wx.request 安全代理
│   └── report-history.js
├── data/
│   ├── yijing.js
│   ├── tarot.js
│   └── report-templates.js
└── utils/
    ├── format.js
    └── event-bus.js
```

说明：

- 微信小程序 tabBar 最多 5 个页面，建议将「首页 / 周易 / 塔罗 / 报告」放入 tabBar，或在首页使用自定义宫格导航；「八字 / 记忆 / 历史」用 `wx.navigateTo` 打开。
- 如果使用自定义 tabBar，需评估 Android 低端机上的性能，避免过度动画。
- 报告详情可以作为 `pages/report/detail` 子页，历史页只保留列表。

---

## 4. 数据模块迁移

网页版为了兼容 `file://`，把 JSON 打包成 `js/data.js` 全局变量。小程序不需要 `fetch`，应改为模块：

```js
// data/tarot.js
const tarotData = require('./tarot.json'); // 若构建工具支持 JSON
// 或 require('../data/tarot.js')，在构建时将 JSON 转为 JS 模块
module.exports = tarotData;
```

建议把 `window.XUANJING_DATA` 全局依赖改为工厂参数或模块导入：

```js
// core/yijing.js
module.exports = function createYijing(data) {
  const byId = new Map(data.hexagrams.map((h) => [h.id, h]));
  // ...
  return { all, getById, cast, fromLineValues, daily };
};
```

```js
// pages/yijing/yijing.js
const yijingData = require('../../data/yijing.js');
const createYijing = require('../../core/yijing.js');
const Yijing = createYijing(yijingData);
```

八字模块不需要数据注入：

```js
const Bazi = require('../../core/bazi.js');
```

### 字段约定

| 对象 | 关键字段 |
| --- | --- |
| Bazi result | `ok`, `pillars[]`, `dayMaster`, `elements`, `month`, `method`, `boundaryWarning`, `display`, `timeKnown`, `timeNote`, `uncertainty` |
| Yijing hexagram | `id`, `name`, `fullName`, `binary`（自下而上）, `guaci`, `lines[6]`, `reading`, `advice`, `themes` |
| Yijing cast | `primary`, `changed`, `lines`, `movingPositions`, `movingLines`, `primaryBinary`, `changedBinary` |
| Tarot card | `id`, `name`, `nameEn`, `arcana`, `suit`, `keywords.upright/reversed`, `upright`, `reversed`, `symbolism`, `tone`, `glyph` |
| Tarot draw | `spread`, `cards[]`, `summary`, `dominantSuit`, `majorCount` |
| Report | `sections[]`, `compare`, `reflection[]`, `actions[]`, `sources`, `preferenceNote`, `isSample` |

八字结果与报告快照必须保持**只含派生数据**：不包含 `birthDate`、`birthTime`、原始输入对象。迁移时不要为了“方便”把整份表单存起来。

出生时间在新版本中是选填项：

- 表单分为日期、小时、分钟；日期必填，小时/分钟可留空。
- 若只填小时或只填分钟，小程序端也应提示补全，不能自动补 `00`。
- 无时间时 `timeKnown=false`，`pillars[3].unknown=true`，`ganzhi='未提供'`；正常情况下 `elements.total=6`。
- 不要把未知时柱放入五行、十神或命局统计。
- 报告与 DeepSeek 提示词都要读取 `timeKnown` / `timePolicy`，禁止补全时柱。
- 旧版完整四柱报告没有 `timeKnown` 字段时，迁移端应按“时间已知”处理，以兼容历史数据。

---

## 5. 存储迁移

`js/storage.js` 已提供统一数据接口，并允许替换底层适配器：

```js
// services/storage.js
const Storage = require('../core/storage.js');

const wxAdapter = {
  persistent: true,
  getItem(key) {
    return wx.getStorageSync(key) || null;
  },
  setItem(key, value) {
    wx.setStorageSync(key, value);
  },
  removeItem(key) {
    wx.removeStorageSync(key);
  }
};

Storage.configureAdapter(wxAdapter);

module.exports = Storage;
```

小程序 localStorage 被替换为微信本地缓存，两者的数据语义保持一致：

- `xj25.preferences.v1`
- `xj25.history.v1`

注意：

- 小程序 storage 大小上限通常约 10MB，本项目数据远低于此。
- 删除/清空必须继续使用显式确认弹窗（可使用自定义 modal 或 `wx.showModal`）。
- 不要在小程序启动时自动读取/恢复出生信息。若未来需要“保存草稿”，必须是单独、明确的用户操作，并提供删除入口。
- `Storage.getUsage()` 里的 `Blob` 在微信环境不存在。迁移时把字符字节估算改为：`JSON.stringify(value).length * 2` 或按 UTF-8 近似计算。

---

## 6. AI 报告迁移

### 6.1 本地模拟引擎

`core/ai-report.js` 的规则引擎可以复用，但需要：

1. 移除对 `window.XUANJING_DATA` 的全局依赖；
2. 通过参数注入 `reportTemplates`、`Bazi`、`Yijing`、`Tarot`；
3. 保留 `mode: 'simulation'`、`engineLabel`、`isSample` 与免责声明；
4. 保留 report section 的数据结构，页面层只负责渲染。

### 6.2 DeepSeek 真实接入

小程序包中**不得**出现 API Key。推荐架构：

```text
小程序
  └─ POST /api/xuanjing/report
       └─ 你的后端 / 微信云函数
            ├─ 校验用户与额度
            ├─ 从环境变量读取 DEEPSEEK_API_KEY
            ├─ 调用 DeepSeek Chat Completions
            └─ 返回结构化 JSON
```

微信端请求示例（仅示意，接口需要自行实现）：

```js
// services/ai.js
function requestReport(context) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: 'https://your-domain.example.com/api/xuanjing/report',
      method: 'POST',
      timeout: 60000,
      header: { 'content-type': 'application/json' },
      data: {
        question: context.question,
        bazi: context.baziSnapshot,
        yijing: context.yijingSummary,
        tarot: context.tarotSnapshot,
        preferences: context.authorizedPreferences
      },
      success(res) {
        if (res.statusCode === 200) resolve(res.data);
        else reject(new Error(`HTTP ${res.statusCode}`));
      },
      fail: reject
    });
  });
}
```

要求：

- 后端不得把系统提示或 API Key 回传前端；
- 必须限制问题长度、用户频率与输出格式；
- 仍要保留“文化反思，不是预测”的边界文本；
- 真实 AI 的输出必须由后端校验 schema，不能直接相信自由文本；
- 如果要公开发布小程序，需要完成微信小程序主体、域名与备案等平台合规要求；本地 Demo 不受这些要求影响。

---

## 7. UI / WXSS 迁移

### 7.1 页面骨架

- 将 `app.js` 中的每个 `renderXxx()` 渲染函数拆成一个独立 page。
- 将全局侧栏/顶栏拆成 `components/xj-header` 或每个页面共用的自定义组件。
- 将通用弹窗（hex 详情、塔罗详情、确认框、保存报告）拆成 `components/modal-sheet`。
- 将卡牌视觉生成逻辑从 DOM 字符串改为组件 `properties` 驱动：
  - `tone`、`glyph`、`roman`、`name`、`orientation`；
  - 使用 WXML 结构与 WXSS 背景/边框；
  - 星图 SVG 可改为 `<canvas>`、预生成 base64 或纯 CSS 星点。

### 7.2 WXSS 差异

| 网页特性 | 小程序处理 |
| --- | --- |
| `.page` 全局 DOM / innerHTML | 移除，改为 setData + WXML |
| 复杂 `color-mix()` | 改为预定义 rgba / 按 tone 写入 class |
| `backdrop-filter` | 低端机不支持，使用半透明纯色 + 纹理层 |
| CSS 变量 | 新版基础库支持；建议同时提供显式兜底值 |
| `background-image: url(local)` | 小程序 WXSS 对本地资源支持有限，建议用 `<image>` 绝对定位铺底 |
| `height: 100vh` | 使用 `windowHeight` / safe-area 适配 |
| `position: sticky` | 小程序支持有限，改为 fixed 或普通流式布局 |
| HTML `<details>` / `<summary>` | 改为状态控制的 view |
| `aspect-ratio` | 用固定高度比例或 padding-top 经典方案 |
| 复制到剪贴板 | `wx.setClipboardData` |
| 打印 | 小程序无浏览器打印，改为导出图片/PDF到后端或保存海报 |
| 页面动画 | WXSS keyframes 可用；复杂 3D 翻牌可降级为 opacity/translate 动画 |

### 7.3 视觉资产

- 首页背景仍可使用 `assets/images/xuanjing-bg.jpg`。
- 如果主视觉必须全屏固定，使用单独的 `<image class="ambient" mode="aspectFill">`，不要依赖 WXSS 的本地背景图。
- 塔罗卡面建议保留“几何 + 汉字印记”方向，不引入第三方受版权限制的牌面扫描图。

---

## 8. 路由与交互映射

| 网页 Hash | 小程序 |
| --- | --- |
| `#/home` | `pages/home/home` |
| `#/bazi` | `pages/bazi/bazi` |
| `#/yijing` | `pages/yijing/yijing` |
| `#/tarot` | `pages/tarot/tarot` |
| `#/report` | `pages/report/report` + `pages/report/detail` |
| `#/memory` | `pages/memory/memory` |
| `#/history` | `pages/history/history` |

会话状态迁移：

- 网页版当前把本次八字/卦象/牌阵保存在内存，刷新即丢失。
- 小程序可使用 `app.globalData.sessionBazi`、`sessionYijing`、`sessionTarot`，仍然不落盘。
- 从报告页返回时保留会话状态；小程序冷启动后应重新引导用户生成。
- 若未来提供“保存本次探索草稿”，必须是显式操作，并提供清除。

---

## 9. 分阶段迁移计划

### 阶段 1：纯逻辑包（0.5–1 天）

- 抽出 `core/bazi.js`、`core/yijing.js`、`core/tarot.js`、`core/ai-report.js`；
- 去除 `window` 与全局数据依赖；
- 使用 Node 测试跑通现有 `tests/core.test.mjs`；
- 产出稳定的数据 schema。

**验收**：无 DOM、无 wx、无网络的核心模块测试通过。

### 阶段 2：项目骨架与首页（1 天）

- 新建小程序项目；
- 配置 tabBar / 自定义导航；
- 迁移首页视觉与今日内容；
- 实现从首页到各模块的跳转。

### 阶段 3：八字 / 周易 / 塔罗页面（2–3 天）

- 分别迁移三个页面的表单、结果、筛选和弹窗；
- 适配 WXSS 与卡面组件；
- 保留所有边界提示和免责声明。

### 阶段 4：报告 / 记忆 / 历史（2 天）

- 迁移本地报告生成与阅读排版；
- 迁移记忆表单与 consent；
- 迁移历史保存、删除、清空；
- 用 `wx.showModal` 或自定义 modal 实现确认操作。

### 阶段 5：AI 安全代理（1–2 天 + 后端）

- 实现后端 endpoint / 云函数；
- API Key 存服务端环境变量；
- 接入结构化输出校验与限流；
- 在 UI 上继续标注“真实 AI / 模拟”状态。

### 阶段 6：联调与发布准备（1–2 天）

- iOS / Android 真机测试；
- 隐私协议、用户数据说明、注销与删除路径；
- 小程序平台审核与发布（如要公开）。

> 合计约 7–10 个工作日，不含平台审核等待与后端部署。此估算只针对功能迁移，不含新增需求。

---

## 10. 迁移验收清单

- [ ] 核心业务模块不引用 `window`、`document`、`localStorage`、`fetch`。
- [ ] 八字计算在 Node 与小程序端结果一致。
- [ ] 64 卦与 78 牌数据字段完全一致。
- [ ] 小程序存储适配器可读写两个 `xj25.*` key。
- [ ] 出生信息与未确认问题不落盘。
- [ ] 报告保存仍为显式动作，原始问题默认脱敏。
- [ ] 前端包中不存在 DeepSeek API Key。
- [ ] 模拟 AI 标识与文化边界在 UI 中保留。
- [ ] 记忆与历史可分别删除/清空。
- [ ] 移动端 390px 宽度无横向溢出（网页版已有测试）。
- [ ] 所有动画在低端机关闭后不影响功能。
- [ ] 在 iOS / Android 真机上完成一轮完整走查。

---

## 11. 当前不应做的事

- 不要直接把整个网页项目塞进 `web-view` 后宣称“已迁移为小程序”；这仍依赖网页与网络环境。
- 不要把 `index.html` 当作小程序页面。
- 不要在小程序前端代码里写 `sk-...` API Key。
- 不要把三套体系合成为分数或包装成科学预测。
- 不要承诺“未来一定准确”；页面上的阅读边界与免责声明应完整保留。

---

更多来源与许可信息见：

- `docs/THIRD-PARTY-NOTICES.md`
- `README.md`
- 网页端测试记录：`docs/TEST-REPORT.md`
