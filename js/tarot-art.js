/**
 * 玄境 25 · 78 牌古典鎏金 3D 立体插画引擎（含品牌 Logo 盾徽融合水印）
 * ------------------------------------------------------------
 * 统一复刻《宝剑三》的艺术语言：
 * - 古典羊皮纸金边 + 深蓝鎏金藤蔓巴洛克画框 + 四角日月星辰徽章
 * - 底部鎏金盾徽无缝铸入品牌几何 Logo + 画心低透明度星轨暗纹水印
 * - 3D 体积光影插画：支持多景深分层 (bg / hero / frame)，配合 CSS translateZ 实现裸眼 3D 立体镭射效果
 * - 预留 CUSTOM_ART 实图映射表：宝剑三 (id=52) 直接加载高清实图，后续批量生图放入 assets/images/tarot/ 即可自动接管
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Xuanjing = root.Xuanjing || {};
  root.Xuanjing.TarotArt = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // 已有高清实图的牌面映射（未来通过 ComfyUI/FLUX 批量生成后直接在此登记或按 id 自动扩展）
  const CUSTOM_ART = {
    52: 'assets/images/tarot/card-52.webp'
  };

  // 用户上传的品牌几何 Logo 精确矢量路径（基于 0 0 100 100 坐标系）
  const BRAND_LOGO_PATH = 'M34 16 L68 38 L34 60 Z M34 60 L60 82 L60 60 M52 60 L68 60';

  const PALETTES = {
    ember: { bg1: '#351728', bg2: '#180d1d', bg3: '#261420', main: '#f0b878', glow: '#ffe7b8', sub: '#d85c5c', sky: '#ff9670', cloud: '#2a1a28' },
    tide: { bg1: '#122c42', bg2: '#0b1626', bg3: '#142238', main: '#7be4d8', glow: '#d8fff8', sub: '#6fa4e8', sky: '#58c8e8', cloud: '#13283d' },
    steel: { bg1: '#1e2c40', bg2: '#0f1624', bg3: '#182234', main: '#cfdcf0', glow: '#f4f8ff', sub: '#8aa4d6', sky: '#9ec4f0', cloud: '#1d293a' },
    jade: { bg1: '#13322c', bg2: '#0b1b19', bg3: '#162b26', main: '#8ae2b6', glow: '#e2ffef', sub: '#e6c478', sky: '#68cfa0', cloud: '#162e29' },
    gold: { bg1: '#2e2238', bg2: '#140f22', bg3: '#221830', main: '#ecd08c', glow: '#fff2cc', sub: '#b48bff', sky: '#7be4d8', cloud: '#241b33' }
  };

  function getPalette(card) {
    return PALETTES[(card && card.tone) || 'gold'] || PALETTES.gold;
  }

  function hasCustomImage(card) {
    return Boolean(card && CUSTOM_ART[Number(card.id)]);
  }

  function getCustomImage(card) {
    return (card && CUSTOM_ART[Number(card.id)]) || '';
  }

  function seededRandom(seedNum) {
    let s = (Number(seedNum || 1) * 7919 + 31337) >>> 0;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function sparkle(cx, cy, r, fill, opacity = 0.88) {
    const k = r * 0.24;
    return `<path d="M${cx} ${cy - r} Q${cx + k} ${cy - k} ${cx + r} ${cy} Q${cx + k} ${cy + k} ${cx} ${cy + r} Q${cx - k} ${cy + k} ${cx - r} ${cy} Q${cx - k} ${cy - k} ${cx} ${cy - r}Z" fill="${fill}" opacity="${opacity}"/>`;
  }

  /** 绘制 3D 体积光影单件小牌器物（权杖 / 圣杯 / 宝剑 / 星币） */
  function miniSuitObject(suit, cx, cy, scale, rot, uid, p) {
    const tf = `translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${rot}) scale(${scale.toFixed(2)})`;
    if (suit === 'wands') {
      return `<g transform="${tf}" filter="url(#f-drop-${uid})">
        <line x1="0" y1="-34" x2="0" y2="34" stroke="url(#g-gold3d-${uid})" stroke-width="5.5" stroke-linecap="round"/>
        <line x1="-1.2" y1="-32" x2="-1.2" y2="32" stroke="#fff7df" stroke-width="1.2" opacity="0.65"/>
        <path d="M0 -42 C8 -32 8 -22 0 -16 C-8 -22 -8 -32 0 -42 Z" fill="url(#g-ruby-${uid})"/>
        <path d="M-8 -10 Q0 -16 8 -10 M-6 12 Q0 7 6 12" fill="none" stroke="#e9c87a" stroke-width="1.6" stroke-linecap="round"/>
      </g>`;
    }
    if (suit === 'cups') {
      return `<g transform="${tf}" filter="url(#f-drop-${uid})">
        <path d="M-15 -22 L15 -22 C15 -2 8 8 0 11 C-8 8 -15 -2 -15 -22 Z" fill="url(#g-gold3d-${uid})"/>
        <ellipse cx="0" cy="-22" rx="15" ry="4.2" fill="${p.glow}" opacity="0.88"/>
        <ellipse cx="0" cy="-22" rx="11" ry="2.4" fill="${p.sky}" opacity="0.72"/>
        <rect x="-2.6" y="10" width="5.2" height="14" rx="2" fill="url(#g-gold3d-${uid})"/>
        <path d="M-11 26 Q0 19 11 26 Z" fill="url(#g-gold3d-${uid})"/>
        <path d="M-9 -16 C-8 -6 -4 1 -2 4" fill="none" stroke="#ffffff" stroke-width="1.3" opacity="0.55" stroke-linecap="round"/>
      </g>`;
    }
    if (suit === 'swords') {
      return `<g transform="${tf}" filter="url(#f-drop-${uid})">
        <polygon points="0,-42 4.6,-24 3.4,18 -3.4,18 -4.6,-24" fill="url(#g-steel3d-${uid})"/>
        <line x1="0" y1="-39" x2="0" y2="17" stroke="#ffffff" stroke-width="1.3" opacity="0.85"/>
        <path d="M-15 16 Q0 23 15 16 Q0 19 -15 16 Z" fill="url(#g-gold3d-${uid})"/>
        <rect x="-2.5" y="19" width="5" height="13" rx="1.8" fill="#5e3a28"/>
        <polygon points="0,31 4,35 0,39 -4,35" fill="url(#g-ruby-${uid})"/>
      </g>`;
    }
    // pentacles
    return `<g transform="${tf}" filter="url(#f-drop-${uid})">
      <circle cx="0" cy="0" r="19" fill="url(#g-gold3d-${uid})"/>
      <circle cx="0" cy="0" r="15.5" fill="${p.bg2}" opacity="0.72"/>
      <circle cx="0" cy="0" r="15.5" fill="none" stroke="#fff0c0" stroke-width="1" opacity="0.7"/>
      <polygon points="0,-13 3.4,-4 13,-4 5.2,2 8.2,11 0,5.5 -8.2,11 -5.2,2 -13,-4 -3.4,-4" fill="none" stroke="url(#g-gold3d-${uid})" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="0" cy="0" r="2.6" fill="#fff4d2"/>
    </g>`;
  }

  /** 小牌点数 1~10 的经典对称坐标排布 */
  function minorLayoutPoints(rank) {
    const layouts = {
      1: [[100, 134, 1.55, 0]],
      2: [[70, 134, 1.15, -10], [130, 134, 1.15, 10]],
      3: [[64, 140, 1.0, -18], [100, 126, 1.12, 0], [136, 140, 1.0, 18]],
      4: [[68, 98, 0.88, -6], [132, 98, 0.88, 6], [68, 168, 0.88, 6], [132, 168, 0.88, -6]],
      5: [[64, 94, 0.8, -8], [136, 94, 0.8, 8], [100, 134, 0.92, 0], [64, 174, 0.8, 8], [136, 174, 0.8, -8]],
      6: [[68, 88, 0.72, 0], [132, 88, 0.72, 0], [68, 134, 0.72, 0], [132, 134, 0.72, 0], [68, 180, 0.72, 0], [132, 180, 0.72, 0]],
      7: [[64, 88, 0.68, 0], [136, 88, 0.68, 0], [100, 108, 0.72, 0], [64, 138, 0.68, 0], [136, 138, 0.68, 0], [72, 182, 0.68, 0], [128, 182, 0.68, 0]],
      8: [[68, 82, 0.64, 0], [132, 82, 0.64, 0], [68, 116, 0.64, 0], [132, 116, 0.64, 0], [68, 152, 0.64, 0], [132, 152, 0.64, 0], [68, 186, 0.64, 0], [132, 186, 0.64, 0]],
      9: [[62, 86, 0.6, 0], [100, 86, 0.6, 0], [138, 86, 0.6, 0], [62, 134, 0.6, 0], [100, 134, 0.66, 0], [138, 134, 0.6, 0], [62, 182, 0.6, 0], [100, 182, 0.6, 0], [138, 182, 0.6, 0]],
      10: [[64, 80, 0.56, 0], [136, 80, 0.56, 0], [100, 96, 0.58, 0], [62, 124, 0.56, 0], [138, 124, 0.56, 0], [62, 158, 0.56, 0], [138, 158, 0.56, 0], [100, 174, 0.58, 0], [68, 194, 0.56, 0], [132, 194, 0.56, 0]]
    };
    return layouts[rank] || layouts[1];
  }

  /** 宫廷牌（侍从/骑士/王后/国王）3D 皇家徽章 */
  function courtHeroSVG(card, uid, p) {
    const rank = Number(card.rank || 11);
    const crown = rank >= 13
      ? `<path d="M62 96 L72 72 L86 86 L100 62 L114 86 L128 72 L138 96 Z" fill="url(#g-gold3d-${uid})" filter="url(#f-drop-${uid})"/>`
      : (rank === 12
        ? `<path d="M66 96 L82 68 L100 84 L118 68 L134 96 Z" fill="url(#g-gold3d-${uid})" filter="url(#f-drop-${uid})"/>`
        : `<path d="M74 96 L100 68 L126 96 Z" fill="url(#g-gold3d-${uid})" filter="url(#f-drop-${uid})"/>`);
    return `
      <path d="M100 84 L144 102 L138 158 C134 182 118 198 100 206 C82 198 66 182 62 158 L56 102 Z" fill="url(#g-shield-${uid})" stroke="url(#g-gold3d-${uid})" stroke-width="2.6" filter="url(#f-drop-${uid})"/>
      ${crown}
      ${miniSuitObject(card.suit, 100, 146, 1.15, 0, uid, p)}
      <circle cx="100" cy="80" r="4" fill="url(#g-ruby-${uid})"/>
    `;
  }

  /** 22 张大阿尔卡那专属 3D 体积光影主画 */
  function majorHeroSVG(id, uid, p) {
    const group = id % 7;
    if ([0, 19, 17].includes(id)) {
      // 愚者 / 太阳 / 星星：立体耀日与星穹双翼
      return `
        <path d="M38 206 L78 162 L104 184 L132 152 L166 206 Z" fill="url(#g-mtn-${uid})" opacity="0.88"/>
        <path d="M100 124 C66 100 38 102 26 124 C48 134 72 144 100 132 C128 144 152 134 174 124 C162 102 134 100 100 124 Z" fill="url(#g-gold3d-${uid})" opacity="0.52" filter="url(#f-drop-${uid})"/>
        <circle cx="100" cy="108" r="28" fill="url(#g-sun3d-${uid})" filter="url(#f-drop-${uid})"/>
        <circle cx="92" cy="100" r="8" fill="#ffffff" opacity="0.45"/>
        ${sparkle(100, 108, 16, '#fff8e2', 0.95)}
        ${sparkle(54, 78, 8, p.glow, 0.85)}
        ${sparkle(146, 82, 7, p.sky, 0.85)}
      `;
    }
    if ([2, 18, 9, 12].includes(id)) {
      // 女祭司 / 月亮 / 隐者 / 倒吊人：立体双柱与浮雕新月
      return `
        <rect x="34" y="76" width="16" height="130" rx="4" fill="url(#g-pillar-${uid})" stroke="#d9b870" stroke-width="1" filter="url(#f-drop-${uid})"/>
        <rect x="150" y="76" width="16" height="130" rx="4" fill="url(#g-pillar-${uid})" stroke="#d9b870" stroke-width="1" filter="url(#f-drop-${uid})"/>
        <path d="M118 76 A44 44 0 1 0 118 164 A32 32 0 1 1 118 76 Z" fill="url(#g-gold3d-${uid})" filter="url(#f-drop-${uid})"/>
        <ellipse cx="100" cy="196" rx="54" ry="12" fill="url(#g-water-${uid})" opacity="0.72"/>
        <path d="M62 196 Q100 186 138 196" fill="none" stroke="${p.glow}" stroke-width="1.3" opacity="0.65"/>
        ${sparkle(136, 102, 8, p.sky, 0.9)}
      `;
    }
    if ([16, 13, 15].includes(id)) {
      // 高塔 / 死神 / 恶魔：雷电暗云与立体尖塔/红晶
      return `
        <polygon points="80,206 86,92 114,92 120,206" fill="url(#g-pillar-${uid})" stroke="#d9b870" stroke-width="1.4" filter="url(#f-drop-${uid})"/>
        <path d="M78 92 L88 74 L100 84 L112 74 L122 92 Z" fill="url(#g-gold3d-${uid})" filter="url(#f-drop-${uid})"/>
        <path d="M148 56 L112 96 L128 100 L96 142" fill="none" stroke="#e4f4ff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" filter="url(#f-drop-${uid})"/>
        <circle cx="100" cy="144" r="14" fill="url(#g-ruby-${uid})" filter="url(#f-drop-${uid})"/>
      `;
    }
    if ([3, 6, 14].includes(id)) {
      // 皇后 / 恋人 / 节制：立体红心圣莲与交叠星环
      return `
        <circle cx="80" cy="126" r="32" fill="none" stroke="url(#g-gold3d-${uid})" stroke-width="2.4" opacity="0.82"/>
        <circle cx="120" cy="126" r="32" fill="none" stroke="${p.sky}" stroke-width="2.4" opacity="0.82"/>
        <path d="M100 176 C62 148 56 106 80 96 C92 91 98 102 100 108 C102 102 108 91 120 96 C144 106 138 148 100 176 Z" fill="url(#g-ruby-${uid})" filter="url(#f-drop-${uid})"/>
        <ellipse cx="85" cy="116" rx="8" ry="12" transform="rotate(-22 85 116)" fill="#ffffff" opacity="0.28"/>
        ${sparkle(100, 134, 11, '#fff6dc', 0.9)}
      `;
    }
    if ([4, 7, 8, 11].includes(id)) {
      // 皇帝 / 战车 / 力量 / 正义：立体圣剑盾牌与皇冠
      return `
        <path d="M100 72 L148 92 L142 154 C138 180 120 198 100 206 C80 198 62 180 58 154 L52 92 Z" fill="url(#g-shield-${uid})" stroke="url(#g-gold3d-${uid})" stroke-width="2.8" filter="url(#f-drop-${uid})"/>
        ${miniSuitObject('swords', 100, 138, 1.25, 0, uid, p)}
        <path d="M72 86 L84 64 L100 76 L116 64 L128 86 Z" fill="url(#g-gold3d-${uid})" filter="url(#f-drop-${uid})"/>
      `;
    }
    // 魔术师 / 教皇 / 命运之轮 / 审判 / 世界：立体黄金星盘
    return `
      <ellipse cx="100" cy="134" rx="56" ry="22" transform="rotate(-26 100 134)" fill="none" stroke="${p.sky}" stroke-width="2.2" opacity="0.82"/>
      <ellipse cx="100" cy="134" rx="56" ry="22" transform="rotate(26 100 134)" fill="none" stroke="url(#g-gold3d-${uid})" stroke-width="2.2" opacity="0.85"/>
      <circle cx="100" cy="134" r="36" fill="url(#g-gold3d-${uid})" opacity="0.92" filter="url(#f-drop-${uid})"/>
      <circle cx="100" cy="134" r="24" fill="${p.bg2}" opacity="0.85"/>
      <circle cx="100" cy="134" r="12" fill="url(#g-ruby-${uid})"/>
      ${sparkle(100, 134, 13, '#ffffff', 0.94)}
      <circle cx="${group % 2 ? 148 : 52}" cy="108" r="5" fill="${p.glow}"/>
    `;
  }

  /**
   * 3D 分层结构渲染：
   * 返回 { customImage, bgSVG, heroSVG, frameSVG } 供 3D 景深视差容器使用
   */
  function buildCardLayers(card) {
    if (hasCustomImage(card)) {
      return { customImage: getCustomImage(card) };
    }
    const id = Number((card && card.id) || 0);
    const uid = `c${id}`;
    const p = getPalette(card);
    const rnd = seededRandom(id + 17);

    // 远景云雾 + 星点 + 融合在画心底层的低透明度品牌 Logo 暗纹水印
    const stars = [];
    for (let i = 0; i < 20; i += 1) {
      const sx = 24 + rnd() * 152;
      const sy = 36 + rnd() * 184;
      const sr = 0.7 + rnd() * 1.4;
      stars.push(`<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${sr.toFixed(1)}" fill="${i % 3 === 0 ? p.glow : '#ffffff'}" opacity="${(0.3 + rnd() * 0.55).toFixed(2)}"/>`);
    }

    const bgSVG = `<svg class="tcard-layer-svg" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="g-sky-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${p.bg1}"/>
          <stop offset="50%" stop-color="${p.bg2}"/>
          <stop offset="100%" stop-color="${p.bg3}"/>
        </linearGradient>
        <radialGradient id="g-halo-${uid}" cx="50%" cy="44%" r="48%">
          <stop offset="0%" stop-color="${p.main}" stop-opacity="0.52"/>
          <stop offset="58%" stop-color="${p.sub}" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="${p.bg2}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="200" height="300" fill="url(#g-sky-${uid})"/>
      <ellipse cx="100" cy="134" rx="88" ry="96" fill="url(#g-halo-${uid})"/>
      <path d="M12 66 Q44 46 76 62 Q106 42 138 60 Q168 48 188 68 L188 18 L12 18 Z" fill="${p.cloud}" opacity="0.65"/>
      <path d="M12 222 Q48 198 88 214 Q128 194 188 218 L188 260 L12 260 Z" fill="${p.cloud}" opacity="0.72"/>
      <g transform="translate(50, 82) scale(1.0)" opacity="0.085">
        <path d="${BRAND_LOGO_PATH}" fill="none" stroke="${p.glow}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <circle cx="100" cy="134" r="64" fill="none" stroke="${p.main}" stroke-width="0.7" stroke-dasharray="3 4" opacity="0.34"/>
      ${stars.join('')}
    </svg>`;

    // 中景 3D 体积光影主体插画（会在 3D 空间浮起 translateZ(18px)）
    let heroBody = '';
    if (card.arcana === 'major') {
      heroBody = majorHeroSVG(id, uid, p);
    } else if (Number(card.rank) >= 11) {
      heroBody = courtHeroSVG(card, uid, p);
    } else {
      const pts = minorLayoutPoints(Number(card.rank || 1));
      heroBody = pts.map(([x, y, s, r]) => miniSuitObject(card.suit, x, y, s, r, uid, p)).join('');
    }

    const heroSVG = `<svg class="tcard-layer-svg" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="g-gold3d-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff4cc"/>
          <stop offset="38%" stop-color="#e7c275"/>
          <stop offset="76%" stop-color="#b4843a"/>
          <stop offset="100%" stop-color="#6e4b1c"/>
        </linearGradient>
        <linearGradient id="g-steel3d-${uid}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#8b9ab0"/>
          <stop offset="48%" stop-color="#f7fbff"/>
          <stop offset="100%" stop-color="#5e6e84"/>
        </linearGradient>
        <radialGradient id="g-ruby-${uid}" cx="36%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#ff8a8a"/>
          <stop offset="45%" stop-color="#c92634"/>
          <stop offset="100%" stop-color="#580a16"/>
        </radialGradient>
        <radialGradient id="g-sun3d-${uid}" cx="36%" cy="32%" r="68%">
          <stop offset="0%" stop-color="#fffbe6"/>
          <stop offset="48%" stop-color="#f4c762"/>
          <stop offset="100%" stop-color="#a8681c"/>
        </radialGradient>
        <linearGradient id="g-pillar-${uid}" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#222a3d"/>
          <stop offset="45%" stop-color="#5b6985"/>
          <stop offset="100%" stop-color="#192030"/>
        </linearGradient>
        <linearGradient id="g-shield-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${p.bg1}"/>
          <stop offset="100%" stop-color="#0d111d"/>
        </linearGradient>
        <linearGradient id="g-mtn-${uid}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${p.sub}" stop-opacity="0.7"/>
          <stop offset="100%" stop-color="#0b0d18"/>
        </linearGradient>
        <radialGradient id="g-water-${uid}" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${p.sky}" stop-opacity="0.8"/>
          <stop offset="100%" stop-color="${p.bg2}" stop-opacity="0"/>
        </radialGradient>
        <filter id="f-drop-${uid}" x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="5" stdDeviation="3.5" flood-color="#000000" flood-opacity="0.62"/>
        </filter>
      </defs>
      ${heroBody}
    </svg>`;

    // 前景：古典巴洛克鎏金浮雕画框 + 四角日月徽章 + 顶部罗马数字 + 底部品牌 Logo 鎏金盾徽（复刻《宝剑三》！）
    const frameSVG = `<svg class="tcard-layer-svg tcard-frame-svg" viewBox="0 0 200 300" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="g-frame-${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#f7e2a8"/>
          <stop offset="45%" stop-color="#d7ae62"/>
          <stop offset="85%" stop-color="#9e7432"/>
          <stop offset="100%" stop-color="#e5c67d"/>
        </linearGradient>
      </defs>
      <!-- 外圈羊皮纸金边 + 深蓝鎏金框带 -->
      <path d="M0 0 H200 V300 H0 Z M17 26 Q17 17 26 17 H174 Q183 17 183 26 V246 Q183 255 174 255 H26 Q17 255 17 246 Z" fill="#172438" fill-rule="evenodd"/>
      <rect x="4" y="4" width="192" height="292" rx="8" fill="none" stroke="url(#g-frame-${uid})" stroke-width="3.2"/>
      <rect x="17" y="17" width="166" height="238" rx="9" fill="none" stroke="url(#g-frame-${uid})" stroke-width="2"/>
      <!-- 四角日月星辰鎏金徽章 -->
      <circle cx="15" cy="15" r="9.5" fill="#162235" stroke="url(#g-frame-${uid})" stroke-width="1.6"/>
      <circle cx="15" cy="15" r="4" fill="#f3d488"/>
      <circle cx="185" cy="15" r="9.5" fill="#162235" stroke="url(#g-frame-${uid})" stroke-width="1.6"/>
      <path d="M187 10 A5 5 0 1 0 187 20 A3.6 3.6 0 1 1 187 10 Z" fill="#f3d488"/>
      <circle cx="15" cy="285" r="9.5" fill="#162235" stroke="url(#g-frame-${uid})" stroke-width="1.6"/>
      <circle cx="15" cy="285" r="4" fill="#f3d488"/>
      <circle cx="185" cy="285" r="9.5" fill="#162235" stroke="url(#g-frame-${uid})" stroke-width="1.6"/>
      <path d="M187 280 A5 5 0 1 0 187 290 A3.6 3.6 0 1 1 187 280 Z" fill="#f3d488"/>
      <!-- 顶部罗马数字古典徽章 -->
      <ellipse cx="100" cy="18" rx="22" ry="12" fill="#f2e4c4" stroke="url(#g-frame-${uid})" stroke-width="2.2"/>
      <!-- 底部羊皮纸卷轴名牌底 -->
      <rect x="30" y="258" width="140" height="31" rx="8" fill="#f3e6c8" stroke="url(#g-frame-${uid})" stroke-width="2"/>
      <!-- 底部居中：巴洛克鎏金盾徽 + 品牌几何 Logo（与图画融为一体） -->
      <path d="M100 230 L114 236 L112 252 C110 258 105 262 100 264 C95 262 90 258 88 252 L86 236 Z" fill="url(#g-frame-${uid})" stroke="#5e3f16" stroke-width="1"/>
      <path d="M100 233 L111 238 L109.5 251 C108 256 104 259 100 261 C96 259 92 256 90.5 251 L89 238 Z" fill="#c79b4d"/>
      <g transform="translate(88, 234) scale(0.24)">
        <path d="${BRAND_LOGO_PATH}" fill="none" stroke="#fff4d2" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
    </svg>`;

    return { customImage: '', bgSVG, heroSVG, frameSVG };
  }

  /** 在 Canvas 2D 中绘制精确的品牌几何 Logo（用于导出高清分享卡盾徽） */
  function drawBrandLogoCanvas(ctx, x, y, size, color = '#fff4d2', lineWidth = 2.6) {
    ctx.save();
    ctx.translate(x, y);
    const s = size / 100;
    ctx.scale(s, s);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth / s;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(34, 16);
    ctx.lineTo(68, 38);
    ctx.lineTo(34, 60);
    ctx.closePath();
    ctx.moveTo(34, 60);
    ctx.lineTo(60, 82);
    ctx.lineTo(60, 60);
    ctx.moveTo(52, 60);
    ctx.lineTo(68, 60);
    ctx.stroke();
    ctx.restore();
  }

  /** Canvas 2D 动漫星穹法阵与品牌暗纹绘制 */
  function drawCanvasAnimeBackdrop(ctx, card, cx, cy, r) {
    const p = getPalette(card);
    ctx.save();
    ctx.strokeStyle = p.main;
    ctx.globalAlpha = 0.48;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

    ctx.setLineDash([7, 9]);
    ctx.strokeStyle = p.sub;
    ctx.globalAlpha = 0.42;
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.14, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 12; i += 1) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
      ctx.lineTo(cx + Math.cos(a) * r * 1.06, cy + Math.sin(a) * r * 1.06);
      ctx.strokeStyle = p.main;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // 融合在法阵深处的极淡品牌 Logo 星光暗纹
    ctx.globalAlpha = 0.08;
    drawBrandLogoCanvas(ctx, cx - r * 0.42, cy - r * 0.42, r * 0.84, p.glow, 4);
    ctx.restore();
  }

  return {
    CUSTOM_ART,
    BRAND_LOGO_PATH,
    PALETTES,
    getPalette,
    hasCustomImage,
    getCustomImage,
    buildCardLayers,
    drawBrandLogoCanvas,
    drawCanvasAnimeBackdrop
  };
});
