/**
 * 玄境 25 · 本地存储适配层
 * ------------------------------------------------------------
 * 所有持久化数据都经由本模块；页面与计算模块不直接调用 localStorage。
 * 这样迁移到微信小程序时，只需替换本文件的 adapter（wx.getStorageSync 等）。
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.Storage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const KEYS = {
    preferences: 'xj25.preferences.v1',
    history: 'xj25.history.v1',
    vault: 'xj25.vault.v1',
    meta: 'xj25.meta.v1'
  };
  const MAX_HISTORY = 60;
  const MAX_VAULT = 120;
  const DEFAULT_PREFERENCES = {
    version: 1,
    configured: false,
    consent: false,
    style: 'rational',
    length: 'standard',
    topics: [],
    note: '',
    updatedAt: null
  };

  function createMemoryAdapter() {
    const map = new Map();
    return {
      getItem(key) { return map.has(key) ? map.get(key) : null; },
      setItem(key, value) { map.set(key, String(value)); },
      removeItem(key) { map.delete(key); },
      key(index) { return Array.from(map.keys())[index] || null; },
      get length() { return map.size; }
    };
  }

  function resolveAdapter(custom) {
    if (custom) return custom;
    try {
      if (root.localStorage) {
        const probe = '__xj25_probe__';
        root.localStorage.setItem(probe, '1');
        root.localStorage.removeItem(probe);
        return root.localStorage;
      }
    } catch (err) {
      // 隐私模式 / 浏览器禁用 storage 时退回内存，页面仍可使用但刷新后丢失。
    }
    return createMemoryAdapter();
  }

  let adapter = resolveAdapter(null);
  let persistent = (() => {
    try { return adapter === root.localStorage; } catch (err) { return false; }
  })();

  /**
   * 替换底层存储适配器。迁移到微信小程序时传入 wx storage 适配器：
   * Storage.configureAdapter({
   *   getItem: (key) => wx.getStorageSync(key) || null,
   *   setItem: (key, value) => wx.setStorageSync(key, value),
   *   removeItem: (key) => wx.removeStorageSync(key)
   * });
   */
  function configureAdapter(customAdapter) {
    if (!customAdapter || typeof customAdapter.getItem !== 'function' || typeof customAdapter.setItem !== 'function' || typeof customAdapter.removeItem !== 'function') {
      return { ok: false, error: 'invalid-adapter', persistent };
    }
    adapter = resolveAdapter(customAdapter);
    try {
      persistent = customAdapter.persistent === true || adapter === root.localStorage;
    } catch (err) {
      persistent = customAdapter.persistent === true;
    }
    emit('xj25:storage-adapter', { persistent });
    return { ok: true, persistent, adapter: customAdapter.persistent === true ? 'custom-persistent' : persistent ? 'localStorage' : 'custom' };
  }

  function emit(name, detail) {
    try {
      if (typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
        root.dispatchEvent(new root.CustomEvent(name, { detail }));
      }
    } catch (err) { /* non-browser test environment */ }
  }

  function safeParse(raw, fallback) {
    if (!raw) return fallback;
    try {
      const value = JSON.parse(raw);
      return value == null ? fallback : value;
    } catch (err) {
      return fallback;
    }
  }

  function read(key, fallback) {
    try { return safeParse(adapter.getItem(key), fallback); }
    catch (err) { return fallback; }
  }

  function write(key, value) {
    try {
      adapter.setItem(key, JSON.stringify(value));
      emit('xj25:storage', { key, ok: true });
      return true;
    } catch (err) {
      emit('xj25:storage', { key, ok: false, error: String(err) });
      return false;
    }
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizePreferences(input) {
    const p = Object.assign({}, DEFAULT_PREFERENCES, input || {});
    p.version = 1;
    p.style = ['rational', 'gentle', 'direct'].includes(p.style) ? p.style : 'rational';
    p.length = ['brief', 'standard', 'deep'].includes(p.length) ? p.length : 'standard';
    p.topics = Array.isArray(p.topics)
      ? Array.from(new Set(p.topics.filter((t) => typeof t === 'string').slice(0, 8)))
      : [];
    p.note = typeof p.note === 'string' ? p.note.slice(0, 500) : '';
    p.consent = Boolean(p.consent);
    p.configured = Boolean(p.configured);
    p.updatedAt = p.updatedAt || null;
    return p;
  }

  function getPreferences() {
    return normalizePreferences(read(KEYS.preferences, clone(DEFAULT_PREFERENCES)));
  }

  function savePreferences(patch) {
    const next = normalizePreferences(Object.assign({}, getPreferences(), patch || {}));
    next.configured = true;
    next.updatedAt = new Date().toISOString();
    const ok = write(KEYS.preferences, next);
    return { ok, preferences: next };
  }

  function deletePreferenceField(field) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_PREFERENCES, field)) {
      return { ok: false, preferences: getPreferences(), error: 'unknown-field' };
    }
    const current = getPreferences();
    const next = Object.assign({}, current, { [field]: clone(DEFAULT_PREFERENCES[field]) });
    next.configured = true;
    next.updatedAt = new Date().toISOString();
    const ok = write(KEYS.preferences, next);
    return { ok, preferences: next };
  }

  function clearPreferences() {
    try {
      adapter.removeItem(KEYS.preferences);
      emit('xj25:storage', { key: KEYS.preferences, ok: true, cleared: true });
      return { ok: true, preferences: getPreferences() };
    } catch (err) {
      return { ok: false, preferences: getPreferences(), error: String(err) };
    }
  }

  function normalizeHistoryItem(item) {
    if (!item || typeof item !== 'object') return null;
    if (!item.id || !item.sections) return null;
    return {
      id: String(item.id),
      createdAt: item.createdAt || new Date().toISOString(),
      title: String(item.title || '未命名报告').slice(0, 80),
      question: typeof item.question === 'string' ? item.question.slice(0, 2000) : '',
      questionRedacted: Boolean(item.questionRedacted),
      mode: item.mode || 'simulation',
      engine: item.engine || 'local-rules-1.0',
      style: item.style || 'rational',
      styleLabel: item.styleLabel || '',
      length: item.length || 'standard',
      lengthLabel: item.lengthLabel || '',
      scope: item.scope || 'all',
      relation: item.relation || null,
      detectedTopics: Array.isArray(item.detectedTopics) ? item.detectedTopics : [],
      missing: Array.isArray(item.missing) ? item.missing : [],
      sources: item.sources || {},
      opening: item.opening || {},
      sections: Array.isArray(item.sections) ? item.sections : [],
      compare: item.compare || null,
      reflection: Array.isArray(item.reflection) ? item.reflection : [],
      actions: Array.isArray(item.actions) ? item.actions : [],
      closing: item.closing || '',
      disclaimer: item.disclaimer || '',
      privacyNote: item.privacyNote || '',
      preferenceNote: item.preferenceNote || '',
      reflectionIntro: item.reflectionIntro || '',
      engineLabel: item.engineLabel || '本地模拟 AI',
      topMeta: item.topMeta || null,
      isSample: Boolean(item.isSample),
      preferencesUsed: Boolean(item.preferencesUsed),
      version: item.version || 2
    };
  }

  function getHistory() {
    const raw = read(KEYS.history, []);
    if (!Array.isArray(raw)) return [];
    return raw.map(normalizeHistoryItem).filter(Boolean)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function saveReport(report) {
    const item = normalizeHistoryItem(report);
    if (!item) return { ok: false, error: 'invalid-report', history: getHistory() };
    const history = getHistory().filter((entry) => entry.id !== item.id);
    history.unshift(item);
    const trimmed = history.slice(0, MAX_HISTORY);
    const ok = write(KEYS.history, trimmed);
    emit('xj25:history-changed', { action: 'save', id: item.id });
    return { ok, report: item, history: trimmed };
  }

  function getReport(id) {
    return getHistory().find((item) => item.id === id) || null;
  }

  function deleteReport(id) {
    const history = getHistory().filter((item) => item.id !== String(id));
    const ok = write(KEYS.history, history);
    emit('xj25:history-changed', { action: 'delete', id: String(id) });
    return { ok, history };
  }

  function clearHistory() {
    const ok = write(KEYS.history, []);
    emit('xj25:history-changed', { action: 'clear' });
    return { ok, history: [] };
  }

  /* ------------------------------------------------------------------
     卡牌仓库（独立存放抽到的镭射卡牌，不包含具体生日等敏感私人信息）
     ------------------------------------------------------------------ */
  function normalizeVaultCard(item) {
    if (!item || typeof item !== 'object' || !item.code) return null;
    return {
      id: String(item.id || `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`),
      savedAt: item.savedAt || new Date().toISOString(),
      code: String(item.code).slice(0, 120),
      title: String(item.title || '玄境典藏卡').slice(0, 60),
      rarityKey: String(item.rarityKey || 'blue'),
      rarityTier: String(item.rarityTier || 'R'),
      rarityLabel: String(item.rarityLabel || '苍穹微光'),
      serial: String(item.serial || '0000'),
      question: typeof item.question === 'string' ? item.question.slice(0, 80) : '',
      relationKey: typeof item.relationKey === 'string' ? item.relationKey.slice(0, 24) : '',
      relationLabel: typeof item.relationLabel === 'string' ? item.relationLabel.slice(0, 24) : '',
      sourceType: String(item.sourceType || 'report'),
      diceSummary: typeof item.diceSummary === 'string' ? item.diceSummary.slice(0, 120) : ''
    };
  }

  function getVault() {
    const raw = read(KEYS.vault, []);
    if (!Array.isArray(raw)) return [];
    return raw.map(normalizeVaultCard).filter(Boolean)
      .sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
  }

  function saveToVault(cardRecord) {
    const item = normalizeVaultCard(cardRecord);
    if (!item) return { ok: false, error: 'invalid-card', vault: getVault() };
    const vault = getVault().filter((entry) => entry.code !== item.code);
    vault.unshift(item);
    const trimmed = vault.slice(0, MAX_VAULT);
    const ok = write(KEYS.vault, trimmed);
    emit('xj25:vault-changed', { action: 'save', id: item.id });
    return { ok, card: item, vault: trimmed };
  }

  function deleteFromVault(id) {
    const vault = getVault().filter((item) => item.id !== String(id));
    const ok = write(KEYS.vault, vault);
    emit('xj25:vault-changed', { action: 'delete', id: String(id) });
    return { ok, vault };
  }

  function clearVault() {
    const ok = write(KEYS.vault, []);
    emit('xj25:vault-changed', { action: 'clear' });
    return { ok, vault: [] };
  }

  /** 导出卡牌仓库 JSON 备份（用于跨设备、换浏览器或防清缓存丢失） */
  function exportVaultJSON() {
    return JSON.stringify({
      app: 'xuanjing-25',
      type: 'card-vault-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      cards: getVault()
    }, null, 2);
  }

  /** 导入并合并卡牌仓库备份（按 code 去重，不覆盖已有收藏） */
  function importVaultJSON(rawText) {
    const parsed = safeParse(rawText, null);
    const list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.cards) ? parsed.cards : null);
    if (!list) return { ok: false, error: 'invalid-backup', added: 0, total: getVault().length };
    const existing = getVault();
    const byCode = new Map(existing.map((c) => [c.code, c]));
    let added = 0;
    list.forEach((raw) => {
      const item = normalizeVaultCard(raw);
      if (item && !byCode.has(item.code)) {
        byCode.set(item.code, item);
        added += 1;
      }
    });
    const merged = Array.from(byCode.values())
      .sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt))
      .slice(0, MAX_VAULT);
    const ok = write(KEYS.vault, merged);
    emit('xj25:vault-changed', { action: 'import', added });
    return { ok, added, total: merged.length, vault: merged };
  }

  function clearAll() {
    let ok = true;
    [KEYS.preferences, KEYS.history, KEYS.vault].forEach((key) => {
      try { adapter.removeItem(key); } catch (err) { ok = false; }
    });
    emit('xj25:storage', { key: '*', ok, cleared: true });
    return { ok };
  }

  function getUsage() {
    let bytes = 0;
    [KEYS.preferences, KEYS.history, KEYS.vault].forEach((key) => {
      try {
        const value = adapter.getItem(key) || '';
        bytes += new Blob([value]).size;
      } catch (err) {
        // fallback below
        try { bytes += (adapter.getItem(key) || '').length * 2; } catch (e2) { /* noop */ }
      }
    });
    return {
      bytes,
      kb: Math.round((bytes / 1024) * 10) / 10,
      historyCount: getHistory().length,
      vaultCount: getVault().length,
      persistent,
      adapter: persistent ? 'localStorage' : 'memory'
    };
  }

  function getMeta() {
    return read(KEYS.meta, { firstVisit: null });
  }

  function markVisit() {
    const meta = getMeta();
    const now = new Date().toISOString();
    const next = Object.assign({}, meta, {
      firstVisit: meta.firstVisit || now,
      lastVisit: now,
      visits: Number(meta.visits || 0) + 1
    });
    write(KEYS.meta, next);
    return next;
  }

  return {
    KEYS,
    MAX_HISTORY,
    DEFAULT_PREFERENCES,
    get persistent() { return persistent; },
    isPersistent() { return persistent; },
    configureAdapter,
    getPreferences,
    savePreferences,
    deletePreferenceField,
    clearPreferences,
    getHistory,
    getReport,
    saveReport,
    deleteReport,
    clearHistory,
    getVault,
    saveToVault,
    deleteFromVault,
    clearVault,
    exportVaultJSON,
    importVaultJSON,
    clearAll,
    getUsage,
    getMeta,
    markVisit,
    _createMemoryAdapter: createMemoryAdapter,
    _normalizePreferences: normalizePreferences
  };
});
