# Fonts / 字体说明

本项目不使用网络字体，也不需要在此目录放置字体文件。

界面字体采用系统字体回退栈：

- 中文标题与报告正文：`Songti SC` / `STSong` / `SimSun` / `Noto Serif CJK SC`
- 界面正文：`Microsoft YaHei` / `PingFang SC` / `Noto Sans CJK SC`
- 拉丁与数字：`Consolas` / `SFMono-Regular`

这样做的好处：

1. 完全离线，不请求 Google Fonts 等外部服务；
2. 避免字体文件体积和授权问题；
3. 在 Windows 本地双击打开时仍有稳定的宋体 / 雅黑观感。

如果你希望未来加入品牌字体，可在此放入 WOFF2 文件并在 `css/style.css` 的 `@font-face` 中引用，同时确认该字体的商用授权。
