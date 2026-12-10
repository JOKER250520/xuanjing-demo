/**
 * 玄境 25 · 前端运行配置
 * ------------------------------------------------------------
 * 安全说明：
 * - 此处永远不要放置真实 API Key。
 * - DeepSeek 接入必须经过你自己的后端 / Serverless 代理；代理负责鉴权与密钥保管。
 * - 第一版默认关闭远程 AI，只使用本地模拟引擎。
 */
window.XUANJING_CONFIG = Object.freeze({
  appName: '玄境 25',
  version: '1.0.0',
  build: 'local-demo',
  deepseek: Object.freeze({
    enabled: false,
    endpoint: '',            // 例如 https://your-proxy.example.com/api/deepseek
    model: 'deepseek-chat',
    note: '必须由安全后端代理调用；前端不保存 API Key。'
  }),
  featureFlags: Object.freeze({
    remoteAI: false,
    exportReport: true,
    printReport: true
  })
});
