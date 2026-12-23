(() => {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  let isTelegram = false;

  function haptic(style = 'light') {
    try {
      if (tg && tg.HapticFeedback && typeof tg.HapticFeedback.impactOccurred === 'function') {
        tg.HapticFeedback.impactOccurred(style);
      }
    } catch (_) {}
  }

  if (tg && (tg.initData || (tg.initDataUnsafe && tg.initDataUnsafe.user))) {
    isTelegram = true;
  }

  try {
    if (tg) {
      tg.ready();
      if (typeof tg.expand === 'function') tg.expand();
      if (typeof tg.disableVerticalSwipes === 'function') tg.disableVerticalSwipes();
      if (typeof tg.enableClosingConfirmation === 'function') tg.enableClosingConfirmation();
      if (isTelegram) {
        document.documentElement.style.setProperty('--tg-safe-top', '10px');
      }
    }
  } catch (_) {}

  const FIREBASE_DB_URL = 'https://taptappeach-default-rtdb.firebaseio.com';
  const SAVE_KEY = 'peach_kombat_v4';
  const USER_ID_KEY = 'peach_kombat_uid_v1';
  const ENERGY_COST = 2;
  const OFFLINE_CAP_SEC = 8 * 3600;
  const SALT = 'pk_integrity_2026_v4';

  function getOrCreateUserId() {
    try {
      if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.id) {
        const tgId = `tg_${String(tg.initDataUnsafe.user.id)}`;
        localStorage.setItem(USER_ID_KEY, tgId);
        return tgId;
      }
    } catch (_) {}
    try {
      let uid = localStorage.getItem(USER_ID_KEY);
      if (!uid) {
        uid = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
        localStorage.setItem(USER_ID_KEY, uid);
      }
      return uid;
    } catch (_) {
      return `u_${Math.random().toString(36).slice(2, 11)}`;
    }
  }

  const userId = getOrCreateUserId();

  function safeKey(id) {
    return encodeURIComponent(String(id || '').replace(/[.#$[\]]/g, '_'));
  }

  function normalizeHandle(val) {
    return String(val || '').trim().toLowerCase().replace(/^@+/, '');
  }

  function fmt(n) {
    const val = Number(n) || 0;
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';
    const trim = (s) => s.replace(/\.0+$|(\.\d*[1-9])0+$/, '$1');
    if (abs >= 1e12) return sign + trim((abs / 1e12).toFixed(2)) + 'T';
    if (abs >= 1e9) return sign + trim((abs / 1e9).toFixed(2)) + 'B';
    if (abs >= 1e6) return sign + trim((abs / 1e6).toFixed(2)) + 'M';
    if (abs >= 1e3) return sign + trim((abs / 1e3).toFixed(2)) + 'K';
    return sign + Math.floor(abs).toLocaleString('ru-RU');
  }

  function fmtFullPk(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return '0 ПК';
    return `${Math.round(v).toLocaleString('ru-RU')} ПК`;
  }

  function fmtPlayTime(sec) {
    const totalMin = Math.max(0, Math.floor((Number(sec) || 0) / 60));
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    return `${hours} ч ${mins} мин`;
  }

  function sanitizeFinite(val, fallback = 0, min = 0, max = 1e15) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function computeStateHash(state) {
    const core = JSON.stringify({
      uid: userId,
      pk: Math.round(state.pk * 100),
      totalEarnedAllTime: Math.round(state.totalEarnedAllTime * 100),
      crypto: Math.round(state.crypto * 10000),
      totalTaps: Math.floor(state.totalTaps),
      rebirths: Math.floor(state.rebirths),
      levels: state.levels,
      ownedSkins: [...state.ownedSkins].sort(),
      ownedHands: [...state.ownedHands].sort(),
      playTimeSec: Math.floor(state.playTimeSec)
    });
    let h = 2166136261;
    for (let i = 0; i < core.length; i++) {
      h ^= core.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    for (let i = 0; i < SALT.length; i++) {
      h ^= SALT.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  const RARITY = {
    common: { label: 'Обычный', color: '#64748b', bg: '#1e293b' },
    rare: { label: 'Редкий', color: '#3b82f6', bg: '#172554' },
    epic: { label: 'Эпический', color: '#a855f7', bg: '#3b0764' },
    legendary: { label: 'Легендарный', color: '#eab308', bg: '#422006' },
    newyear: { label: 'Новогодний', color: '#38bdf8', bg: '#082f49' }
  };

  const PEACH_SKINS = [
    { id: 'com_peach', name: 'Персиковый базовый', cat: 'common', price: 0 },
    { id: 'ny_snegurochka', name: 'Снегурочка', cat: 'newyear', price: 3200 },
    { id: 'ny_santa', name: 'Санта', cat: 'newyear', price: 3600 },
    { id: 'ny_gift', name: 'Подарочная коробка', cat: 'newyear', price: 3400 },
    { id: 'ny_snowman', name: 'Снеговик', cat: 'newyear', price: 3000 },
    { id: 'ny_queen', name: 'Ледяная королева', cat: 'newyear', price: 4200 },
    { id: 'leg_gold', name: 'Золотой слиток', cat: 'legendary', price: 9500 },
    { id: 'leg_crown', name: 'Коронация персика', cat: 'legendary', price: 11000 },
    { id: 'leg_dragon', name: 'Кибер-дракон', cat: 'legendary', price: 12500 },
    { id: 'leg_crystal', name: 'Хрустальный реликварий', cat: 'legendary', price: 10500 },
    { id: 'leg_sunset', name: 'Божество заката', cat: 'legendary', price: 10000 },
    { id: 'leg_void', name: 'Тёмная сингулярность', cat: 'legendary', price: 13500 },
    { id: 'epi_cyber', name: 'Киберпанк-корсет', cat: 'epic', price: 6200 },
    { id: 'epi_knight', name: 'Рыцарские латы', cat: 'epic', price: 5800 },
    { id: 'epi_succubus', name: 'Костюм суккуба', cat: 'epic', price: 6600 },
    { id: 'epi_samurai', name: 'Неоновый самурай', cat: 'epic', price: 6900 },
    { id: 'epi_alchemist', name: 'Алхимик в плаще', cat: 'epic', price: 5400 },
    { id: 'epi_astro', name: 'Ретро-астронавт', cat: 'epic', price: 6400 },
    { id: 'epi_vampire', name: 'Вампирский смокинг', cat: 'epic', price: 6100 },
    { id: 'rare_velvet', name: 'Бархатный корсет', cat: 'rare', price: 2400 },
    { id: 'rare_maid', name: 'Костюм горничной', cat: 'rare', price: 2600 },
    { id: 'rare_latex', name: 'Латексный комбинезон', cat: 'rare', price: 2900 },
    { id: 'rare_sailor', name: 'Морской матрос', cat: 'rare', price: 2100 },
    { id: 'rare_sport', name: 'Спортивный топ', cat: 'rare', price: 1900 },
    { id: 'rare_lace', name: 'Кружевной пеньюар', cat: 'rare', price: 2500 },
    { id: 'rare_barista', name: 'Бариста в фартуке', cat: 'rare', price: 2200 }
  ];

  const CASH_PRIZES = [
    { id: 'cash_1500', name: '1 500 ПК', cat: 'rare', pkAmount: 1500 },
    { id: 'cash_5000', name: '5 000 ПК', cat: 'epic', pkAmount: 5000 },
    { id: 'cash_18000', name: '18 000 ПК', cat: 'legendary', pkAmount: 18000 }
  ];

  function getDropletStyle(skinId) {
    if (skinId.startsWith('ny_')) return { colors: ['#e0f2fe', '#7dd3fc', '#ffffff'], shape: 'diamond' };
    if (skinId === 'leg_gold' || skinId === 'leg_crown') return { colors: ['#fef08a', '#eab308', '#fde047'], shape: 'diamond' };
    if (skinId === 'leg_void') return { colors: ['#818cf8', '#c4b5fd', '#1e1b4b'], shape: 'star' };
    if (skinId === 'leg_dragon' || skinId === 'epi_cyber' || skinId === 'epi_samurai') return { colors: ['#22d3ee', '#f97316', '#38bdf8'], shape: 'diamond' };
    if (skinId === 'leg_crystal') return { colors: ['#e0f2fe', '#f472b6', '#818cf8'], shape: 'diamond' };
    if (skinId === 'leg_sunset') return { colors: ['#fef08a', '#fb923c', '#f43f5e'], shape: 'circle' };
    if (skinId === 'epi_succubus' || skinId === 'epi_vampire' || skinId === 'rare_velvet') return { colors: ['#f43f5e', '#9f1239', '#fecdd3'], shape: 'circle' };
    if (skinId === 'epi_alchemist') return { colors: ['#4ade80', '#16a34a', '#fde047'], shape: 'circle' };
    if (skinId === 'rare_latex') return { colors: ['#71717a', '#27272a', '#e4e4e7'], shape: 'diamond' };
    return { colors: ['#f69854', '#ffe394'], shape: 'circle' };
  }

  const HAND_WEAPONS = [
    { id: 'glove', name: 'Мультяшная перчатка', price: 0, stamp: 'glove' },
    { id: 'boxing', name: 'Боксёрская перчатка', price: 3200, stamp: 'boxing' },
    { id: 'whip', name: 'БДСМ-плётка', price: 2400, stamp: 'whip' },
    { id: 'belt', name: 'Кожаный ремень', price: 2900, stamp: 'belt' },
    { id: 'knight_glove', name: 'Рыцарская латная перчатка', price: 5400, stamp: 'knight' },
    { id: 'swatter', name: 'Мухобойка', price: 3500, stamp: 'swatter' },
    { id: 'birch', name: 'Ветка ели / Банный веник', price: 4600, stamp: 'birch' }
  ];

  const CASES = [
    {
      id: 'standard',
      name: 'Обычный кейс',
      desc: 'Редкие/эпические скины и бонусы ПК.',
      price: 2500,
      pool: ['rare_sailor', 'rare_sport', 'rare_barista', 'rare_velvet', 'rare_maid', 'rare_latex', 'rare_lace', 'epi_alchemist', 'epi_vampire', 'cash_1500', 'cash_5000']
    },
    {
      id: 'premium',
      name: 'Премиум кейс',
      desc: 'Эпические/легендарные скины и крупные суммы ПК.',
      price: 7500,
      pool: ['epi_cyber', 'epi_knight', 'epi_succubus', 'epi_samurai', 'epi_astro', 'leg_gold', 'leg_crown', 'leg_dragon', 'leg_crystal', 'leg_sunset', 'leg_void', 'cash_5000', 'cash_18000']
    },
    {
      id: 'newyear',
      name: 'Новогодний кейс',
      desc: 'Праздничная коллекция и подарки ПК.',
      price: 5500,
      pool: ['ny_snegurochka', 'ny_santa', 'ny_gift', 'ny_snowman', 'ny_queen', 'cash_5000', 'cash_18000']
    }
  ];

  const UPGRADES = [
    { id: 'tapPower', name: 'Сила удара', desc: '+1 ПК за шлепок', base: 80, mult: 1.95 },
    { id: 'autoRate', name: 'Авто-доход', desc: '+600 ПК в час (офлайн до 8ч)', base: 240, mult: 1.88 },
    { id: 'energyCap', name: 'Запас энергии', desc: '+50 к максимуму', base: 85, mult: 1.45 },
    { id: 'energyRegen', name: 'Регенерация энергии', desc: '+2 энергии в сек', base: 95, mult: 1.48 },
    { id: 'critChance', name: 'Шанс крита', desc: '+3% шанс на x2 удар', base: 360, mult: 2.05 }
  ];

  const QUESTS = [
    { id: 'q1', title: 'Сделайте 40 шлепков', target: 40, reward: 500 },
    { id: 'q2', title: 'Сделайте 160 шлепков', target: 160, reward: 1800 },
    { id: 'q3', title: 'Сделайте 450 шлепков', target: 450, reward: 5200 },
    { id: 'q4', title: 'Сделайте 1 200 шлепков', target: 1200, reward: 14000 },
    { id: 'q5', title: 'Сделайте 3 000 шлепков', target: 3000, reward: 36000 }
  ];

  const FALLBACK_BOTS = [
    { userId: 'bot_1', nickname: 'VelvetFox', totalEarnedAllTime: 190000, rebirths: 3, totalTaps: 8200 },
    { userId: 'bot_2', nickname: 'PeachBaron', totalEarnedAllTime: 95000, rebirths: 2, totalTaps: 4100 },
    { userId: 'bot_3', nickname: 'SlapMaster', totalEarnedAllTime: 45000, rebirths: 1, totalTaps: 2300 }
  ];

  const AssetLoader = {
    cache: new Map(),
    get(folder, id, onLoaded) {
      const key = `${folder}/${id}`;
      if (this.cache.has(key)) {
        const entry = this.cache.get(key);
        return entry.status === 'ready' ? entry.img : null;
      }
      const img = new Image();
      const entry = { status: 'loading', img };
      this.cache.set(key, entry);
      img.onload = () => {
        entry.status = 'ready';
        if (typeof onLoaded === 'function') onLoaded();
      };
      img.onerror = () => {
        entry.status = 'missing';
      };
      img.src = `assets/${folder}/${id}.png`;
      return null;
    }
  };

  function defaultState() {
    return {
      nickname: '',
      pk: 0,
      totalEarnedAllTime: 0,
      crypto: 0,
      rate: 1000,
      totalTaps: 0,
      rebirths: 0,
      playTimeSec: 0,
      lastSeenAt: Date.now(),
      energy: 200,
      volume: 0.75,
      theme: 'dark',
      levels: { tapPower: 1, autoRate: 0, energyCap: 0, energyRegen: 0, critChance: 0 },
      ownedSkins: ['com_peach'],
      duplicateSkins: {},
      equippedSkin: 'com_peach',
      ownedHands: ['glove'],
      equippedHand: 'glove',
      claimedQuests: [],
      logs: [],
      tradeHistory: []
    };
  }

  let antiCheatResetNotice = false;

  function loadState() {
    const base = defaultState();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.data || !parsed.sig) {
        antiCheatResetNotice = true;
        return base;
      }
      const d = parsed.data;
      const candidate = Object.assign(defaultState(), {
        nickname: typeof d.nickname === 'string' ? d.nickname.slice(0, 24) : '',
        pk: sanitizeFinite(d.pk, 0, 0, 1e14),
        totalEarnedAllTime: sanitizeFinite(d.totalEarnedAllTime, 0, 0, 1e14),
        crypto: sanitizeFinite(d.crypto, 0, 0, 1e10),
        rate: sanitizeFinite(d.rate, 1000, 250, 5000),
        totalTaps: Math.floor(sanitizeFinite(d.totalTaps, 0, 0, 1e12)),
        rebirths: Math.floor(sanitizeFinite(d.rebirths, 0, 0, 1000)),
        playTimeSec: Math.floor(sanitizeFinite(d.playTimeSec, 0, 0, 1e9)),
        lastSeenAt: sanitizeFinite(d.lastSeenAt, Date.now(), 0, Date.now() + 86400000),
        energy: sanitizeFinite(d.energy, 200, 0, 1e7),
        volume: sanitizeFinite(d.volume, 0.75, 0, 1),
        theme: ['light', 'dark', 'newyear', 'halloween', 'easter'].includes(d.theme) ? d.theme : 'dark',
        levels: {
          tapPower: Math.max(1, Math.floor(sanitizeFinite(d.levels?.tapPower, 1, 1, 5000))),
          autoRate: Math.floor(sanitizeFinite(d.levels?.autoRate, 0, 0, 5000)),
          energyCap: Math.floor(sanitizeFinite(d.levels?.energyCap, 0, 0, 5000)),
          energyRegen: Math.floor(sanitizeFinite(d.levels?.energyRegen, 0, 0, 5000)),
          critChance: Math.floor(sanitizeFinite(d.levels?.critChance, 0, 0, 100))
        },
        ownedSkins: Array.isArray(d.ownedSkins) && d.ownedSkins.length
          ? Array.from(new Set(d.ownedSkins.filter((id) => PEACH_SKINS.some((s) => s.id === id))))
          : ['com_peach'],
        duplicateSkins: d.duplicateSkins && typeof d.duplicateSkins === 'object' ? d.duplicateSkins : {},
        equippedSkin: PEACH_SKINS.some((s) => s.id === d.equippedSkin) ? d.equippedSkin : 'com_peach',
        ownedHands: Array.isArray(d.ownedHands) && d.ownedHands.length
          ? Array.from(new Set(d.ownedHands.filter((id) => HAND_WEAPONS.some((w) => w.id === id))))
          : ['glove'],
        equippedHand: HAND_WEAPONS.some((w) => w.id === d.equippedHand) ? d.equippedHand : 'glove',
        claimedQuests: Array.isArray(d.claimedQuests) ? d.claimedQuests.slice(0, 20) : [],
        logs: Array.isArray(d.logs) ? d.logs.slice(0, 25) : [],
        tradeHistory: Array.isArray(d.tradeHistory) ? d.tradeHistory.slice(0, 60) : []
      });
      if (!candidate.ownedSkins.includes('com_peach')) candidate.ownedSkins.unshift('com_peach');
      if (!candidate.ownedHands.includes('glove')) candidate.ownedHands.unshift('glove');
      if (computeStateHash(candidate) !== parsed.sig) {
        antiCheatResetNotice = true;
        return base;
      }
      return candidate;
    } catch (_) {
      antiCheatResetNotice = true;
      return base;
    }
  }

  const game = loadState();

  function saveState() {
    try {
      game.lastSeenAt = Date.now();
      const payload = { data: game, sig: computeStateHash(game) };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user) {
    const u = tg.initDataUnsafe.user;
    const tgName = u.username ? `@${u.username}` : [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
    if (tgName) {
      game.nickname = tgName.slice(0, 24);
      saveState();
    }
  }

  const ui = {
    tab: 'tap',
    skinSub: 'peaches',
    skinFilter: 'all',
    exSub: 'market',
    tradeHistTab: 'received',
    pointerId: null,
    downX: 0,
    downY: 0,
    downAt: 0,
    dragged: false,
    slapAnim: 0,
    slapX: 0,
    slapY: 0,
    slapSide: 1,
    history: Array.from({ length: 54 }, (_, i) => 1000 + Math.sin(i * 0.28) * 35),
    caseId: 'standard',
    caseMult: 1,
    caseSpinning: false,
    pendingRewards: [],
    cloudRows: [],
    cloudLoaded: false,
    lastPushAt: 0,
    lastMarketSyncAt: 0,
    pendingOfflinePk: 0,
    pendingOfflineSec: 0
  };

  const Eco = {
    mult() { return 1 + (game.rebirths || 0) * 1.0; },
    maxEnergy() { return 200 + (game.levels.energyCap || 0) * 50; },
    regen() { return 2.5 + (game.levels.energyRegen || 0) * 2; },
    tapPower() { return 1 + Math.max(0, (game.levels.tapPower || 1) - 1); },
    crit() { return Math.min(0.6, (game.levels.critChance || 0) * 0.03); },
    pph() { return (game.levels.autoRate || 0) * 600 * this.mult(); },
    cost(u, lvl) { return Math.round(u.base * Math.pow(u.mult, lvl)); },
    buyPrice() { return Math.max(120, Math.round(game.rate)); },
    sellPrice() { return Math.max(110, Math.round(game.rate * 0.96)); },
    rebirthReq() { return Math.round(25000 * Math.pow(2.2, game.rebirths)); }
  };

  function validateGain(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    const cap = Math.max(50000, Eco.pph() * 2 + Eco.tapPower() * Eco.mult() * 25 + 25000);
    return Math.min(amount, cap);
  }

  function earnPk(amount, syncNow = false, skipCap = false) {
    const clean = skipCap ? (Number.isFinite(amount) && amount > 0 ? amount : 0) : validateGain(amount);
    if (clean <= 0) return;
    game.pk = sanitizeFinite(game.pk + clean, game.pk, 0, 1e14);
    game.totalEarnedAllTime = sanitizeFinite(game.totalEarnedAllTime + clean, game.totalEarnedAllTime, 0, 1e14);
    if (syncNow) {
      saveState();
      pushLeaderboard(true);
    }
  }

  function buildLeaderboardPayload() {
    const nick = (game.nickname || 'Игрок').trim().slice(0, 24) || 'Игрок';
    return {
      userId,
      nickname: nick,
      handle: normalizeHandle(nick),
      totalEarnedAllTime: Math.floor(game.totalEarnedAllTime || 0),
      rebirths: Math.floor(game.rebirths || 0),
      totalTaps: Math.floor(game.totalTaps || 0),
      playTimeSec: Math.floor(game.playTimeSec || 0),
      multiplier: Number(Eco.mult().toFixed(2)),
      updatedAt: Date.now()
    };
  }

  async function pushLeaderboard(force = false) {
    if (!FIREBASE_DB_URL) return;
    const now = Date.now();
    if (!force && now - ui.lastPushAt < 1500) return;
    ui.lastPushAt = now;
    const base = FIREBASE_DB_URL.replace(/\/+$/, '');
    try {
      await fetch(`${base}/leaderboard/${safeKey(userId)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildLeaderboardPayload())
      });
    } catch (_) {}
  }

  async function fetchLeaderboard() {
    if (!FIREBASE_DB_URL) return;
    const base = FIREBASE_DB_URL.replace(/\/+$/, '');
    try {
      const res = await fetch(`${base}/leaderboard.json`);
      if (!res.ok) return;
      const data = await res.json();
      if (data && typeof data === 'object') {
        ui.cloudRows = Object.entries(data)
          .filter(([, v]) => v && typeof v === 'object')
          .map(([key, v]) => ({
            userId: v.userId || key,
            nickname: String(v.nickname || 'Игрок').slice(0, 24),
            handle: normalizeHandle(v.handle || v.nickname || ''),
            totalEarnedAllTime: sanitizeFinite(v.totalEarnedAllTime ?? v.score, 0, 0, 1e14),
            rebirths: Math.floor(sanitizeFinite(v.rebirths, 0, 0, 1000)),
            totalTaps: Math.floor(sanitizeFinite(v.totalTaps, 0, 0, 1e12)),
            playTimeSec: Math.floor(sanitizeFinite(v.playTimeSec, 0, 0, 1e9))
          }));
        ui.cloudLoaded = true;
        populateRecipientDatalist();
        if (ui.tab === 'stats') renderStats();
      } else {
        ui.cloudRows = [];
        ui.cloudLoaded = true;
        if (ui.tab === 'stats') renderStats();
      }
    } catch (_) {}
  }

  async function syncMarketRate(nextRate = null) {
    if (!FIREBASE_DB_URL) return;
    const base = FIREBASE_DB_URL.replace(/\/+$/, '');
    try {
      if (typeof nextRate === 'number' && Number.isFinite(nextRate)) {
        const clamped = Math.max(250, Math.min(4800, Math.round(nextRate)));
        game.rate = clamped;
        await fetch(`${base}/market.json`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rate: clamped, updatedAt: Date.now() })
        });
      } else {
        const res = await fetch(`${base}/market.json`);
        if (!res.ok) return;
        const m = await res.json();
        if (m && typeof m.rate === 'number' && Number.isFinite(m.rate)) {
          game.rate = Math.max(250, Math.min(4800, Math.round(m.rate)));
        } else {
          await fetch(`${base}/market.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rate: Math.round(game.rate), updatedAt: Date.now() })
          });
        }
      }
      const lastH = ui.history[ui.history.length - 1];
      if (Math.abs((lastH || game.rate) - game.rate) > 1) {
        ui.history.push(game.rate);
        if (ui.history.length > 64) ui.history.shift();
      }
      updateHUD();
      if (ui.tab === 'exchange' && ui.exSub === 'market') {
        syncCalcFromCrypto();
        renderChart();
        renderDupes();
      }
    } catch (_) {}
  }

  async function processIncomingTrades() {
    if (!FIREBASE_DB_URL) return;
    const base = FIREBASE_DB_URL.replace(/\/+$/, '');
    const myHandle = normalizeHandle(game.nickname);
    try {
      const res = await fetch(`${base}/trades.json`);
      if (!res.ok) return;
      const data = await res.json();
      if (!data || typeof data !== 'object') return;

      let changed = false;
      for (const [tradeId, t] of Object.entries(data)) {
        if (!t || typeof t !== 'object') continue;
        if (t.status !== 'pending') continue;
        if (t.senderId === userId) continue;

        const matchById = t.recipientId && t.recipientId === userId;
        const matchByHandle = myHandle && t.recipientHandle && normalizeHandle(t.recipientHandle) === myHandle;
        if (!matchById && !matchByHandle) continue;

        const patchRes = await fetch(`${base}/trades/${safeKey(tradeId)}.json`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'claimed',
            claimedById: userId,
            claimedAt: Date.now()
          })
        });
        if (!patchRes.ok) continue;
        const patched = await patchRes.json();
        if (!patched || patched.status !== 'claimed' || patched.claimedById !== userId) continue;

        const pkGain = sanitizeFinite(t.pk, 0, 0, 1e11);
        const skinId = typeof t.skinId === 'string' && PEACH_SKINS.some((s) => s.id === t.skinId) ? t.skinId : null;

        if (pkGain > 0) earnPk(pkGain, false, true);
        if (skinId) {
          if (!game.ownedSkins.includes(skinId)) game.ownedSkins.push(skinId);
          else game.duplicateSkins[skinId] = (game.duplicateSkins[skinId] || 0) + 1;
        }

        game.tradeHistory.unshift({
          id: tradeId,
          dir: 'received',
          peer: t.senderName || 'Игрок',
          pk: pkGain,
          skinId,
          at: Date.now()
        });
        if (game.tradeHistory.length > 60) game.tradeHistory.pop();
        changed = true;
        toast(`Получен трейд от ${t.senderName || 'игрока'}`);
      }

      if (changed) {
        saveState();
        pushLeaderboard(true);
        updateHUD();
        if (ui.tab === 'exchange' && ui.exSub === 'p2p') {
          populateTradeSkins();
          renderTradeHistory();
        }
      }
    } catch (_) {}
  }

  let toastTimer = null;
  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('show'); toastTimer = null; }, 2200);
  }

  const Sound = {
    ctx: null,
    last: 0,
    slap(intensity = 1) {
      if (game.volume <= 0.01) return;
      const now = performance.now();
      if (now - this.last < 45) return;
      this.last = now;
      try {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(195 * intensity, t);
        osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
        g.gain.setValueAtTime(0.3 * game.volume, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(t); osc.stop(t + 0.12);
      } catch (_) {}
    },
    click() {
      if (game.volume <= 0.01) return;
      try {
        if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square'; osc.frequency.setValueAtTime(920, t);
        g.gain.setValueAtTime(0.06 * game.volume, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(t); osc.stop(t + 0.03);
      } catch (_) {}
    }
  };

  function buildPeachContour(cx, cy, rx, ry) {
    const path = new Path2D();
    const steps = 56;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const cos = Math.cos(a); const sin = Math.sin(a);
      const cleft = sin > 0 ? Math.pow(sin, 4) * 0.14 * Math.exp(-Math.pow(cos * 6, 2)) : 0;
      const lobe = 1 + 0.08 * Math.abs(cos) - cleft;
      const x = cx + cos * rx * lobe;
      const y = cy + sin * ry * lobe;
      if (i === 0) path.moveTo(x, y); else path.lineTo(x, y);
    }
    path.closePath();
    return path;
  }

  function traceCurvedGarment(ctx, cx, cy, rx, ry, topY, botY, spreadTop, spreadBot, curveDepth) {
    ctx.beginPath();
    ctx.moveTo(cx - rx * spreadTop, cy + ry * topY);
    ctx.quadraticCurveTo(cx, cy + ry * (topY + curveDepth), cx + rx * spreadTop, cy + ry * topY);
    ctx.bezierCurveTo(
      cx + rx * (spreadBot + 0.12), cy + ry * ((topY + botY) * 0.5),
      cx + rx * (spreadBot + 0.04), cy + ry * (botY - 0.08),
      cx + rx * spreadBot, cy + ry * botY
    );
    ctx.quadraticCurveTo(cx, cy + ry * (botY + curveDepth * 1.15), cx - rx * spreadBot, cy + ry * botY);
    ctx.bezierCurveTo(
      cx - rx * (spreadBot + 0.04), cy + ry * (botY - 0.08),
      cx - rx * (spreadBot + 0.12), cy + ry * ((topY + botY) * 0.5),
      cx - rx * spreadTop, cy + ry * topY
    );
    ctx.closePath();
  }

  const skinOverlays = {
    com_peach() {},
    ny_snegurochka(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + ry);
      g.addColorStop(0, '#bae6fd'); g.addColorStop(0.5, '#0284c7'); g.addColorStop(1, '#0369a1');
      ctx.fillStyle = g;
      traceCurment(ctx, cx, cy, rx, ry, 0.04, 1.15, 1.12, 1.18, 0.24);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      traceCurment(ctx, cx, cy, rx, ry, -0.02, 0.16, 1.06, 1.08, 0.16);
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy - ry * 0.88, rx * 0.28, Math.PI, 0); ctx.stroke();
    },
    ny_santa(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      g.addColorStop(0, '#ef4444'); g.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = g;
      traceCurment(ctx, cx, cy, rx, ry, -1.04, -0.42, 0.88, 1.08, -0.18);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      traceCurment(ctx, cx, cy, rx, ry, -0.56, -0.38, 1.06, 1.08, 0.12);
      ctx.fill();
      ctx.fillStyle = '#18181b';
      traceCurment(ctx, cx, cy, rx, ry, 0.34, 0.52, 1.12, 1.12, 0.16);
      ctx.fill();
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3.5; ctx.strokeRect(cx - rx * 0.16, cy + ry * 0.32, rx * 0.32, ry * 0.22);
    },
    ny_gift(ctx, cx, cy, rx, ry) {
      const rg = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      rg.addColorStop(0, '#f87171'); rg.addColorStop(0.5, '#dc2626'); rg.addColorStop(1, '#7f1d1d');
      ctx.strokeStyle = rg; ctx.lineWidth = rx * 0.18;
      ctx.beginPath(); ctx.moveTo(cx, cy - ry * 1.15); ctx.quadraticCurveTo(cx + rx * 0.04, cy, cx, cy + ry * 1.15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - rx * 1.15, cy); ctx.quadraticCurveTo(cx, cy + ry * 0.12, cx + rx * 1.15, cy); ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.ellipse(cx - rx * 0.24, cy - ry * 0.72, rx * 0.26, ry * 0.13, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + rx * 0.24, cy - ry * 0.72, rx * 0.26, ry * 0.13, 0.35, 0, Math.PI * 2); ctx.fill();
    },
    ny_snowman(ctx, cx, cy, rx, ry) {
      const g = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.3, rx * 0.1, cx, cy, ry * 1.25);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#e2e8f0'); g.addColorStop(1, '#94a3b8');
      ctx.fillStyle = g; ctx.fillRect(cx - rx * 1.4, cy - ry * 1.4, rx * 2.8, ry * 2.8);
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = rx * 0.12;
      ctx.beginPath(); ctx.moveTo(cx - rx * 1.08, cy + ry * 0.12); ctx.quadraticCurveTo(cx, cy + ry * 0.34, cx + rx * 1.08, cy + ry * 0.18); ctx.stroke();
      ctx.fillStyle = '#111827';
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(cx, cy + ry * (0.36 + i * 0.18), rx * 0.055, 0, Math.PI * 2); ctx.fill(); }
    },
    ny_queen(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      g.addColorStop(0, 'rgba(224,242,254,0.86)'); g.addColorStop(0.5, 'rgba(56,189,248,0.68)'); g.addColorStop(1, 'rgba(3,105,161,0.88)');
      ctx.fillStyle = g;
      traceCurment(ctx, cx, cy, rx, ry, 0.14, 1.16, 1.12, 1.18, 0.22);
      ctx.fill();
    },
    leg_gold(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      g.addColorStop(0, '#fef08a'); g.addColorStop(0.45, '#eab308'); g.addColorStop(1, '#713f12');
      ctx.fillStyle = g; ctx.fillRect(cx - rx * 1.4, cy - ry * 1.4, rx * 2.8, ry * 2.8);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - rx * 0.7, cy - ry * 0.4); ctx.lineTo(cx + rx * 0.7, cy + ry * 0.4); ctx.stroke();
      ctx.fillStyle = '#fef9c3'; ctx.font = `800 ${Math.round(rx * 0.24)}px sans-serif`; ctx.fillText('999.9', cx - rx * 0.65, cy - ry * 0.15);
    },
    leg_crown(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + ry);
      g.addColorStop(0, '#7e22ce'); g.addColorStop(1, '#3b0764');
      ctx.fillStyle = g;
      traceCurment(ctx, cx, cy, rx, ry, 0.22, 1.18, 1.12, 1.2, 0.24);
      ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.fillRect(cx - rx * 0.48, cy - ry * 0.96, rx * 0.96, ry * 0.24);
    },
    leg_dragon(ctx, cx, cy, rx, ry) {
      const g = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, ry * 1.3);
      g.addColorStop(0, '#1e293b'); g.addColorStop(1, '#020617');
      ctx.fillStyle = g; ctx.fillRect(cx - rx * 1.4, cy - ry * 1.4, rx * 2.8, ry * 2.8);
      ctx.strokeStyle = '#f97316'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx, cy - ry); ctx.lineTo(cx - rx * 0.3, cy); ctx.lineTo(cx + rx * 0.3, cy + ry * 0.4); ctx.lineTo(cx, cy + ry); ctx.stroke();
    },
    leg_crystal(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      g.addColorStop(0, 'rgba(224,242,254,0.78)'); g.addColorStop(0.5, 'rgba(244,114,182,0.5)'); g.addColorStop(1, 'rgba(129,140,248,0.82)');
      ctx.fillStyle = g; ctx.fillRect(cx - rx * 1.4, cy - ry * 1.4, rx * 2.8, ry * 2.8);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = rx * 0.12; ctx.beginPath(); ctx.moveTo(cx - rx * 1.2, cy); ctx.quadraticCurveTo(cx, cy + ry * 0.12, cx + rx * 1.2, cy); ctx.stroke();
    },
    leg_sunset(ctx, cx, cy, rx, ry) {
      const g = ctx.createRadialGradient(cx, cy - ry * 0.2, rx * 0.1, cx, cy, ry * 1.25);
      g.addColorStop(0, 'rgba(254,240,138,0.65)'); g.addColorStop(0.55, 'rgba(251,146,60,0.68)'); g.addColorStop(1, 'rgba(190,24,93,0.82)');
      ctx.fillStyle = g; ctx.fillRect(cx - rx * 1.4, cy - ry * 1.4, rx * 2.8, ry * 2.8);
    },
    leg_void(ctx, cx, cy, rx, ry) {
      const g = ctx.createRadialGradient(cx, cy, rx * 0.05, cx, cy, ry * 1.25);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.22, '#6366f1'); g.addColorStop(0.6, '#1e1b4b'); g.addColorStop(1, '#020617');
      ctx.fillStyle = g; ctx.fillRect(cx - rx * 1.4, cy - ry * 1.4, rx * 2.8, ry * 2.8);
      ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.1, ry * 0.28, -0.25, 0, Math.PI * 2); ctx.stroke();
    },
    epi_cyber(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(15,23,42,0.92)';
      traceCurment(ctx, cx, cy, rx, ry, -0.14, 0.98, 0.95, 0.74, 0.18);
      ctx.fill();
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 3; ctx.stroke();
    },
    epi_knight(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + ry);
      g.addColorStop(0, '#e2e8f0'); g.addColorStop(0.5, '#64748b'); g.addColorStop(1, '#1e293b');
      ctx.fillStyle = g;
      traceCurment(ctx, cx, cy, rx, ry, -0.12, 1.12, 1.05, 0.86, 0.2);
      ctx.fill();
    },
    epi_succubus(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + ry);
      g.addColorStop(0, '#be123c'); g.addColorStop(1, '#4c0519');
      ctx.fillStyle = g;
      traceCurment(ctx, cx, cy, rx, ry, -0.14, 0.98, 0.98, 0.6, 0.22);
      ctx.fill();
    },
    epi_samurai(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(24,24,27,0.94)';
      for (let i = 0; i < 4; i++) {
        traceCurment(ctx, cx, cy, rx, ry, 0.04 + i * 0.22, 0.18 + i * 0.22, 0.95, 0.98, 0.14);
        ctx.fill();
      }
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(cx - rx * 1.15, cy + ry * 0.65); ctx.lineTo(cx + rx * 1.15, cy + ry * 0.24); ctx.stroke();
    },
    epi_alchemist(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + ry);
      g.addColorStop(0, '#16a34a'); g.addColorStop(1, '#14532d');
      ctx.fillStyle = g;
      traceCurment(ctx, cx, cy, rx, ry, -0.38, 1.18, 1.16, 1.2, 0.22);
      ctx.fill();
      ctx.strokeStyle = '#eab308'; ctx.lineWidth = 2.8; ctx.stroke();
    },
    epi_astro(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(241,245,249,0.92)';
      traceCurment(ctx, cx, cy, rx, ry, 0.14, 1.1, 0.98, 0.98, 0.16);
      ctx.fill();
      ctx.strokeStyle = '#ea580c'; ctx.lineWidth = 3.5; ctx.stroke();
    },
    epi_vampire(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(17,24,39,0.94)';
      traceCurment(ctx, cx, cy, rx, ry, -0.45, 1.18, 1.15, 1.04, 0.2);
      ctx.fill();
      ctx.fillStyle = '#991b1b'; ctx.fillRect(cx - rx * 0.22, cy - ry * 0.35, rx * 0.44, ry * 1.2);
    },
    rare_velvet(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy, cx + rx, cy + ry);
      g.addColorStop(0, '#9f1239'); g.addColorStop(1, '#4c0519');
      ctx.fillStyle = g;
      traceCurment(ctx, cx, cy, rx, ry, -0.08, 0.98, 0.92, 0.74, 0.18);
      ctx.fill();
      ctx.strokeStyle = '#fecdd3'; ctx.lineWidth = 2.5; ctx.stroke();
    },
    rare_maid(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(24,24,27,0.92)';
      traceCurment(ctx, cx, cy, rx, ry, 0.04, 1.15, 1.05, 1.18, 0.2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      traceCurment(ctx, cx, cy, rx, ry, 0.24, 1.0, 0.56, 0.68, 0.14);
      ctx.fill();
    },
    rare_latex(ctx, cx, cy, rx, ry) {
      const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      g.addColorStop(0, 'rgba(39,39,42,0.94)'); g.addColorStop(0.5, 'rgba(9,9,11,0.98)'); g.addColorStop(1, 'rgba(63,63,70,0.94)');
      ctx.fillStyle = g; ctx.fillRect(cx - rx * 1.4, cy - ry * 1.4, rx * 2.8, ry * 2.8);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(cx, cy - ry * 0.35); ctx.quadraticCurveTo(cx + rx * 0.03, cy + ry * 0.3, cx, cy + ry * 0.98); ctx.stroke();
    },
    rare_sailor(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(30,58,138,0.92)';
      traceCurment(ctx, cx, cy, rx, ry, -0.45, 0.45, 1.08, 0.22, 0.22);
      ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
    },
    rare_sport(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(16,185,129,0.9)';
      traceCurment(ctx, cx, cy, rx, ry, -0.14, 0.74, 1.0, 0.84, 0.18);
      ctx.fill();
    },
    rare_lace(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(244,114,182,0.58)';
      traceCurment(ctx, cx, cy, rx, ry, -0.05, 1.05, 0.98, 1.12, 0.2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
    },
    rare_barista(ctx, cx, cy, rx, ry) {
      ctx.fillStyle = 'rgba(120,53,15,0.92)';
      traceCurment(ctx, cx, cy, rx, ry, -0.12, 1.12, 0.76, 0.82, 0.16);
      ctx.fill();
      ctx.fillStyle = 'rgba(254,243,199,0.32)'; ctx.fillRect(cx - rx * 0.42, cy + ry * 0.35, rx * 0.84, ry * 0.44);
    }
  };

  function traceCurment(ctx, cx, cy, rx, ry, topY, botY, spreadTop, spreadBot, curveDepth) {
    traceCurvedGarment(ctx, cx, cy, rx, ry, topY, botY, spreadTop, spreadBot, curveDepth);
  }

  function drawPeachArt(ctx, cx, cy, rx, ry, skinId) {
    const contour = buildPeachContour(cx, cy, rx, ry);
    ctx.save();
    ctx.clip(contour);

    const g = ctx.createRadialGradient(cx - rx * 0.35, cy - ry * 0.35, rx * 0.1, cx, cy, ry * 1.32);
    g.addColorStop(0, '#ffe394'); g.addColorStop(0.42, '#f69854'); g.addColorStop(0.78, '#e3564c'); g.addColorStop(1, '#9c2536');
    ctx.fillStyle = g; ctx.fillRect(cx - rx * 1.5, cy - ry * 1.5, rx * 3, ry * 3);

    const extImg = AssetLoader.get('skins', skinId, () => {
      skinPreviewCache.delete(skinId);
      if (ui.tab === 'skins' && ui.skinSub === 'peaches') renderSkins();
    });

    if (extImg) {
      ctx.drawImage(extImg, cx - rx * 1.15, cy - ry * 1.15, rx * 2.3, ry * 2.3);
    } else {
      const fn = skinOverlays[skinId] || skinOverlays.com_peach;
      fn(ctx, cx, cy, rx, ry);
    }

    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const shade = ctx.createRadialGradient(cx - rx * 0.25, cy - ry * 0.25, rx * 0.15, cx + rx * 0.15, cy + ry * 0.18, ry * 1.35);
    shade.addColorStop(0, 'rgba(255,255,255,0.95)');
    shade.addColorStop(0.62, 'rgba(235,220,215,0.9)');
    shade.addColorStop(1, 'rgba(92,24,38,0.88)');
    ctx.fillStyle = shade;
    ctx.fillRect(cx - rx * 1.5, cy - ry * 1.5, rx * 3, ry * 3);

    const cleft = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
    cleft.addColorStop(0, 'rgba(255,255,255,0)');
    cleft.addColorStop(0.5, 'rgba(130,30,45,0.55)');
    cleft.addColorStop(1, 'rgba(220,200,200,0.35)');
    ctx.strokeStyle = cleft; ctx.lineWidth = rx * 0.12;
    ctx.beginPath(); ctx.moveTo(cx, cy - ry * 0.85); ctx.quadraticCurveTo(cx + rx * 0.04, cy, cx, cy + ry * 0.88); ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    const spec = ctx.createRadialGradient(cx - rx * 0.42, cy - ry * 0.42, 2, cx - rx * 0.42, cy - ry * 0.42, rx * 0.56);
    spec.addColorStop(0, 'rgba(255,253,245,0.92)');
    spec.addColorStop(1, 'rgba(255,253,245,0)');
    ctx.fillStyle = spec;
    ctx.beginPath(); ctx.ellipse(cx - rx * 0.42, cy - ry * 0.42, rx * 0.34, ry * 0.2, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.restore();

    ctx.save(); ctx.translate(cx + rx * 0.16, cy - ry * 0.96); ctx.rotate(-0.42);
    const lg = ctx.createLinearGradient(-rx * 0.4, 0, rx * 0.4, 0);
    lg.addColorStop(0, '#1f5c37'); lg.addColorStop(0.55, '#4da35c'); lg.addColorStop(1, '#1b4d30');
    ctx.fillStyle = lg; ctx.beginPath();
    ctx.moveTo(-rx * 0.42, 0); ctx.bezierCurveTo(-rx * 0.15, -ry * 0.24, rx * 0.25, -ry * 0.22, rx * 0.46, 0);
    ctx.bezierCurveTo(rx * 0.25, ry * 0.2, -rx * 0.15, ry * 0.2, -rx * 0.42, 0); ctx.fill();
    ctx.restore();
  }

  const skinPreviewCache = new Map();
  function getSkinPreviewDataURL(skinId) {
    if (skinPreviewCache.has(skinId)) return skinPreviewCache.get(skinId);
    const off = document.createElement('canvas'); off.width = 112; off.height = 112;
    drawPeachArt(off.getContext('2d'), 56, 62, 33, 38, skinId);
    const url = off.toDataURL('image/png');
    skinPreviewCache.set(skinId, url);
    return url;
  }

  function drawGloveBase(ctx, fill = '#ffffff', stroke = '#111318') {
    ctx.fillStyle = fill; ctx.strokeStyle = stroke; ctx.lineWidth = 4.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, 28); ctx.bezierCurveTo(-30, 20, -34, 6, -24, -12); ctx.lineTo(-22, -32);
    ctx.bezierCurveTo(-21, -42, -10, -42, -9, -32); ctx.lineTo(-8, -16); ctx.lineTo(-6, -42);
    ctx.bezierCurveTo(-5, -52, 7, -52, 8, -42); ctx.lineTo(9, -16); ctx.lineTo(14, -36);
    ctx.bezierCurveTo(16, -45, 27, -43, 25, -33); ctx.lineTo(20, -12); ctx.lineTo(31, -22);
    ctx.bezierCurveTo(38, -26, 44, -17, 36, -9); ctx.lineTo(25, 14);
    ctx.bezierCurveTo(22, 26, 12, 32, 0, 32); ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  function drawWeapon(ctx, weaponId, scale = 1, alpha = 1) {
    ctx.save(); ctx.scale(scale, scale); ctx.globalAlpha = alpha;
    const extImg = AssetLoader.get('hands', weaponId, () => {
      if (ui.tab === 'skins' && ui.skinSub === 'hands') renderHands();
    });
    if (extImg) {
      ctx.drawImage(extImg, -44, -44, 88, 88);
      ctx.restore();
      return;
    }
    if (weaponId === 'glove') drawGloveBase(ctx, '#ffffff', '#111318');
    else if (weaponId === 'boxing') drawGloveBase(ctx, '#b91c1c', '#2a0808');
    else if (weaponId === 'knight_glove') {
      drawGloveBase(ctx, '#94a3b8', '#1e293b');
      ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-22, -4); ctx.lineTo(22, -4); ctx.moveTo(-20, 10); ctx.lineTo(20, 10); ctx.stroke();
    } else if (weaponId === 'whip') {
      ctx.strokeStyle = '#18181b'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-36, 34); ctx.quadraticCurveTo(0, -18, 38, -28); ctx.stroke();
    } else if (weaponId === 'belt') {
      ctx.fillStyle = '#5c2d16'; ctx.strokeStyle = '#1f120b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-36, -10, 72, 20, 4); ctx.fill(); ctx.stroke();
    } else if (weaponId === 'swatter') {
      ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-28, 34); ctx.lineTo(-4, 10); ctx.stroke();
      ctx.fillStyle = '#14b8a6'; ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(-8, -32, 42, 42, 6); ctx.fill(); ctx.stroke();
    } else if (weaponId === 'birch') {
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-30, 32); ctx.lineTo(14, -10); ctx.stroke();
      ctx.fillStyle = '#15803d';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(4 + i * 6, -4 - i * 5, 11, 5, -0.7, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  function drawStamp(ctx, stamp, alpha) {
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#9f1239'; ctx.fillStyle = 'rgba(190,24,93,0.4)'; ctx.lineWidth = 3;
    if (stamp === 'glove' || stamp === 'boxing' || stamp === 'knight') drawGloveBase(ctx, 'rgba(190,24,93,0.34)', 'rgba(136,19,55,0.72)');
    else if (stamp === 'whip' || stamp === 'belt') {
      ctx.beginPath(); ctx.moveTo(-34, -8); ctx.lineTo(34, 8); ctx.moveTo(-30, 6); ctx.lineTo(30, -6); ctx.stroke();
    } else if (stamp === 'swatter') {
      ctx.strokeRect(-22, -22, 44, 44);
      for (let i = -12; i <= 12; i += 12) { ctx.beginPath(); ctx.moveTo(i, -22); ctx.lineTo(i, 22); ctx.moveTo(-22, i); ctx.lineTo(22, i); ctx.stroke(); }
    } else {
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(i * 10, Math.abs(i) * 3, 6, 12, i * 0.25, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }

  function drawCaseBox(ctx, caseId, w, h, timeSec) {
    ctx.clearRect(0, 0, w, h);
    const extImg = AssetLoader.get('cases', caseId, () => {});
    const breath = 1 + Math.sin(timeSec * 2.4) * 0.03;
    ctx.save(); ctx.translate(w / 2, h / 2 + 6); ctx.scale(breath, breath);
    ctx.fillStyle = 'rgba(0,0,0,0.32)'; ctx.beginPath(); ctx.ellipse(0, h * 0.34, w * 0.32, 10, 0, 0, Math.PI * 2); ctx.fill();
    if (extImg) {
      ctx.drawImage(extImg, -w * 0.36, -h * 0.38, w * 0.72, h * 0.72);
      ctx.restore();
      return;
    }
    const bw = w * 0.6; const bh = h * 0.44; const x = -bw / 2; const y = -bh * 0.34;
    const bg = ctx.createLinearGradient(x, y, x + bw, y + bh);
    if (caseId === 'standard') { bg.addColorStop(0, '#475569'); bg.addColorStop(1, '#1e293b'); }
    else if (caseId === 'premium') { bg.addColorStop(0, '#7e22ce'); bg.addColorStop(1, '#3b0764'); }
    else { bg.addColorStop(0, '#dc2626'); bg.addColorStop(1, '#7f1d1d'); }
    ctx.fillStyle = bg; ctx.strokeStyle = caseId === 'premium' ? '#facc15' : '#e2e8f0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x + bw * 0.5, y - 14); ctx.lineTo(x + bw, y + 10); ctx.closePath(); ctx.fill();
    if (caseId === 'newyear') {
      ctx.fillStyle = '#f0f9ff'; ctx.beginPath(); ctx.roundRect(x - 2, y - 6, bw + 4, 16, 8); ctx.fill();
    }
    ctx.restore();
  }

  const Physics = {
    cx: 0, cy: 0, rx: 112, ry: 130,
    dx: 0, dy: 0, vx: 0, vy: 0,
    sx: 1, sy: 1, vsx: 0, vsy: 0, rot: 0, vrot: 0,
    resize(w, h) {
      this.cx = w * 0.5; this.cy = h * 0.52;
      const m = Math.min(w, h);
      this.rx = Math.max(76, Math.min(138, m * 0.26));
      this.ry = this.rx * 1.16;
    },
    hitImpulse(side) { this.vx += side * 240; this.vy += 120; this.vsx += 1.8; this.vsy -= 1.7; },
    step(dt) {
      const k = 185; const d = Math.exp(-10.5 * dt);
      this.vx = (this.vx - this.dx * k * dt) * d; this.vy = (this.vy - this.dy * k * dt) * d;
      this.dx += this.vx * dt; this.dy += this.vy * dt;
      this.vsx = (this.vsx + (1 - this.sx) * k * dt) * d; this.vsy = (this.vsy + (1 - this.sy) * k * dt) * d;
      this.sx += this.vsx * dt; this.sy += this.vsy * dt;
      this.vrot = (this.vrot - this.rot * k * dt) * d; this.rot += this.vrot * dt;
    },
    hitTest(x, y) { const nx = (x - this.cx) / (this.rx * 1.18); const ny = (y - this.cy) / (this.ry * 1.18); return nx * nx + ny * ny <= 1.25; }
  };

  const stamps = []; const droplets = []; const confetti = [];
  const sceneCanvas = document.getElementById('sceneCanvas'); const sCtx = sceneCanvas.getContext('2d');
  const decorCanvas = document.getElementById('decorCanvas'); const dCtx = decorCanvas.getContext('2d');
  const popupsLayer = document.getElementById('popupsLayer');

  document.addEventListener('pointerdown', (e) => {
    const target = e.target.closest('.decor-btn');
    if (target && (game.theme === 'newyear' || game.theme === 'easter' || game.theme === 'halloween')) {
      target.style.setProperty('--decor-pile', '0.06');
      setTimeout(() => { target.style.setProperty('--decor-pile', '0.88'); }, 3500);
    }
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('button, .btn, .tab-btn')) haptic('light');
  });

  function spawnPopup(x, y, text) {
    const el = document.createElement('div');
    el.className = 'pop-item'; el.style.left = `${x}px`; el.style.top = `${y}px`; el.textContent = text;
    popupsLayer.appendChild(el); setTimeout(() => el.remove(), 740);
  }

  function getCurrentQuest() {
    for (let i = 0; i < QUESTS.length; i++) {
      if (!game.claimedQuests.includes(QUESTS[i].id)) return QUESTS[i];
    }
    return QUESTS[QUESTS.length - 1];
  }

  function updateQuestBanner() {
    const q = getCurrentQuest();
    const cur = Math.min(game.totalTaps, q.target);
    const pct = Math.min(100, (cur / q.target) * 100);
    const allDone = game.claimedQuests.length >= QUESTS.length;
    const canClaim = !game.claimedQuests.includes(q.id) && game.totalTaps >= q.target;
    document.getElementById('questBannerTitle').textContent = allDone ? 'Все цели выполнены' : q.title;
    document.getElementById('questBannerProgress').textContent = canClaim ? `Забрать +${fmt(q.reward)}` : `${fmt(cur)} / ${fmt(q.target)}`;
    document.getElementById('questBannerBar').style.width = `${allDone ? 100 : pct}%`;
  }

  function updateHUD() {
    document.getElementById('hudPk').textContent = fmt(game.pk);
    document.getElementById('hudCrypto').textContent = game.crypto.toFixed(4);
    document.getElementById('hudPph').textContent = fmt(Eco.pph());
    const maxE = Eco.maxEnergy();
    document.getElementById('energyText').textContent = `${fmt(game.energy)} / ${fmt(maxE)}`;
    document.getElementById('energyBar').style.width = `${Math.max(0, Math.min(100, (game.energy / maxE) * 100))}%`;
    const st = document.getElementById('energyStatus');
    st.textContent = game.energy >= ENERGY_COST ? 'Готов' : 'Нет энергии';
    st.style.color = game.energy >= ENERGY_COST ? 'var(--ok)' : 'var(--danger)';
    const upgPk = document.getElementById('upgPk');
    if (upgPk) upgPk.textContent = fmt(game.pk);
    document.getElementById('exBuyRate').textContent = fmtFullPk(Eco.buyPrice());
    document.getElementById('exSellRate').textContent = fmtFullPk(Eco.sellPrice());
    document.getElementById('exCryptoBal').textContent = game.crypto.toFixed(4);
    updateQuestBanner();
    if (ui.tab === 'stats') {
      document.getElementById('statTotalEarned').textContent = fmt(game.totalEarnedAllTime || 0);
      document.getElementById('statRebirths').textContent = fmt(game.rebirths || 0);
      document.getElementById('statTotalTaps').textContent = fmt(game.totalTaps || 0);
      document.getElementById('statMultiplier').textContent = `x${Eco.mult().toFixed(2)}`;
      document.getElementById('statPlayTime').textContent = fmtPlayTime(game.playTimeSec || 0);
    }
  }

  function performSlap(x, y) {
    if (game.energy < ENERGY_COST) { toast('Недостаточно энергии'); return; }
    game.energy = Math.max(0, game.energy - ENERGY_COST);
    game.totalTaps += 1;
    const crit = Math.random() < Eco.crit();
    const gain = Eco.tapPower() * Eco.mult() * (crit ? 2 : 1);
    earnPk(gain, false);
    haptic('medium');
    spawnPopup(x, y, `+${fmt(gain)} ПК${crit ? ' крит' : ''}`);
    Sound.slap(crit ? 1.2 : 1.0);
    ui.slapSide *= -1; ui.slapAnim = 1; ui.slapX = x; ui.slapY = y;
    Physics.hitImpulse(ui.slapSide);
    const rect = sceneCanvas.getBoundingClientRect();
    const weapon = HAND_WEAPONS.find((w) => w.id === game.equippedHand) || HAND_WEAPONS[0];
    stamps.push({ lx: (x - rect.left) - Physics.cx, ly: (y - rect.top) - Physics.cy, angle: (Math.random() - 0.5) * 0.45, stamp: weapon.stamp, born: performance.now() / 1000 });
    if (stamps.length > 8) stamps.shift();
    const dStyle = getDropletStyle(game.equippedSkin);
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2; const sp = 85 + Math.random() * 185;
      droplets.push({
        x: x - rect.left, y: y - rect.top,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 95,
        r: 2.5 + Math.random() * 3.5, life: 0.65 + Math.random() * 0.35,
        color: dStyle.colors[i % dStyle.colors.length], shape: dStyle.shape
      });
    }
    updateHUD();
  }

  sceneCanvas.addEventListener('pointerdown', (e) => {
    if (ui.tab !== 'tap' || !e.isPrimary) return;
    ui.pointerId = e.pointerId; ui.downX = e.clientX; ui.downY = e.clientY; ui.downAt = performance.now(); ui.dragged = false;
  });
  sceneCanvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== ui.pointerId) return;
    if (Math.hypot(e.clientX - ui.downX, e.clientY - ui.downY) > 14) ui.dragged = true;
  });
  function endPointer(e) {
    if (e.pointerId !== ui.pointerId) return;
    const dt = performance.now() - ui.downAt;
    const rect = sceneCanvas.getBoundingClientRect();
    if (!ui.dragged && dt < 420 && Physics.hitTest(e.clientX - rect.left, e.clientY - rect.top)) {
      performSlap(e.clientX, e.clientY);
    }
    ui.pointerId = null; ui.dragged = false;
  }
  sceneCanvas.addEventListener('pointerup', endPointer);
  sceneCanvas.addEventListener('pointercancel', endPointer);

  function switchTab(tab) {
    ui.tab = tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    document.getElementById('gearBtn').classList.toggle('active', tab === 'settings');
    document.getElementById('tapView').classList.toggle('hidden', tab !== 'tap');
    document.querySelectorAll('[id^="view-"]').forEach((v) => v.classList.add('hidden'));
    const view = document.getElementById(`view-${tab}`);
    if (view) view.classList.remove('hidden');
    if (tab === 'tap') resizeScene();
    if (tab === 'upgrades') renderUpgrades();
    if (tab === 'skins') renderSkinsSection();
    if (tab === 'exchange') renderExchangeSection();
    if (tab === 'cases') renderCasesGrid();
    if (tab === 'stats') { renderStats(); pushLeaderboard(true).then(fetchLeaderboard); }
    if (tab === 'settings') renderSettings();
    updateHUD();
  }
  document.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  document.getElementById('gearBtn').addEventListener('click', () => switchTab('settings'));

  function renderUpgrades() {
    const grid = document.getElementById('upgradesGrid');
    grid.innerHTML = UPGRADES.map((u) => {
      const lvl = game.levels[u.id] || 0; const cost = Eco.cost(u, lvl);
      return `<div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:10px;"><div><div style="font-size:14px;font-weight:800;">${u.name} <span style="font-size:11px;color:var(--muted);">Ур. ${lvl}</span></div><div style="font-size:12px;color:var(--muted);margin-top:2px;">${u.desc}</div></div><button type="button" data-upg="${u.id}" class="btn ${game.pk >= cost ? 'btn-accent' : ''} decor-btn" style="flex-shrink:0;">${fmt(cost)} ПК</button></div>`;
    }).join('');
    grid.querySelectorAll('[data-upg]').forEach((b) => b.addEventListener('click', () => {
      const u = UPGRADES.find((x) => x.id === b.dataset.upg); const lvl = game.levels[u.id] || 0; const cost = Eco.cost(u, lvl);
      if (game.pk < cost) { toast('Недостаточно ПК'); return; }
      game.pk -= cost; game.levels[u.id] = lvl + 1; renderUpgrades(); updateHUD(); saveState(); pushLeaderboard(true);
    }));
  }

  document.querySelectorAll('.skin-sub').forEach((b) => b.addEventListener('click', () => { ui.skinSub = b.dataset.skinSub; document.querySelectorAll('.skin-sub').forEach((x) => x.classList.toggle('btn-accent', x.dataset.skinSub === ui.skinSub)); renderSkinsSection(); }));
  document.querySelectorAll('.skin-filter').forEach((b) => b.addEventListener('click', () => { ui.skinFilter = b.dataset.skinFilter; document.querySelectorAll('.skin-filter').forEach((x) => x.classList.toggle('btn-accent', x.dataset.skinFilter === ui.skinFilter)); renderSkins(); }));
  function renderSkinsSection() { document.getElementById('peachesPanel').style.display = ui.skinSub === 'peaches' ? 'block' : 'none'; document.getElementById('handsPanel').style.display = ui.skinSub === 'hands' ? 'block' : 'none'; if (ui.skinSub === 'peaches') renderSkins(); else renderHands(); }

  function renderSkins() {
    const grid = document.getElementById('skinsGrid');
    const list = ui.skinFilter === 'all' ? PEACH_SKINS : PEACH_SKINS.filter((s) => s.cat === ui.skinFilter);
    grid.innerHTML = list.map((s) => {
      const owned = game.ownedSkins.includes(s.id); const eq = game.equippedSkin === s.id; const r = RARITY[s.cat] || RARITY.common;
      return `<div class="card ${eq ? 'active-border' : ''}" style="display:flex;flex-direction:column;gap:10px;"><div style="display:flex;align-items:center;gap:10px;"><img src="${getSkinPreviewDataURL(s.id)}" alt="${s.name}" style="width:60px;height:60px;border-radius:8px;border:1px solid ${r.color};background:${r.bg};"/><div><div style="font-size:14px;font-weight:800;">${s.name}</div><div style="font-size:11px;color:${r.color};font-weight:700;">${r.label}</div></div></div>${owned ? `<button type="button" data-sequip="${s.id}" class="btn ${eq ? 'btn-accent' : ''} decor-btn">${eq ? 'Надет' : 'Надеть'}</button>` : `<button type="button" data-sbuy="${s.id}" class="btn ${game.pk >= s.price ? 'btn-ok' : ''} decor-btn">Купить за ${fmt(s.price)} ПК</button>`}</div>`;
    }).join('');
    grid.querySelectorAll('[data-sequip]').forEach((b) => b.addEventListener('click', () => { game.equippedSkin = b.dataset.sequip; renderSkins(); saveState(); toast('Скин надет'); }));
    grid.querySelectorAll('[data-sbuy]').forEach((b) => b.addEventListener('click', () => {
      const s = PEACH_SKINS.find((x) => x.id === b.dataset.sbuy); if (!s || game.pk < s.price) { toast('Недостаточно ПК'); return; }
      game.pk -= s.price; game.ownedSkins.push(s.id); game.equippedSkin = s.id; renderSkins(); updateHUD(); saveState(); pushLeaderboard(true); toast(`Куплено: ${s.name}`);
    }));
  }

  function renderHands() {
    const grid = document.getElementById('handsGrid');
    grid.innerHTML = HAND_WEAPONS.map((w) => {
      const owned = game.ownedHands.includes(w.id); const eq = game.equippedHand === w.id;
      return `<div class="card ${eq ? 'active-border' : ''}" style="display:flex;flex-direction:column;gap:10px;"><div style="display:flex;align-items:center;gap:10px;"><canvas data-hprev="${w.id}" width="96" height="96" style="width:60px;height:60px;border-radius:8px;border:1px solid var(--border);background:var(--surface-2);"></canvas><div><div style="font-size:14px;font-weight:800;">${w.name}</div><div style="font-size:11px;color:var(--muted);">Уникальный след</div></div></div>${owned ? `<button type="button" data-heq="${w.id}" class="btn ${eq ? 'btn-accent' : ''} decor-btn">${eq ? 'Выбран' : 'Выбрать'}</button>` : `<button type="button" data-hbuy="${w.id}" class="btn ${game.pk >= w.price ? 'btn-ok' : ''} decor-btn">Купить за ${fmt(w.price)} ПК</button>`}</div>`;
    }).join('');
    grid.querySelectorAll('canvas[data-hprev]').forEach((c) => { const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 96, 96); ctx.save(); ctx.translate(48, 52); drawWeapon(ctx, c.dataset.hprev, 0.82, 1); ctx.restore(); });
    grid.querySelectorAll('[data-heq]').forEach((b) => b.addEventListener('click', () => { game.equippedHand = b.dataset.heq; renderHands(); saveState(); toast('Предмет выбран'); }));
    grid.querySelectorAll('[data-hbuy]').forEach((b) => b.addEventListener('click', () => {
      const w = HAND_WEAPONS.find((x) => x.id === b.dataset.hbuy); if (!w || game.pk < w.price) { toast('Недостаточно ПК'); return; }
      game.pk -= w.price; game.ownedHands.push(w.id); game.equippedHand = w.id; renderHands(); updateHUD(); saveState(); pushLeaderboard(true); toast(`Куплено: ${w.name}`);
    }));
  }

  const casePreviews = [];
  function renderCasesGrid() {
    const grid = document.getElementById('casesGrid'); casePreviews.length = 0;
    grid.innerHTML = CASES.map((box) => `<div class="card" style="display:flex;flex-direction:column;gap:10px;justify-content:space-between;"><canvas data-cbox="${box.id}" width="260" height="150" class="case-breath" style="width:100%;height:132px;border-radius:8px;background:var(--surface-2);border:1px solid var(--border);"></canvas><div><div style="font-size:15px;font-weight:800;">${box.name}</div><div style="font-size:12px;color:var(--muted);margin-top:2px;">${box.desc}</div></div><button type="button" data-open-case="${box.id}" class="btn btn-accent decor-btn">Открыть кейс (${fmt(box.price)} ПК)</button></div>`).join('');
    grid.querySelectorAll('canvas[data-cbox]').forEach((c) => casePreviews.push({ canvas: c, id: c.dataset.cbox }));
    grid.querySelectorAll('[data-open-case]').forEach((b) => b.addEventListener('click', () => openCaseModal(b.dataset.openCase)));
  }

  const caseModal = document.getElementById('caseModal'); const casePreviewCanvas = document.getElementById('casePreviewCanvas'); const casePreviewCtx = casePreviewCanvas.getContext('2d');
  function updateCaseModalButton() { const box = CASES.find((c) => c.id === ui.caseId) || CASES[0]; document.getElementById('caseOpenBtn').textContent = `Открыть за ${fmt(box.price * ui.caseMult)} ПК`; }
  function openCaseModal(caseId) {
    ui.caseId = caseId; ui.caseMult = 1; ui.caseSpinning = false; ui.pendingRewards = [];
    const box = CASES.find((c) => c.id === caseId) || CASES[0];
    document.getElementById('caseModalTitle').textContent = box.name; document.getElementById('caseModalSub').textContent = box.desc;
    document.getElementById('caseStage1').style.display = 'flex'; document.getElementById('caseStage2').className = 'reels-wrap'; document.getElementById('caseStage2').innerHTML = '';
    document.getElementById('caseControls').style.display = 'flex'; document.getElementById('caseRewardsArea').style.display = 'none';
    document.querySelectorAll('.mult-btn').forEach((b) => b.classList.toggle('btn-accent', Number(b.dataset.mult) === 1));
    casePreviewCanvas.className = 'case-bounce-in';
    const ring = document.getElementById('shockwaveRing'); ring.classList.remove('fire'); void ring.offsetWidth; ring.classList.add('fire');
    updateCaseModalButton(); caseModal.classList.add('open');
  }
  document.querySelectorAll('.mult-btn').forEach((b) => b.addEventListener('click', () => { if (ui.caseSpinning) return; ui.caseMult = Number(b.dataset.mult); document.querySelectorAll('.mult-btn').forEach((x) => x.classList.toggle('btn-accent', x === b)); updateCaseModalButton(); }));
  document.getElementById('caseCloseBtn').addEventListener('click', () => { if (!ui.caseSpinning) caseModal.classList.remove('open'); });
  function easeOutQuint(t) { return 1 - Math.pow(1 - t, 5); }

  function resolvePoolReward(id) {
    const cash = CASH_PRIZES.find((c) => c.id === id);
    if (cash) return { kind: 'cash', id: cash.id, name: cash.name, cat: cash.cat, pkAmount: cash.pkAmount };
    const skin = PEACH_SKINS.find((s) => s.id === id) || PEACH_SKINS[1];
    return { kind: 'skin', id: skin.id, name: skin.name, cat: skin.cat, pkAmount: 0 };
  }

  document.getElementById('caseOpenBtn').addEventListener('click', () => {
    if (ui.caseSpinning) return;
    const box = CASES.find((c) => c.id === ui.caseId) || CASES[0]; const total = box.price * ui.caseMult;
    if (game.pk < total) { toast('Недостаточно ПК'); return; }
    game.pk -= total; updateHUD(); saveState(); pushLeaderboard(true);
    haptic('light');
    ui.caseSpinning = true; casePreviewCanvas.className = 'case-shake';
    setTimeout(() => {
      const flash = document.getElementById('flashOverlay'); flash.style.opacity = '0.9'; setTimeout(() => { flash.style.opacity = '0'; }, 240);
      document.getElementById('caseStage1').style.display = 'none'; document.getElementById('caseControls').style.display = 'none';
      const reelsWrap = document.getElementById('caseStage2'); reelsWrap.className = 'reels-wrap active'; reelsWrap.innerHTML = '';
      const cardWidth = 120; const winIndex = 34; const tracks = []; ui.pendingRewards = [];
      for (let lane = 0; lane < ui.caseMult; lane++) {
        const laneEl = document.createElement('div'); laneEl.className = 'reel-lane';
        laneEl.innerHTML = '<div class="reel-marker"></div><div class="reel-track"></div>';
        const track = laneEl.querySelector('.reel-track'); const items = [];
        for (let i = 0; i < 44; i++) {
          const rid = box.pool[Math.floor(Math.random() * box.pool.length)];
          const reward = resolvePoolReward(rid); const r = RARITY[reward.cat] || RARITY.rare;
          if (i === winIndex) ui.pendingRewards.push(reward);
          const imgSrc = reward.kind === 'skin' ? getSkinPreviewDataURL(reward.id) : getSkinPreviewDataURL('leg_gold');
          items.push(`<div class="reel-card" style="background:${r.bg};border-color:${r.color};"><img src="${imgSrc}" alt="${reward.name}"/><div class="reel-name">${reward.name}</div><div class="reel-bar" style="background:${r.color};"></div></div>`);
        }
        track.innerHTML = items.join(''); reelsWrap.appendChild(laneEl);
        const target = -(winIndex * cardWidth - (laneEl.clientWidth || 560) / 2 + cardWidth / 2) + (lane - 1) * 4;
        tracks.push({ track, target, lastTick: -1 });
      }
      const duration = 2600; const start = performance.now();
      function stepReel(now) {
        const p = Math.min(1, (now - start) / duration); const eased = easeOutQuint(p);
        tracks.forEach((t, idx) => { const pos = t.target * eased; t.track.style.transform = `translateX(${pos}px)`; const tick = Math.floor(Math.abs(pos) / cardWidth); if (idx === 0 && tick !== t.lastTick) { t.lastTick = tick; Sound.click(); } });
        if (p < 1) requestAnimationFrame(stepReel);
        else {
          flash.style.opacity = '0.75'; setTimeout(() => { flash.style.opacity = '0'; }, 260);
          const ring = document.getElementById('shockwaveRing'); ring.classList.remove('fire'); void ring.offsetWidth; ring.classList.add('fire');
          for (let i = 0; i < 42; i++) confetti.push({ x: window.innerWidth * (0.3 + Math.random() * 0.4), y: window.innerHeight * 0.45, vx: (Math.random() - 0.5) * 460, vy: -140 - Math.random() * 280, c: ['#ef4444', '#eab308', '#38bdf8', '#22c55e', '#a855f7'][i % 5], life: 1.2 + Math.random() * 0.6 });
          document.getElementById('caseRewardsGrid').innerHTML = ui.pendingRewards.map((rw) => {
            const r = RARITY[rw.cat] || RARITY.rare;
            const dup = rw.kind === 'skin' && game.ownedSkins.includes(rw.id);
            const sub = rw.kind === 'cash' ? 'Денежный приз' : (dup ? 'Дубликат (на биржу)' : 'Новый скин');
            const imgSrc = rw.kind === 'skin' ? getSkinPreviewDataURL(rw.id) : getSkinPreviewDataURL('leg_gold');
            return `<div class="card" style="text-align:center;border-color:${r.color};"><img src="${imgSrc}" style="width:54px;height:54px;"/><div style="font-size:12px;font-weight:800;">${rw.name}</div><div style="font-size:10px;color:var(--muted);">${sub}</div></div>`;
          }).join('');
          document.getElementById('caseRewardsArea').style.display = 'block'; ui.caseSpinning = false;
        }
      }
      requestAnimationFrame(stepReel);
    }, 440);
  });

  document.getElementById('caseClaimBtn').addEventListener('click', () => {
    ui.pendingRewards.forEach((rw) => {
      if (rw.kind === 'cash') {
        earnPk(rw.pkAmount, false, true);
      } else {
        if (!game.ownedSkins.includes(rw.id)) game.ownedSkins.push(rw.id);
        else game.duplicateSkins[rw.id] = (game.duplicateSkins[rw.id] || 0) + 1;
        game.equippedSkin = rw.id;
      }
    });
    updateHUD(); saveState(); pushLeaderboard(true); caseModal.classList.remove('open'); toast('Награды добавлены');
  });

  document.querySelectorAll('.ex-sub').forEach((b) => b.addEventListener('click', () => {
    ui.exSub = b.dataset.exSub;
    document.querySelectorAll('.ex-sub').forEach((x) => x.classList.toggle('btn-accent', x.dataset.exSub === ui.exSub));
    renderExchangeSection();
  }));

  function renderExchangeSection() {
    document.getElementById('exMarketPanel').style.display = ui.exSub === 'market' ? 'flex' : 'none';
    document.getElementById('exP2pPanel').style.display = ui.exSub === 'p2p' ? 'block' : 'none';
    if (ui.exSub === 'market') {
      syncMarketRate();
      syncCalcFromCrypto();
      renderChart();
      renderLogs();
      renderDupes();
    } else {
      populateRecipientDatalist();
      populateTradeSkins();
      processIncomingTrades();
      renderTradeHistory();
    }
  }

  function renderDupes() {
    const box = document.getElementById('dupesList');
    const entries = Object.entries(game.duplicateSkins || {}).filter(([, count]) => count > 0);
    if (!entries.length) { box.innerHTML = '<div>Нет дубликатов.</div>'; return; }
    const sellMult = Eco.sellPrice() / 1000;
    box.innerHTML = entries.map(([sid, count]) => {
      const s = PEACH_SKINS.find((x) => x.id === sid); if (!s) return '';
      const price = Math.max(250, Math.round(s.price * 0.6 * sellMult));
      return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--border);"><span style="color:var(--text);font-weight:700;">${s.name} x${count}</span><button type="button" data-sell-dupe="${sid}" class="btn btn-ok decor-btn" style="padding:5px 10px;">Продать за ${fmtFullPk(price)}</button></div>`;
    }).join('');
    box.querySelectorAll('[data-sell-dupe]').forEach((b) => b.addEventListener('click', () => {
      const sid = b.dataset.sellDupe; const s = PEACH_SKINS.find((x) => x.id === sid);
      if (!s || !game.duplicateSkins[sid]) return;
      const price = Math.max(250, Math.round(s.price * 0.6 * (Eco.sellPrice() / 1000)));
      game.duplicateSkins[sid] -= 1; if (game.duplicateSkins[sid] <= 0) delete game.duplicateSkins[sid];
      earnPk(price, true, true);
      addLog(`Продажа дубликата ${s.name} за ${fmtFullPk(price)}`);
      renderDupes(); renderLogs(); updateHUD(); toast(`Продано за ${fmtFullPk(price)}`);
    }));
  }

  const calcCryptoInput = document.getElementById('calcCryptoInput');
  const calcPkInput = document.getElementById('calcPkInput');
  const sellCryptoInput = document.getElementById('sellCryptoInput');

  function updateExchangeSummaries(cryptoAmt, sellAmt) {
    const buyCost = Math.round(Math.max(0, cryptoAmt) * Eco.buyPrice());
    const sellGain = Math.round(Math.max(0, sellAmt) * Eco.sellPrice());
    document.getElementById('buySummaryText').textContent = `К списанию: ${fmtFullPk(buyCost)}`;
    document.getElementById('sellSummaryText').textContent = `К получению: ${fmtFullPk(sellGain)}`;
  }

  function syncCalcFromCrypto() {
    const c = Math.max(0, Number(calcCryptoInput.value) || 0);
    calcPkInput.value = String(Math.round(c * Eco.buyPrice()));
    const s = Math.max(0, Number(sellCryptoInput.value) || 0);
    updateExchangeSummaries(c, s);
  }
  function syncCalcFromPk() {
    const pkVal = Math.max(0, Number(calcPkInput.value) || 0);
    const c = pkVal / Eco.buyPrice();
    calcCryptoInput.value = c.toFixed(4);
    const s = Math.max(0, Number(sellCryptoInput.value) || 0);
    updateExchangeSummaries(c, s);
  }

  calcCryptoInput.addEventListener('input', syncCalcFromCrypto);
  calcPkInput.addEventListener('input', syncCalcFromPk);
  sellCryptoInput.addEventListener('input', () => {
    const c = Math.max(0, Number(calcCryptoInput.value) || 0);
    const s = Math.max(0, Number(sellCryptoInput.value) || 0);
    updateExchangeSummaries(c, s);
  });

  document.getElementById('buyAllCryptoBtn').addEventListener('click', () => {
    const maxCrypto = game.pk / Eco.buyPrice();
    calcCryptoInput.value = maxCrypto.toFixed(4);
    syncCalcFromCrypto();
  });

  function addLog(text) { game.logs.unshift(`${new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })} ${text}`); if (game.logs.length > 20) game.logs.pop(); }
  function renderLogs() { document.getElementById('exLog').innerHTML = game.logs.length ? game.logs.map((x) => `<div>${x}</div>`).join('') : '<div>Сделок пока нет.</div>'; }

  document.getElementById('buyCryptoBtn').addEventListener('click', async () => {
    const c = Math.max(0, Number(calcCryptoInput.value) || 0);
    const cost = c * Eco.buyPrice();
    if (!Number.isFinite(c) || c <= 0 || game.pk < cost) { toast('Недостаточно ПК'); return; }
    game.pk -= cost; game.crypto += c;
    const nextRate = Math.min(4800, game.rate * (1 + Math.min(0.03, c * 0.006)));
    addLog(`Покупка ${c.toFixed(4)} за ${fmtFullPk(cost)}`);
    updateHUD(); renderLogs(); saveState(); pushLeaderboard(true);
    await syncMarketRate(nextRate);
    toast('Покупка выполнена');
  });

  document.querySelectorAll('[data-sell-pct]').forEach((b) => b.addEventListener('click', () => {
    sellCryptoInput.value = (game.crypto * Number(b.dataset.sellPct)).toFixed(4);
    syncCalcFromCrypto();
  }));

  document.getElementById('sellCryptoBtn').addEventListener('click', async () => {
    const c = Math.max(0, Number(sellCryptoInput.value) || 0);
    if (!Number.isFinite(c) || c <= 0 || game.crypto < c) { toast('Недостаточно Криптокоинов'); return; }
    const gain = c * Eco.sellPrice();
    game.crypto -= c;
    earnPk(gain, true, true);
    const nextRate = Math.max(250, game.rate * (1 - Math.min(0.03, c * 0.006)));
    addLog(`Продажа ${c.toFixed(4)} за ${fmtFullPk(gain)}`);
    updateHUD(); renderLogs();
    await syncMarketRate(nextRate);
    toast('Продажа выполнена');
  });

  function renderChart() {
    const canvas = document.getElementById('rateCanvas'); const rect = canvas.getBoundingClientRect(); if (!rect.width) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.floor(rect.width * dpr); canvas.height = Math.floor(rect.height * dpr);
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width; const h = rect.height; const data = ui.history;
    const minV = Math.min(...data) * 0.98; const maxV = Math.max(...data) * 1.02; const span = Math.max(1, maxV - minV); const padL = 62; const plotW = w - padL - 12;
    ctx.strokeStyle = 'rgba(148,163,184,0.25)'; ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--muted'); ctx.font = '10px sans-serif';
    for (let i = 0; i <= 3; i++) { const y = 14 + ((h - 28) * i) / 3; const v = Math.round(maxV - (span * i) / 3); ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - 12, y); ctx.stroke(); ctx.fillText(fmtFullPk(v), 6, y + 3); }
    ctx.strokeStyle = data[data.length - 1] >= data[data.length - 2] ? '#22a06b' : '#d93848'; ctx.lineWidth = 2.4; ctx.beginPath();
    data.forEach((v, i) => { const x = padL + (i / Math.max(1, data.length - 1)) * plotW; const y = h - 14 - ((v - minV) / span) * (h - 28); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.stroke();
  }

  setInterval(() => {
    const now = Date.now();
    if (now - ui.lastMarketSyncAt >= 6000) {
      ui.lastMarketSyncAt = now;
      syncMarketRate();
    }
  }, 1600);

  function populateRecipientDatalist() {
    const dl = document.getElementById('leaderboardUsersList');
    if (!dl) return;
    dl.innerHTML = ui.cloudRows
      .filter((r) => r.userId !== userId && r.nickname)
      .slice(0, 60)
      .map((r) => `<option value="${r.nickname}"></option>`)
      .join('');
  }

  function populateTradeSkins() {
    const sel = document.getElementById('tradeSkinSelect');
    const list = PEACH_SKINS.filter((s) => s.id !== 'com_peach' && game.ownedSkins.includes(s.id));
    sel.innerHTML = '<option value="">Только ПК</option>' + list.map((s) => `<option value="${s.id}">${s.name}</option>`).join('');
  }

  document.querySelectorAll('.trade-hist-btn').forEach((b) => b.addEventListener('click', () => {
    ui.tradeHistTab = b.dataset.tradeHist;
    document.querySelectorAll('.trade-hist-btn').forEach((x) => x.classList.toggle('btn-accent', x.dataset.tradeHist === ui.tradeHistTab));
    renderTradeHistory();
  }));

  function renderTradeHistory() {
    const box = document.getElementById('tradeHistoryList');
    const items = (game.tradeHistory || []).filter((t) => t.dir === ui.tradeHistTab);
    if (!items.length) {
      box.innerHTML = `<div style="font-size:12px;color:var(--muted);">${ui.tradeHistTab === 'sent' ? 'Отправленных трейдов пока нет.' : 'Полученных трейдов пока нет.'}</div>`;
      return;
    }
    box.innerHTML = items.map((t) => {
      const skinName = t.skinId ? (PEACH_SKINS.find((s) => s.id === t.skinId)?.name || t.skinId) : null;
      const parts = [];
      if (t.pk > 0) parts.push(fmtFullPk(t.pk));
      if (skinName) parts.push(`Скин: ${skinName}`);
      const timeStr = new Date(t.at || Date.now()).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const label = ui.tradeHistTab === 'sent' ? `Кому: ${t.peer}` : `От кого: ${t.peer}`;
      return `<div class="card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px;font-size:12px;"><div><div style="font-weight:700;">${label}</div><div style="color:var(--muted);">${parts.join(' • ') || 'Пустой трейд'}</div></div><span class="tabular" style="color:var(--muted);white-space:nowrap;">${timeStr}</span></div>`;
    }).join('');
  }

  document.getElementById('sendTradeBtn').addEventListener('click', async () => {
    const rawRecipient = document.getElementById('tradeRecipientInput').value.trim();
    const targetHandle = normalizeHandle(rawRecipient);
    const pk = Math.floor(Number(document.getElementById('tradePkInput').value) || 0);
    const skinId = document.getElementById('tradeSkinSelect').value || null;

    if (!targetHandle) { toast('Укажите @username или ник'); return; }
    if (!Number.isFinite(pk) || pk < 0 || (pk <= 0 && !skinId)) { toast('Укажите ПК или скин'); return; }
    if (pk > game.pk) { toast('Недостаточно ПК'); return; }

    await fetchLeaderboard();
    const targetUser = ui.cloudRows.find((r) => r.userId !== userId && (normalizeHandle(r.nickname) === targetHandle || r.handle === targetHandle));
    if (!targetUser) { toast('Игрок не найден в базе лидеров'); return; }

    game.pk -= pk;
    if (skinId) {
      game.ownedSkins = game.ownedSkins.filter((id) => id !== skinId);
      if (game.equippedSkin === skinId) game.equippedSkin = 'com_peach';
    }

    const tradeId = `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id: tradeId,
      senderId: userId,
      senderName: game.nickname || 'Игрок',
      recipientId: targetUser.userId,
      recipientHandle: normalizeHandle(targetUser.nickname),
      recipientName: targetUser.nickname,
      pk,
      skinId,
      status: 'pending',
      createdAt: Date.now()
    };

    try {
      const base = FIREBASE_DB_URL.replace(/\/+$/, '');
      const res = await fetch(`${base}/trades/${safeKey(tradeId)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record)
      });
      if (!res.ok) throw new Error('network');
      game.tradeHistory.unshift({
        id: tradeId,
        dir: 'sent',
        peer: targetUser.nickname,
        pk,
        skinId,
        at: Date.now()
      });
      if (game.tradeHistory.length > 60) game.tradeHistory.pop();
      document.getElementById('tradePkInput').value = '0';
      populateTradeSkins();
      renderTradeHistory();
      updateHUD();
      saveState();
      pushLeaderboard(true);
      toast(`Трейд отправлен ${targetUser.nickname}`);
    } catch (_) {
      earnPk(pk, false, true);
      if (skinId && !game.ownedSkins.includes(skinId)) game.ownedSkins.push(skinId);
      saveState();
      updateHUD();
      toast('Ошибка отправки трейда');
    }
  });

  function renderQuestsModal() {
    const list = document.getElementById('questsModalList');
    list.innerHTML = QUESTS.map((q) => {
      const done = game.totalTaps >= q.target; const claimed = game.claimedQuests.includes(q.id);
      const cur = Math.min(game.totalTaps, q.target);
      const pct = Math.min(100, (cur / q.target) * 100);
      return `<div class="card" style="display:flex;flex-direction:column;gap:8px;"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;"><div><div style="font-size:14px;font-weight:800;">${q.title}</div><div style="font-size:12px;color:var(--muted);margin-top:2px;">${fmt(cur)} / ${fmt(q.target)} • Награда: ${fmt(q.reward)} ПК</div></div><button type="button" data-q="${q.id}" class="btn ${claimed ? '' : done ? 'btn-ok' : ''} decor-btn" ${claimed || !done ? 'disabled' : ''}>${claimed ? 'Получено' : done ? 'Забрать награду' : 'В процессе'}</button></div><div class="bar-track"><div class="bar-fill ok" style="width:${pct}%;"></div></div></div>`;
    }).join('');
    list.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => {
      const q = QUESTS.find((x) => x.id === b.dataset.q);
      if (!q || game.totalTaps < q.target || game.claimedQuests.includes(q.id)) return;
      game.claimedQuests.push(q.id); earnPk(q.reward, true, true); renderQuestsModal(); updateHUD(); toast(`+${fmt(q.reward)} ПК`);
    }));
  }

  document.getElementById('questBanner').addEventListener('click', () => { renderQuestsModal(); document.getElementById('questsModal').classList.add('open'); });
  document.getElementById('questsCloseBtn').addEventListener('click', () => { document.getElementById('questsModal').classList.remove('open'); });

  function renderStats() {
    document.getElementById('statTotalEarned').textContent = fmt(game.totalEarnedAllTime || 0);
    document.getElementById('statRebirths').textContent = fmt(game.rebirths || 0);
    document.getElementById('statTotalTaps').textContent = fmt(game.totalTaps || 0);
    document.getElementById('statMultiplier').textContent = `x${Eco.mult().toFixed(2)}`;
    document.getElementById('statPlayTime').textContent = fmtPlayTime(game.playTimeSec || 0);
    document.getElementById('rebirthCurrent').textContent = `x${Eco.mult().toFixed(2)}`;
    document.getElementById('rebirthReq').textContent = `${fmt(Eco.rebirthReq())} ПК`;

    const modeEl = document.getElementById('leaderboardModeText');
    const selfRow = {
      userId,
      nickname: (game.nickname || 'Игрок').trim() || 'Игрок',
      totalEarnedAllTime: Math.floor(game.totalEarnedAllTime || 0),
      rebirths: Math.floor(game.rebirths || 0),
      totalTaps: Math.floor(game.totalTaps || 0),
      self: true
    };

    let rows = [];
    if (ui.cloudRows.length > 0) {
      rows = [...ui.cloudRows.filter((r) => r.userId !== userId), selfRow];
      modeEl.textContent = 'Онлайн-рейтинг (Firebase Realtime Database).';
    } else if (ui.cloudLoaded) {
      rows = [selfRow];
      modeEl.textContent = 'Онлайн-рейтинг (Firebase) — вы первый игрок.';
    } else {
      rows = [...FALLBACK_BOTS, selfRow];
      modeEl.textContent = 'Загрузка рейтинга Firebase...';
    }
    rows.sort((a, b) => (b.totalEarnedAllTime || 0) - (a.totalEarnedAllTime || 0));

    document.getElementById('leaderboardList').innerHTML = rows.slice(0, 25).map((r, i) => (
      `<div class="card ${r.self ? 'active-border' : ''}" style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 12px;font-size:13px;"><div style="min-width:0;"><div style="font-weight:${r.self ? '800' : '600'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">#${i + 1} ${r.nickname} ${r.self ? '(Вы)' : ''}</div><div style="font-size:11px;color:var(--muted);">Rebirth: ${r.rebirths || 0} • Тапов: ${fmt(r.totalTaps || 0)}</div></div><span class="tabular" style="font-weight:800;color:var(--ok);flex-shrink:0;">${fmt(r.totalEarnedAllTime || 0)} ПК</span></div>`
    )).join('');
  }

  const rebirthModal = document.getElementById('rebirthModal');
  document.getElementById('rebirthBtn').addEventListener('click', () => {
    const req = Eco.rebirthReq();
    if (game.pk < req) { toast('Недостаточно ПК'); return; }
    rebirthModal.classList.add('open');
  });
  document.getElementById('rebirthCancelBtn').addEventListener('click', () => rebirthModal.classList.remove('open'));
  document.getElementById('rebirthConfirmBtn').addEventListener('click', () => {
    const req = Eco.rebirthReq();
    rebirthModal.classList.remove('open');
    if (game.pk < req) { toast('Недостаточно ПК'); return; }
    game.rebirths += 1;
    game.pk = 0;
    game.crypto = 0;
    game.levels = { tapPower: 1, autoRate: 0, energyCap: 0, energyRegen: 0, critChance: 0 };
    game.energy = Eco.maxEnergy();
    renderStats(); updateHUD(); saveState(); pushLeaderboard(true);
    toast(`Rebirth: x${Eco.mult().toFixed(2)}`);
  });

  function applyTheme(t) { game.theme = t; document.documentElement.dataset.theme = t; document.querySelectorAll('.theme-btn').forEach((b) => b.classList.toggle('btn-accent', b.dataset.themeVal === t)); saveState(); }
  document.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', () => applyTheme(b.dataset.themeVal)));
  const volSlider = document.getElementById('volumeSlider');
  volSlider.addEventListener('input', () => { game.volume = Number(volSlider.value) / 100; document.getElementById('volLabel').textContent = `${volSlider.value}%`; saveState(); });
  function renderSettings() { volSlider.value = String(Math.round(game.volume * 100)); document.getElementById('volLabel').textContent = `${volSlider.value}%`; document.getElementById('statNick').textContent = game.nickname || 'Игрок'; document.getElementById('statSkins').textContent = `${game.ownedSkins.length} / ${PEACH_SKINS.length}`; }
  document.getElementById('changeNickBtn').addEventListener('click', () => { document.getElementById('nickInput').value = game.nickname || ''; document.getElementById('nickModal').classList.add('open'); });
  document.getElementById('hardResetBtn').addEventListener('click', () => {
    const keepNick = game.nickname;
    try { localStorage.removeItem(SAVE_KEY); } catch (_) {}
    Object.assign(game, defaultState());
    game.nickname = keepNick;
    applyTheme('dark'); renderSettings(); updateHUD(); saveState(); pushLeaderboard(true);
    toast('Настройки и прогресс сброшены');
  });
  document.getElementById('nickSaveBtn').addEventListener('click', () => {
    game.nickname = document.getElementById('nickInput').value.trim().slice(0, 24) || 'Игрок';
    document.getElementById('nickModal').classList.remove('open');
    saveState(); renderSettings(); pushLeaderboard(true).then(fetchLeaderboard);
    toast(`Привет, ${game.nickname}`);
  });

  function applyOfflineReward() {
    const elapsedSec = Math.max(0, (Date.now() - (game.lastSeenAt || Date.now())) / 1000);
    const cappedSec = Math.min(OFFLINE_CAP_SEC, elapsedSec);
    const pph = Eco.pph();
    const reward = Math.floor((pph / 3600) * cappedSec);
    if (cappedSec >= 30 && reward > 0) {
      ui.pendingOfflinePk = reward;
      ui.pendingOfflineSec = cappedSec;
      document.getElementById('offlineModalText').textContent = `Вы отсутствовали ${fmtPlayTime(cappedSec)} и накопили ${fmtFullPk(reward)}.`;
      document.getElementById('offlineModal').classList.add('open');
    }
  }

  document.getElementById('offlineClaimBtn').addEventListener('click', () => {
    const reward = ui.pendingOfflinePk;
    ui.pendingOfflinePk = 0;
    document.getElementById('offlineModal').classList.remove('open');
    if (reward > 0) {
      earnPk(reward, true, true);
      updateHUD();
      toast(`Начислено ${fmtFullPk(reward)}`);
    }
  });

  const snowFlakes = Array.from({ length: 42 }, () => ({ x: Math.random(), y: Math.random(), r: 2 + Math.random() * 3, s: 0.04 + Math.random() * 0.06 }));
  function drawDecor(dt) {
    const w = window.innerWidth; const h = window.innerHeight; const dpr = Math.min(2, window.devicePixelRatio || 1);
    decorCanvas.width = Math.floor(w * dpr); decorCanvas.height = Math.floor(h * dpr); dCtx.setTransform(dpr, 0, 0, dpr, 0, 0); dCtx.clearRect(0, 0, w, h);
    if (game.theme === 'newyear') { dCtx.fillStyle = 'rgba(240,249,255,0.86)'; snowFlakes.forEach((f) => { f.y += f.s * dt; if (f.y > 1) { f.y = -0.02; f.x = Math.random(); } dCtx.beginPath(); dCtx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2); dCtx.fill(); }); }
    if (game.theme === 'halloween') { dCtx.strokeStyle = 'rgba(249,115,22,0.38)'; dCtx.lineWidth = 1.4; for (let i = 1; i <= 4; i++) { dCtx.beginPath(); dCtx.arc(0, 0, i * 28, 0, Math.PI * 0.5); dCtx.stroke(); dCtx.beginPath(); dCtx.arc(w, 0, i * 28, Math.PI * 0.5, Math.PI); dCtx.stroke(); } }
  }

  function resizeScene() { const rect = sceneCanvas.getBoundingClientRect(); if (!rect.width || !rect.height) return; const dpr = Math.min(2, window.devicePixelRatio || 1); sceneCanvas.width = Math.floor(rect.width * dpr); sceneCanvas.height = Math.floor(rect.height * dpr); sCtx.setTransform(dpr, 0, 0, dpr, 0, 0); Physics.resize(rect.width, rect.height); }
  window.addEventListener('resize', () => { resizeScene(); if (ui.tab === 'exchange' && ui.exSub === 'market') renderChart(); });

  function wakeUpGame() {
    last = performance.now();
    try { if (Sound.ctx && Sound.ctx.state === 'suspended') Sound.ctx.resume(); } catch (_) {}
    resizeScene();
    updateHUD();
    syncMarketRate();
    processIncomingTrades();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      wakeUpGame();
    } else {
      saveState();
      pushLeaderboard(true);
    }
  });
  window.addEventListener('focus', wakeUpGame);
  try {
    if (tg && typeof tg.onEvent === 'function') {
      tg.onEvent('activated', wakeUpGame);
    }
  } catch (_) {}

  applyTheme(game.theme || 'dark'); resizeScene(); updateHUD();
  if (antiCheatResetNotice) toast('Обнаружена подмена сохранения — прогресс сброшен');
  applyOfflineReward();
  pushLeaderboard(true).then(fetchLeaderboard);
  syncMarketRate();
  processIncomingTrades();
  if (!game.nickname && !isTelegram) document.getElementById('nickModal').classList.add('open');

  let last = performance.now(); let hudAcc = 0;
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    game.playTimeSec = (game.playTimeSec || 0) + dt;
    game.energy = Math.min(Eco.maxEnergy(), game.energy + Eco.regen() * dt);
    const pph = Eco.pph(); if (pph > 0) earnPk((pph / 3600) * dt, false);
    Physics.step(dt);

    if (ui.tab === 'tap') {
      const rect = sceneCanvas.getBoundingClientRect(); sCtx.clearRect(0, 0, rect.width, rect.height);
      sCtx.fillStyle = 'rgba(0,0,0,0.24)'; sCtx.beginPath(); sCtx.ellipse(Physics.cx + Physics.dx * 0.4, Physics.cy + Physics.ry * 1.12, Physics.rx * 0.72, 14, 0, 0, Math.PI * 2); sCtx.fill();
      sCtx.save(); sCtx.translate(Physics.cx + Physics.dx, Physics.cy + Physics.dy); sCtx.rotate(Physics.rot); sCtx.scale(Physics.sx, Physics.sy);
      drawPeachArt(sCtx, 0, 0, Physics.rx, Physics.ry, game.equippedSkin);
      const contour = buildPeachContour(0, 0, Physics.rx, Physics.ry); sCtx.save(); sCtx.clip(contour); const nowSec = now / 1000;
      for (let i = stamps.length - 1; i >= 0; i--) { const st = stamps[i]; const age = nowSec - st.born; if (age > 1.5) { stamps.splice(i, 1); continue; } sCtx.save(); sCtx.translate(st.lx, st.ly); sCtx.rotate(st.angle); drawStamp(sCtx, st.stamp, (1 - age / 1.5) * 0.72); sCtx.restore(); }
      sCtx.restore(); sCtx.restore();
      for (let i = droplets.length - 1; i >= 0; i--) {
        const d = droplets[i]; d.vy += 520 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.life -= dt;
        if (d.life <= 0) { droplets.splice(i, 1); continue; }
        sCtx.fillStyle = d.color; sCtx.globalAlpha = Math.min(1, d.life);
        if (d.shape === 'diamond') {
          sCtx.save(); sCtx.translate(d.x, d.y); sCtx.rotate(Math.PI / 4);
          sCtx.fillRect(-d.r, -d.r, d.r * 2, d.r * 2);
          sCtx.restore();
        } else if (d.shape === 'star') {
          sCtx.beginPath();
          for (let k = 0; k < 4; k++) {
            const ang = (k * Math.PI) / 2;
            sCtx.lineTo(d.x + Math.cos(ang) * d.r * 1.4, d.y + Math.sin(ang) * d.r * 1.4);
            sCtx.lineTo(d.x + Math.cos(ang + Math.PI / 4) * d.r * 0.5, d.y + Math.sin(ang + Math.PI / 4) * d.r * 0.5);
          }
          sCtx.closePath(); sCtx.fill();
        } else {
          sCtx.beginPath(); sCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2); sCtx.fill();
        }
        sCtx.globalAlpha = 1;
      }
      if (ui.slapAnim > 0.02) { const p = 1 - ui.slapAnim; const hx = (ui.slapX - rect.left) + ui.slapSide * (1 - p) * 120; const hy = (ui.slapY - rect.top) + (1 - p) * -55; sCtx.save(); sCtx.translate(hx, hy); sCtx.rotate(ui.slapSide * (-0.32 + p * 0.28)); drawWeapon(sCtx, game.equippedHand, 1.05, Math.min(1, ui.slapAnim * 1.4)); sCtx.restore(); ui.slapAnim *= 0.84; }
    }

    for (let i = confetti.length - 1; i >= 0; i--) { const cf = confetti[i]; cf.vy += 420 * dt; cf.x += cf.vx * dt; cf.y += cf.vy * dt; cf.life -= dt; if (cf.life <= 0) { confetti.splice(i, 1); continue; } dCtx.fillStyle = cf.c; dCtx.fillRect(cf.x, cf.y, 7, 5); }
    if (ui.tab === 'cases' && casePreviews.length) { const tSec = now / 1000; casePreviews.forEach((cp) => drawCaseBox(cp.canvas.getContext('2d'), cp.id, cp.canvas.width, cp.canvas.height, tSec)); }
    if (caseModal.classList.contains('open') && document.getElementById('caseStage1').style.display !== 'none') drawCaseBox(casePreviewCtx, ui.caseId, casePreviewCanvas.width, casePreviewCanvas.height, now / 1000);
    drawDecor(dt);

    hudAcc += dt; if (hudAcc >= 0.25) { hudAcc = 0; updateHUD(); }
    if (Math.floor(now / 5000) !== Math.floor((now - dt * 1000) / 5000)) { saveState(); pushLeaderboard(true); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
