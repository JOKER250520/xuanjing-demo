/**
 * 玄境 25 · 个性化记忆
 * ------------------------------------------------------------
 * 只保存用户主动确认的阅读偏好，不保存出生日期、出生时间或原始问题。
 * 与历史报告完全分离，可逐项删除或整体清空。
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.Memory = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const Storage = root.Xuanjing && root.Xuanjing.Storage;
  if (!Storage) throw new Error('Memory 模块依赖 Storage，请先加载 js/storage.js');

  const STYLE_LABELS = { rational: '理性分析', gentle: '温柔陪伴', direct: '直白行动' };
  const LENGTH_LABELS = { brief: '精简', standard: '标准', deep: '深度' };
  const TOPIC_LABELS = {
    career: '事业与选择', relationship: '关系与连接', growth: '自我成长', decision: '重要抉择',
    learning: '学习与创作', wealth: '财富与资源', body: '身心节律', family: '家庭与归属'
  };
  const FIELD_LABELS = {
    style: '解读风格', length: '报告长度', topics: '关注主题', note: '阅读偏好'
  };

  function getAll() {
    const prefs = Storage.getPreferences();
    return Object.assign({}, prefs, {
      hasContent: Boolean(
        prefs.configured && (
          prefs.style !== 'rational' || prefs.length !== 'standard' ||
          prefs.topics.length || prefs.note || prefs.consent
        )
      ),
      labels: {
        style: STYLE_LABELS[prefs.style] || STYLE_LABELS.rational,
        length: LENGTH_LABELS[prefs.length] || LENGTH_LABELS.standard,
        topics: prefs.topics.map((key) => TOPIC_LABELS[key] || key),
        note: prefs.note
      }
    });
  }

  function save(patch) {
    if (patch && patch.topics) {
      patch.topics = patch.topics.filter((key) => Object.prototype.hasOwnProperty.call(TOPIC_LABELS, key));
    }
    const result = Storage.savePreferences(patch);
    return { ok: result.ok, preferences: result.preferences, memory: getAll() };
  }

  function removeField(field) {
    if (!Object.prototype.hasOwnProperty.call(FIELD_LABELS, field)) {
      return { ok: false, error: 'unknown-field', memory: getAll() };
    }
    const result = Storage.deletePreferenceField(field);
    return { ok: result.ok, preferences: result.preferences, memory: getAll() };
  }

  function clear() {
    const result = Storage.clearPreferences();
    return { ok: result.ok, memory: getAll() };
  }

  /** 只有用户明确开启 consent 才把偏好交给报告生成器。 */
  function getAuthorized() {
    const prefs = getAll();
    if (!prefs.configured || !prefs.consent) return null;
    return {
      style: prefs.style,
      length: prefs.length,
      topics: prefs.topics.slice(),
      note: prefs.note,
      updatedAt: prefs.updatedAt
    };
  }

  function summarize() {
    const prefs = getAll();
    if (!prefs.configured) {
      return { configured: false, text: '尚未建立阅读记忆。所有内容只存在于当前会话。' };
    }
    const parts = [prefs.labels.style, prefs.labels.length];
    if (prefs.labels.topics.length) parts.push(prefs.labels.topics.join('、'));
    return {
      configured: true,
      consent: prefs.consent,
      text: `${parts.join(' · ')}${prefs.consent ? ' · 已授权用于报告' : ' · 未授权用于报告'}`
    };
  }

  return {
    STYLE_LABELS,
    LENGTH_LABELS,
    TOPIC_LABELS,
    FIELD_LABELS,
    getAll,
    save,
    removeField,
    clear,
    getAuthorized,
    summarize
  };
});
