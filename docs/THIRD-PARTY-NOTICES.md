# 第三方数据、素材与许可说明

本项目为文化探索网页原型。以下说明用于区分项目原创内容与第三方来源。

## 1. 主视觉图片

- 文件：`assets/images/xuanjing-bg.jpg`
- 来源：由本项目需求方提供的 Joker 25 塔罗图像。
- 用途：仅随本演示项目使用，用于首页与全站氛围背景。
- 说明：项目代码不声称拥有该图片的额外商业授权；如需公开商用，请由提供方确认授权范围。

## 2. 周易经典文本

- 内容：六十四卦的卦名、卦辞、爻辞、《象》文。
- 来源：公版《周易》经典文本。编纂时参考了公开的六十四卦数字化整理项目（如 `threemachines/i-ching`、`liujuntao123/yijing` 等），仅提取经典文本，不使用其现代翻译与注疏。
- 校勘状态：**未进行逐字校勘**，仅清理了明显空格并修正一处明显的“徽繹 / 徽纆”形近问题；异体字、句读与个别字句可能与其他版本不同。页面明确标注为“经典文本参考本”，不宣称为权威定本。
- 现代中文文化阐释、主题标签、行动提示：由玄境 25 项目编辑，非传统注疏定本。
- 版本差异：通行本在不同出版物中可能存在个别字句差异；项目展示时会注明参考本性质。

## 3. 塔罗数据

- 数据集：**Tarotoo Tarot Card Meanings**
- 发布方：Tarotoo（tarotoo.com）
- 许可：MIT License
- 数据集主页：<https://huggingface.co/datasets/Tarotoo/tarotoo-tarot-card-meanings>
- 源仓库：<https://github.com/Tarotoo-com/tarotoo-tarot-dataset>
- 使用方式：使用其牌名、牌组结构、基础牌义与关键词作为参考，进行中文化重写、字段重组与补充象征描述。项目中的中文牌义与牌面象征为改编/再创作，不代表 Tarotoo 的官方中文版本。

MIT License 文本（依原数据集许可要求保留）：

```text
MIT License

Copyright (c) Tarotoo

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 4. 塔罗卡面视觉

本项目**不包含** Rider–Waite–Smith 或其他第三方牌面扫描图。全部卡面由 CSS 与内联 SVG 程序化生成，使用几何边框、星图、汉字印记与色调节奏作为原创视觉语言。

## 5. 字体

项目刻意不加载网络字体。界面使用 Windows / macOS / 移动系统中的本地字体：

- 中文标题：宋体、STSong、Songti SC 等衬线字体；
- 正文：微软雅黑、苹方、思源黑体等系统无衬线字体；
- 拉丁与数字：Consolas 等系统等宽字体。

因此整站可完全离线运行，也不需要为字体单独处理授权。

## 6. 开源代码

项目自身代码为原创实现，未直接复制第三方 JavaScript 库。应用运行时不依赖 React、Vue、jQuery、D3 等框架。若未来引入第三方库，请在此文件中补充其许可证。

## 7. 免责声明

本项目用于文化展示与自我反思，不构成命理诊断、确定性预测、医疗、心理、法律或投资建议。三种象征体系来自不同文化传统，并置阅读不等于科学整合，也不声称经过科学验证。
