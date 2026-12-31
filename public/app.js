const STORE_KEY = 'gongkao-daily-v1';
const VERSION = '1.9.0';
const STATIC_MODE = window.__GK_STATIC__ === true;
const AUTH_CONFIG = (() => {
  const config = window.__GK_AUTH__ || {};
  const url = String(config.url || '').replace(/\/+$/, '');
  const anonKey = String(config.anonKey || '');
  return url && anonKey ? { url, anonKey } : null;
})();
const AUTH_SESSION_KEY = 'gongkao-auth-v1';
const AUTH_SYNC_KEY = 'gongkao-sync-v1';

function apiUrl(path, { fresh = false } = {}) {
  if (!STATIC_MODE) return path;
  let asset;
  if (path.startsWith('/api/days/')) {
    asset = `api/days/${path.slice('/api/days/'.length)}.json`;
  } else if (path.startsWith('/api/banks/')) {
    asset = `api/banks/${path.slice('/api/banks/'.length)}.json`;
  } else {
    const simple = {
      '/api/today': 'api/today.json',
      '/api/archive': 'api/archive.json',
      '/api/library': 'api/library.json',
    };
    asset = simple[path] || path.replace(/^\/+/, '');
  }
  return fresh ? `${asset}?v=${Date.now()}` : asset;
}

const XC_TABS = [
  { key: 'current', label: '时政热点' },
  { key: 'politics', label: '政治理论' },
  { key: 'annual', label: '2026时政' },
  { key: 'idioms', label: '高频成语' },
  { key: 'words', label: '实词辨析' },
  { key: 'common', label: '常识判断' },
  { key: 'lecture', label: '常识讲义' },
];
const PRACTICE_TYPE_LABELS = { idiom: '成语', word: '实词', current: '时政', common: '常识' };
const WEEK_SHORT = ['日', '一', '二', '三', '四', '五', '六'];
const THEMES = [
  { key: 'paper', label: '纸张' },
  { key: 'white', label: '纯白' },
  { key: 'dark', label: '夜间' },
];
const FONTS = [
  { key: 'sm', label: '小' },
  { key: 'md', label: '标准' },
  { key: 'lg', label: '大' },
];

const ICONS = {
  today: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/><path d="M8 14h3M8 17h7"/>',
  xingce: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 5.5v16M8 7h8M8 11h6"/>',
  shenlun: '<path d="M4 20l4.5-1L19.3 8.2a2.1 2.1 0 0 0-3-3L5.5 16z"/><path d="M14.5 6.5l3 3M4 20h6"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20c.8-4 3.4-6 7.5-6s6.7 2 7.5 6"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/>',
  archive: '<path d="M4 7h16v13H4z"/><path d="M3 4h18v3H3zM8 11h8M8 15h5"/>',
  bookmark: '<path d="M6 4h12v17l-6-4-6 4z"/>',
  bookmarkFilled: '<path d="M6 4h12v17l-6-4-6 4z" fill="currentColor"/>',
  check: '<path d="M5 12.5l4.3 4.3L19 7"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M10 5H5v14h14v-5"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  download: '<path d="M12 4v11M7.5 11.5L12 16l4.5-4.5M5 20h14"/>',
  upload: '<path d="M12 16V5M7.5 9.5L12 5l4.5 4.5M5 20h14"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  practice: '<path d="M5 4h14v16H5z"/><path d="M9 8h6M9 12h6M9 16h3"/><path d="M17 15l2 2 3-3"/>',
};

const SOURCE_LINKS = {
  sihai: 'https://www.sihaigongkao.com/',
  sihaiApp: 'https://sihaigongkao.mddclass.com/download',
  gov: 'https://www.gov.cn/zhengce/zuixin/',
  people: 'http://opinion.people.com.cn/GB/8213/49160/index.html',
  idiomRepo: 'https://github.com/daiwd233/GongKaoLearn',
};

const state = {
  data: null,
  latestData: null,
  today: '',
  viewDate: null,
  route: { name: 'today', xc: 'current', sl: 'daily' },
  store: defaultStore(),
  library: null,
  libraryError: false,
  annualMonth: 0,
  vocab: null,
  reader: null,
  readerTab: 'article',
  quiz: null,
  practice: { data: null, loading: false, error: '' },
  archive: null,
  archiveOpen: false,
  openDetails: new Set(),
  busy: false,
  installPrompt: null,
  online: navigator.onLine,
  bootError: '',
  booted: false,
  auth: {
    session: null,
    user: null,
    busy: false,
    syncing: false,
    ready: false,
    error: '',
    message: '',
    email: '',
    lastSyncAt: '',
    syncTimer: null,
    syncAgain: false,
  },
};

function defaultStore() {
  return {
    version: 1,
    days: {},
    favs: {},
    settings: { theme: 'paper', font: 'md', examDate: '' },
    drafts: {},
    mistakes: {},
  };
}

function normalizeStore(raw) {
  if (!raw || typeof raw !== 'object') return defaultStore();
  const base = defaultStore();
  return {
    ...base,
    ...raw,
    days: raw.days && typeof raw.days === 'object' ? raw.days : {},
    favs: raw.favs && typeof raw.favs === 'object' ? raw.favs : {},
    drafts: raw.drafts && typeof raw.drafts === 'object' ? raw.drafts : {},
    mistakes: raw.mistakes && typeof raw.mistakes === 'object' ? raw.mistakes : {},
    settings: { ...base.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) },
  };
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]));
}

function icon(name, size = 20) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

function todayShanghai() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date()).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function parseDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  return { year, month, day };
}

function shiftDate(date, offset) {
  const { year, month, day } = parseDate(date);
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
}

function weekdayOf(date) {
  return new Date(`${date}T12:00:00+08:00`).getDay();
}

function fullDate(date) {
  const { year, month, day } = parseDate(date);
  return `${year}年${month}月${day}日`;
}

function shortDate(date) {
  const { month, day } = parseDate(date);
  return `${month}月${day}日`;
}

function formatTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(date);
}

function daysBetween(from, to) {
  const a = parseDate(from);
  const b = parseDate(to);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
}

function loadStore() {
  try {
    return normalizeStore(JSON.parse(localStorage.getItem(STORE_KEY) || 'null'));
  } catch {
    return defaultStore();
  }
}

function storeHasProgress(store) {
  const normalized = normalizeStore(store);
  return ['days', 'favs', 'drafts', 'mistakes'].some((key) => Object.keys(normalized[key]).length > 0);
}

function stableStringify(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
}

function storeFingerprint(store) {
  const text = stableStringify(normalizeStore(store));
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function mergeStores(localRaw, cloudRaw) {
  const local = normalizeStore(localRaw);
  const cloud = normalizeStore(cloudRaw);
  const merged = defaultStore();
  merged.settings = {
    ...cloud.settings,
    theme: local.settings.theme,
    font: local.settings.font,
    examDate: cloud.settings.examDate || local.settings.examDate,
  };
  const dates = new Set([...Object.keys(local.days), ...Object.keys(cloud.days)]);
  for (const date of dates) {
    const left = local.days[date] || { read: {}, quiz: { correct: 0, total: 0 } };
    const right = cloud.days[date] || { read: {}, quiz: { correct: 0, total: 0 } };
    const leftQuiz = { correct: Number(left.quiz?.correct || 0), total: Number(left.quiz?.total || 0) };
    const rightQuiz = { correct: Number(right.quiz?.correct || 0), total: Number(right.quiz?.total || 0) };
    let quiz = leftQuiz;
    if (rightQuiz.total > leftQuiz.total || (rightQuiz.total === leftQuiz.total && rightQuiz.correct > leftQuiz.correct)) {
      quiz = rightQuiz;
    }
    merged.days[date] = { read: { ...(left.read || {}), ...(right.read || {}) }, quiz };
  }
  for (const fav of [...Object.values(local.favs), ...Object.values(cloud.favs)]) {
    if (!fav || !fav.id) continue;
    const existing = merged.favs[fav.id];
    if (!existing || String(fav.savedAt || '') >= String(existing.savedAt || '')) merged.favs[fav.id] = fav;
  }
  for (const [id, item] of [...Object.entries(local.mistakes), ...Object.entries(cloud.mistakes)]) {
    const existing = merged.mistakes[id];
    if (!existing || String(item?.date || '') >= String(existing.date || '')) merged.mistakes[id] = item;
  }
  for (const [key, value] of [...Object.entries(local.drafts), ...Object.entries(cloud.drafts)]) {
    if (!merged.drafts[key] || String(value || '').length > String(merged.drafts[key] || '').length) {
      merged.drafts[key] = value;
    }
  }
  return merged;
}

function saveStore({ skipSync = false } = {}) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state.store));
  } catch {
    toast('本机存储空间不足，进度可能无法保存。');
  }
  if (!skipSync && AUTH_CONFIG && state.auth.session) markSyncDirty();
}

function readStoredAuthSession() {
  try {
    const session = JSON.parse(localStorage.getItem(AUTH_SESSION_KEY) || 'null');
    if (!session || !session.access_token || !session.user?.id) return null;
    return session;
  } catch {
    return null;
  }
}

function persistAuthSession(session) {
  if (!session || !session.access_token || !session.user?.id) {
    localStorage.removeItem(AUTH_SESSION_KEY);
    state.auth.session = null;
    state.auth.user = null;
    return;
  }
  const normalized = {
    access_token: session.access_token,
    refresh_token: session.refresh_token || '',
    expires_at: session.expires_at || Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600),
    user: { id: session.user.id, email: session.user.email || '' },
  };
  localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(normalized));
  state.auth.session = normalized;
  state.auth.user = normalized.user;
}

function clearLocalAccountData() {
  const theme = state.store.settings.theme;
  const font = state.store.settings.font;
  state.store = { ...defaultStore(), settings: { theme, font, examDate: '' } };
  saveStore({ skipSync: true });
  localStorage.removeItem(AUTH_SYNC_KEY);
  applyPreferences();
}

function readSyncMeta() {
  try {
    const meta = JSON.parse(localStorage.getItem(AUTH_SYNC_KEY) || 'null');
    return meta && typeof meta === 'object' ? meta : {};
  } catch {
    return {};
  }
}

function writeSyncMeta(meta) {
  try {
    localStorage.setItem(AUTH_SYNC_KEY, JSON.stringify(meta));
  } catch {
    // 同步元数据写失败不影响当前会话
  }
}

function authErrorText(error) {
  const message = String(error?.message || '');
  if (/invalid login credentials/i.test(message)) return '邮箱或密码不正确';
  if (/email not confirmed/i.test(message)) return '请先打开邮箱完成验证，然后再登录';
  if (/user already registered/i.test(message)) return '这个邮箱已经注册过，请直接登录';
  if (/password should be at least/i.test(message)) return '密码至少需要 6 位';
  if (/unable to validate email/i.test(message)) return '邮箱格式不正确';
  if (/rate limit|too many/i.test(message)) return '操作太频繁，请稍后再试';
  if (/aborted|timeout|timed out/i.test(message)) return '请求超时，请检查网络后重试';
  if (/failed to fetch|networkerror|load failed|network/i.test(message)) return '网络连接失败，请检查网络后重试';
  if (/jwt|refresh token|invalid token/i.test(message)) return '登录已过期，请重新登录';
  return message || '操作失败，请稍后再试';
}

async function authApi(path, { method = 'GET', body, token, headers = {}, timeout = 20000 } = {}) {
  if (!AUTH_CONFIG) throw new Error('账号同步尚未配置');
  const requestHeaders = {
    apikey: AUTH_CONFIG.anonKey,
    'Content-Type': 'application/json',
    ...headers,
  };
  if (token) requestHeaders.Authorization = `Bearer ${token}`;
  const response = await fetch(`${AUTH_CONFIG.url}${path}`, {
    method,
    headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });
  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const error = new Error(
      data?.error_description || data?.msg || data?.message || data?.error || data?.hint || `请求失败（${response.status}）`,
    );
    error.status = response.status;
    error.code = data?.error_code || data?.error || data?.code;
    throw error;
  }
  return data;
}

async function ensureAuthSession() {
  const current = state.auth.session;
  if (!current) return null;
  const now = Math.floor(Date.now() / 1000);
  if (!current.expires_at || Number(current.expires_at) > now + 60) return current;
  if (!current.refresh_token) {
    persistAuthSession(null);
    clearLocalAccountData();
    throw new Error('登录已过期，请重新登录');
  }
  try {
    const data = await authApi('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: current.refresh_token },
    });
    persistAuthSession(data);
    return state.auth.session;
  } catch (error) {
    if (error.status >= 400 && error.status < 500) {
      persistAuthSession(null);
      clearLocalAccountData();
      throw new Error('登录已过期，请重新登录');
    }
    throw error;
  }
}

async function upsertCloudProgress(store, session) {
  await authApi('/rest/v1/gongkao_progress?on_conflict=user_id', {
    method: 'POST',
    token: session.access_token,
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: {
      user_id: session.user.id,
      data: normalizeStore(store),
      updated_at: new Date().toISOString(),
    },
  });
}

function adoptStore(store) {
  state.store = normalizeStore(store);
  saveStore({ skipSync: true });
  applyPreferences();
}

function queueCloudSync(delay = 1500) {
  if (!AUTH_CONFIG || !state.auth.session) return;
  if (state.auth.syncTimer) clearTimeout(state.auth.syncTimer);
  state.auth.syncTimer = setTimeout(() => {
    state.auth.syncTimer = null;
    pushLocalToCloud().catch(() => {});
  }, delay);
}

function markSyncDirty() {
  const userId = state.auth.user?.id;
  if (!userId) return;
  const meta = readSyncMeta();
  writeSyncMeta({ ...(meta.userId === userId ? meta : {}), userId, dirty: true });
  queueCloudSync();
}

async function pushLocalToCloud() {
  if (!AUTH_CONFIG || !state.auth.session) return;
  if (state.auth.syncing) {
    state.auth.syncAgain = true;
    return;
  }
  state.auth.syncing = true;
  try {
    const session = await ensureAuthSession();
    if (!session) return;
    const snapshot = normalizeStore(state.store);
    const fingerprint = storeFingerprint(snapshot);
    const meta = readSyncMeta();
    if (meta.userId === session.user.id && meta.hash === fingerprint && !meta.dirty) {
      state.auth.error = '';
      return;
    }
    await upsertCloudProgress(snapshot, session);
    const now = new Date().toISOString();
    if (storeFingerprint(state.store) === fingerprint) {
      writeSyncMeta({ userId: session.user.id, hash: fingerprint, dirty: false, lastSyncAt: now });
      state.auth.lastSyncAt = now;
      state.auth.error = '';
    } else {
      const currentMeta = readSyncMeta();
      writeSyncMeta({ ...currentMeta, userId: session.user.id, dirty: true });
      state.auth.syncAgain = true;
    }
  } catch (error) {
    state.auth.error = authErrorText(error);
  } finally {
    state.auth.syncing = false;
    if (state.booted && state.route.name === 'me') render(true);
    if (state.auth.syncAgain) {
      state.auth.syncAgain = false;
      queueCloudSync(800);
    }
  }
}

async function pullCloudProgress() {
  if (!AUTH_CONFIG || !state.auth.session) return { changed: false };
  if (state.auth.syncing) {
    state.auth.syncAgain = true;
    return { changed: false, skipped: true };
  }
  state.auth.syncing = true;
  state.auth.syncAgain = false;
  try {
    const session = await ensureAuthSession();
    if (!session) return { changed: false };
    const rows = await authApi('/rest/v1/gongkao_progress?select=data,updated_at', { token: session.access_token });
    const remote =
      Array.isArray(rows) && rows[0] && rows[0].data && typeof rows[0].data === 'object'
        ? normalizeStore(rows[0].data)
        : null;
    const local = normalizeStore(state.store);
    const localFingerprint = storeFingerprint(local);
    const meta = readSyncMeta();
    const sameUser = meta.userId === session.user.id;
    const localDirty = sameUser && Boolean(meta.dirty || (meta.hash && meta.hash !== localFingerprint));
    const localHasProgress = storeHasProgress(local);
    let merged = local;
    let upload = false;
    if (!remote) {
      upload = localHasProgress;
    } else if (sameUser && !localDirty) {
      merged = remote;
    } else if (sameUser && localDirty) {
      const remoteFingerprint = storeFingerprint(remote);
      merged = !meta.hash || remoteFingerprint === meta.hash ? local : mergeStores(local, remote);
      upload = true;
    } else {
      merged = localHasProgress ? mergeStores(local, remote) : remote;
      upload = localHasProgress;
    }
    const mergedFingerprint = storeFingerprint(merged);
    const changed = mergedFingerprint !== localFingerprint;
    if (changed) adoptStore(merged);
    if (upload) await upsertCloudProgress(merged, session);
    const now = new Date().toISOString();
    writeSyncMeta({ userId: session.user.id, hash: storeFingerprint(merged), dirty: false, lastSyncAt: now });
    state.auth.lastSyncAt = now;
    state.auth.error = '';
    return { changed };
  } catch (error) {
    state.auth.error = authErrorText(error);
    throw error;
  } finally {
    state.auth.syncing = false;
    if (state.auth.syncAgain) {
      state.auth.syncAgain = false;
      queueCloudSync(800);
    }
  }
}

async function initializeAuth() {
  if (!AUTH_CONFIG) return;
  const stored = readStoredAuthSession();
  if (!stored) {
    state.auth.ready = true;
    return;
  }
  persistAuthSession(stored);
  try {
    await ensureAuthSession();
    await pullCloudProgress();
  } catch (error) {
    state.auth.error = authErrorText(error);
  } finally {
    state.auth.ready = true;
    if (state.booted) render(true);
  }
}

async function signInWithEmail() {
  if (!AUTH_CONFIG || state.auth.busy) return;
  const email = (document.getElementById('authEmail')?.value || state.auth.email || '').trim();
  const password = document.getElementById('authPassword')?.value || '';
  state.auth.email = email;
  state.auth.message = '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    state.auth.error = '请输入有效的邮箱地址';
    render(true);
    return;
  }
  if (password.length < 6) {
    state.auth.error = '密码至少需要 6 位';
    render(true);
    return;
  }
  state.auth.busy = true;
  state.auth.error = '';
  try {
    const data = await authApi('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email, password },
    });
    if (!data?.access_token) throw new Error('登录失败，请稍后再试');
    persistAuthSession(data);
    state.auth.email = '';
    try {
      await pullCloudProgress();
    } catch (error) {
      state.auth.error = `登录成功，但同步暂时失败：${authErrorText(error)}`;
    }
    if (!state.auth.error) state.auth.message = '登录成功，学习记录已开始同步';
    toast('登录成功');
  } catch (error) {
    state.auth.error = authErrorText(error);
  } finally {
    state.auth.busy = false;
    render(true);
  }
}

async function signUpWithEmail() {
  if (!AUTH_CONFIG || state.auth.busy) return;
  const email = (document.getElementById('authEmail')?.value || state.auth.email || '').trim();
  const password = document.getElementById('authPassword')?.value || '';
  state.auth.email = email;
  state.auth.message = '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    state.auth.error = '请输入有效的邮箱地址';
    render(true);
    return;
  }
  if (password.length < 6) {
    state.auth.error = '密码至少需要 6 位';
    render(true);
    return;
  }
  state.auth.busy = true;
  state.auth.error = '';
  try {
    let data = await authApi('/auth/v1/signup', { method: 'POST', body: { email, password } });
    if (!data?.access_token) {
      // 如果云端已自动确认新用户，立刻用同一组邮箱密码换取登录会话。
      try {
        data = await authApi('/auth/v1/token?grant_type=password', {
          method: 'POST',
          body: { email, password },
        });
      } catch {
        data = null;
      }
    }
    if (!data?.access_token) {
      state.auth.message = '注册成功，验证邮件已发送。请打开邮箱点击验证链接，然后返回这里登录。';
      toast('请查收验证邮件');
      return;
    }
    persistAuthSession(data);
    state.auth.email = '';
    try {
      await pullCloudProgress();
    } catch (error) {
      state.auth.error = `注册成功，但同步暂时失败：${authErrorText(error)}`;
    }
    if (!state.auth.error) state.auth.message = '注册成功，学习记录已开始同步';
    toast('注册成功');
  } catch (error) {
    state.auth.error = authErrorText(error);
  } finally {
    state.auth.busy = false;
    render(true);
  }
}

async function syncAccountNow() {
  if (!state.auth.session || state.auth.busy) return;
  state.auth.busy = true;
  state.auth.message = '';
  let message = '';
  try {
    const result = await pullCloudProgress();
    message = result.changed ? '已从云端更新学习记录' : '学习记录已是最新';
  } catch (error) {
    message = authErrorText(error);
  } finally {
    state.auth.busy = false;
    render(true);
    if (message) toast(message);
  }
}

async function signOutAccount() {
  if (!state.auth.session || state.auth.busy) return;
  if (!window.confirm('退出登录会清除这台设备上的学习记录，云端记录仍会保留，重新登录可以恢复。确定退出吗？')) return;
  state.auth.busy = true;
  const tokenToRevoke = state.auth.session.access_token;
  if (readSyncMeta().dirty) await pushLocalToCloud();
  if (readSyncMeta().dirty) {
    const proceed = window.confirm('有部分学习记录还没有同步到云端，退出后会丢失。仍要退出吗？');
    if (!proceed) {
      state.auth.busy = false;
      return;
    }
  }
  // 退出登录以清除本机数据为主；吊销令牌的请求放在后台，不阻塞界面。
  authApi('/auth/v1/logout', { method: 'POST', token: tokenToRevoke, timeout: 5000 }).catch(() => {});
  const theme = state.store.settings.theme;
  const font = state.store.settings.font;
  persistAuthSession(null);
  localStorage.removeItem(AUTH_SYNC_KEY);
  state.store = { ...defaultStore(), settings: { theme, font, examDate: '' } };
  saveStore({ skipSync: true });
  applyPreferences();
  state.auth.busy = false;
  state.auth.error = '';
  state.auth.message = '已退出登录，本机学习记录已清空。';
  state.auth.lastSyncAt = '';
  state.auth.email = '';
  render(true);
  toast('已退出登录');
}

async function handleAuthSubmit(event) {
  if (event.target?.id !== 'authForm') return;
  event.preventDefault();
  await signInWithEmail();
}

function dayState(date, create = false) {
  if (!state.store.days[date] && create) {
    state.store.days[date] = { read: {}, quiz: { correct: 0, total: 0 } };
  }
  return state.store.days[date] || { read: {}, quiz: { correct: 0, total: 0 } };
}

function isRead(id) {
  return Boolean(state.data && dayState(state.data.date).read[id]);
}

function readCount(date) {
  return Object.values(dayState(date).read || {}).filter(Boolean).length;
}

function isFav(id) {
  return Boolean(state.store.favs[id]);
}

function applyPreferences() {
  const theme = THEMES.some((item) => item.key === state.store.settings.theme) ? state.store.settings.theme : 'paper';
  const font = FONTS.some((item) => item.key === state.store.settings.font) ? state.store.settings.font : 'md';
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.font = font;
}

function computeStats() {
  let totalRead = 0;
  let correct = 0;
  let total = 0;
  for (const day of Object.values(state.store.days)) {
    totalRead += Object.values(day.read || {}).filter(Boolean).length;
    correct += Number(day.quiz?.correct || 0);
    total += Number(day.quiz?.total || 0);
  }
  let streak = 0;
  let cursor = state.today;
  if (!readCount(cursor)) cursor = shiftDate(cursor, -1);
  while (readCount(cursor) > 0) {
    streak += 1;
    cursor = shiftDate(cursor, -1);
  }
  return {
    totalRead,
    streak,
    favs: Object.keys(state.store.favs).length,
    correct,
    total,
    accuracy: total ? Math.round((correct / total) * 100) : null,
  };
}

function parseHash() {
  const raw = (location.hash || '').replace(/^#\/?/, '') || 'today';
  const parts = raw.split('/');
  if (parts[0] === 'xingce') {
    const xc = XC_TABS.some((item) => item.key === parts[1]) ? parts[1] : 'current';
    return { name: 'xingce', xc, sl: 'daily' };
  }
  if (parts[0] === 'shenlun') {
    const sl = ['normative', 'topics', 'cases'].includes(parts[1]) ? parts[1] : 'daily';
    return { name: 'shenlun', xc: 'current', sl };
  }
  if (parts[0] === 'practice') return { name: 'practice', xc: 'current', sl: 'daily' };
  if (parts[0] === 'me') return { name: 'me', xc: 'current', sl: 'daily' };
  return { name: 'today', xc: 'current', sl: 'daily' };
}

function issueDateLabel(date) {
  const issue = state.data;
  return issue && issue.date === date ? `第 ${issue.issueNo || '—'} 期` : '';
}

function activeMain() {
  return state.route.name;
}

function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('is-show'), 2600);
}

function navItem(key, label, href, target = '') {
  const active = activeMain() === key;
  return `<a class="nav-item ${active ? 'is-active' : ''}" href="${href}" ${target} ${active ? 'aria-current="page"' : ''}>
    ${icon(key === 'today' ? 'today' : key, 21)}<span>${label}</span>
  </a>`;
}

function mobileNav() {
  return `<nav class="bottom-nav" aria-label="主导航">
    ${navItem('today', '今日', '#/today', 'data-action="go-today"')}
    ${navItem('xingce', '行测', '#/xingce/current')}
    ${navItem('practice', '刷题', '#/practice')}
    ${navItem('shenlun', '申论', '#/shenlun')}
    ${navItem('me', '我的', '#/me')}
  </nav>`;
}

function sidebar() {
  return `<aside class="rail">
    <a class="brand" href="#/today" data-action="go-today" aria-label="公考日课 今日">
      <span class="brand-mark">公</span>
      <span class="brand-copy"><strong>公考日课</strong><small>每天进步一点点</small></span>
    </a>
    <nav class="rail-nav" aria-label="主导航">
      ${navItem('today', '今日课业', '#/today', 'data-action="go-today"')}
      ${navItem('xingce', '行测积累', '#/xingce/current')}
      ${navItem('practice', '刷题训练', '#/practice')}
      ${navItem('shenlun', '申论精读', '#/shenlun')}
      ${navItem('me', '我的学习', '#/me')}
    </nav>
    <div class="rail-quote">
      <span>日课</span>
      <p>日拱一卒，<br>功不唐捐。</p>
    </div>
    <div class="rail-foot">
      <span class="rail-dot"></span>
      <span>每日约 06:35 更新<br>当前第 ${state.data?.issueNo || '—'} 期</span>
    </div>
  </aside>`;
}

function topbar() {
  const date = state.data.date;
  const updated = formatTime(state.data.updatedAt);
  return `<header class="topbar">
    <div class="topbar-left">
      <a class="mobile-brand" href="#/today" data-action="go-today" aria-label="回到今日">
        <span class="brand-mark small">公</span><span>公考日课</span>
      </a>
      <div class="topbar-date">
        <span class="topbar-day">${fullDate(date)}</span>
        <span class="topbar-sub">${state.data.weekday || ''}${updated ? ` · ${updated} 更新` : ''}</span>
      </div>
    </div>
    <div class="topbar-actions">
      <span class="sync-pill ${state.online ? 'is-online' : 'is-offline'}"><i></i>${state.online ? '在线' : '离线可读'}</span>
      ${AUTH_CONFIG ? `<button class="icon-btn" type="button" data-action="open-account" aria-label="${state.auth.user ? '账号与同步' : '登录账号'}" title="${state.auth.user ? '账号与同步' : '登录账号'}">${icon('me', 19)}</button>` : ''}
      <button class="icon-btn" type="button" data-action="open-archive" aria-label="查看往期" title="往期日课">${icon('archive', 19)}</button>
      <button class="icon-btn ${state.busy ? 'is-busy' : ''}" type="button" data-action="refresh" aria-label="检查更新" title="检查更新" ${state.busy ? 'disabled' : ''}>${icon('refresh', 19)}</button>
    </div>
  </header>`;
}

function layout(main) {
  return `<div class="app-shell">
    ${sidebar()}
    <main class="main">
      ${topbar()}
      <div class="view" id="view">${main}</div>
    </main>
  </div>
  ${mobileNav()}
  ${state.reader ? readerOverlay() : ''}
  ${state.archiveOpen ? archiveOverlay() : ''}
  ${state.quiz ? quizOverlay() : ''}
  ${state.vocab ? vocabOverlay() : ''}`;
}

function sourcePill(label, tone = '') {
  return `<span class="tag ${tone}">${esc(label)}</span>`;
}

function favButton(type, id) {
  const active = isFav(id);
  return `<button class="icon-btn small ${active ? 'is-active' : ''}" type="button" data-action="toggle-fav" data-type="${esc(type)}" data-id="${esc(id)}" aria-label="${active ? '取消收藏' : '收藏'}" aria-pressed="${active}" title="${active ? '取消收藏' : '收藏'}">${icon(active ? 'bookmarkFilled' : 'bookmark', 18)}</button>`;
}

function readChip(id, todoText = '标为已读', doneText = '已读') {
  const active = isRead(id);
  return `<button class="read-chip ${active ? 'is-on' : ''}" type="button" data-action="toggle-read" data-id="${esc(id)}" aria-pressed="${active}">
    ${icon(active ? 'check' : 'circle', 16)}<span>${active ? doneText : todoText}</span>
  </button>`;
}

function noticeBar() {
  const data = state.data;
  const latestDate = state.latestData?.date;
  if (latestDate && data.date !== latestDate) {
    return `<div class="notice-bar"><span>${icon('archive', 17)} 正在查看往期 · ${shortDate(data.date)}</span><button type="button" class="text-btn" data-action="go-today">回到今日 ${icon('arrow', 15)}</button></div>`;
  }
  if (data.date !== state.today) {
    return `<div class="notice-bar"><span>${icon('refresh', 17)} 今日内容尚在更新，当前为最近一期（${shortDate(data.date)}）。</span><button type="button" class="text-btn" data-action="refresh">检查更新</button></div>`;
  }
  return '';
}

function taskCard({ key, char, title, subtitle, count, read, href, desc }) {
  const pct = count ? Math.round((read / count) * 100) : 0;
  return `<a class="task-card task-${key}" href="${href}">
    <span class="task-char" aria-hidden="true">${char}</span>
    <span class="task-top">${sourcePill(subtitle, 'tag-muted')}<span class="task-counter">${read}/${count}</span></span>
    <strong class="task-title">${title}</strong>
    <span class="task-desc">${desc || '拆解人民日报评论的写法'}</span>
    <span class="task-progress"><i style="width:${pct}%"></i></span>
    <span class="task-link">${read >= count && count ? '今日已完成' : '去学习'} ${icon('arrow', 16)}</span>
  </a>`;
}

function todayView() {
  const data = state.data;
  const day = dayState(data.date);
  const total = data.stats?.total || 0;
  const read = Object.values(day.read || {}).filter(Boolean).length;
  const pct = total ? Math.round((read / total) * 100) : 0;
  const examDate = state.store.settings.examDate;
  const countdown = examDate ? daysBetween(state.today, examDate) : null;
  const sections = [
    { key: 'current', char: '政', title: '时政热点', subtitle: '政策', arr: data.currentAffairs || [], href: '#/xingce/current', desc: '读懂政策原文，抓住考点' },
    { key: 'idioms', char: '语', title: '言语积累', subtitle: '言语', arr: [...(data.idioms || []), ...(data.words || [])], href: '#/xingce/idioms', desc: '4个成语 + 2个实词，积少成多' },
    { key: 'common', char: '识', title: '常识判断', subtitle: '常识', arr: data.commonSense || [], href: '#/xingce/common', desc: '四海讲义精选，每天几个常识' },
    { key: 'essay', char: '论', title: '申论精读', subtitle: '申论', arr: data.essays || [], href: '#/shenlun', desc: '拆解人民日报评论的写法' },
  ];
  const taskCards = sections.map((section) => taskCard({
    key: section.key,
    char: section.char,
    title: section.title,
    subtitle: section.subtitle,
    count: section.arr.length,
    read: section.arr.filter((item) => isRead(item.id)).length,
    href: section.href,
    desc: section.desc,
  })).join('');
  const quote = data.essays?.[0]?.golden?.[0] || data.essays?.[0]?.thesis || '';
  const heroTitle = data.date === state.today ? '今日课业' : `${shortDate(data.date)}课业`;
  const warning = data.meta?.stale?.currentAffairs || data.meta?.stale?.essays;
  return `${noticeBar()}
  <section class="hero">
    <div class="hero-copy">
      <div class="hero-eyebrow">${icon('today', 16)} ${fullDate(data.date)} · ${data.weekday || ''} · 第 ${data.issueNo || '—'} 期</div>
      <h1>${heroTitle}</h1>
      <p class="hero-sub">行测重积累，申论重表达。今天也向前一点点。</p>
      <div class="hero-actions">
        <a class="btn btn-hero" href="#/xingce/${data.currentAffairs?.length ? 'current' : 'idioms'}">开始今日学习 ${icon('arrow', 17)}</a>
        ${data.essays?.[0] ? `<button class="btn btn-ghost" type="button" data-action="open-reader" data-id="${esc(data.essays[0].id)}">${icon('shenlun', 17)} 读一篇申论</button>` : ''}
      </div>
    </div>
    <div class="hero-side">
      <div class="ring" style="--p:${pct}" role="img" aria-label="今日进度 ${pct}%">
        <div class="ring-inner"><strong>${pct}%</strong><span>今日已读</span></div>
      </div>
      <div class="hero-progress-text">已读 ${read}<span>/</span>${total} 项</div>
      <div class="hero-countdown">
        ${countdown !== null && countdown >= 0
          ? `<span>距考试</span><strong>${countdown}</strong><span>天</span>`
          : countdown !== null && countdown < 0
            ? '<span>考试日期已过</span>'
            : '<a href="#/me">设定考试日期 ' + icon('arrow', 14) + '</a>'}
      </div>
    </div>
  </section>
  <div class="section-head">
    <div><span class="eyebrow">TODAY'S LESSONS</span><h2>今日任务</h2></div>
    <span class="section-note">${read >= total && total ? '今日任务已全部完成' : '按自己的节奏来，读一项算一项'}</span>
  </div>
  <div class="task-grid">${taskCards}</div>
  ${warning ? `<div class="subtle-note">部分来源本次未取到新内容，已沿用最近一期；其余内容正常更新。</div>` : ''}
  ${specialLearning()}
  <div class="home-lower">
    <section class="panel daily-note">
      <div class="panel-head"><span class="eyebrow">READING NOTE</span><h2>今日摘抄</h2></div>
      ${quote ? `<blockquote>“${esc(quote)}”</blockquote><p class="quote-cite">— ${esc(data.essays?.[0]?.author || '人民日报')}《${esc((data.essays?.[0]?.title || '').replace(/（[^）]*）/g, ''))}》</p>` : '<p class="muted">今日暂无摘抄。</p>'}
    </section>
    <section class="panel mini-guide">
      <div class="panel-head"><span class="eyebrow">HOW TO USE</span><h2>怎么学</h2></div>
      <ol class="guide-list">
        <li><b>15 分钟</b><span>读时政，记住文件、时间、任务三个抓手。</span></li>
        <li><b>10 分钟</b><span>看成语、实词和常识，先想再展开例句与辨析。</span></li>
        <li><b>25 分钟</b><span>精读一篇申论，抄一句金句，写一段作答。</span></li>
      </ol>
    </section>
  </div>
  <div class="home-foot">
    <span>${icon('clock', 15)} 每天约 06:35、12:35、18:35 更新，也可随时点击右上角刷新</span>
    <a href="#/me">查看资料来源与设置 ${icon('arrow', 14)}</a>
  </div>`;
}

function detailBlock(id, label, content) {
  return `<details class="study-details" data-detail-id="${esc(id)}" ${state.openDetails.has(id) ? 'open' : ''}>
    <summary>${label}<span>展开 / 收起</span></summary>
    <div class="details-inner">${content}</div>
  </details>`;
}

function affairCard(item, index) {
  return `<article class="study-card affair-card ${isRead(item.id) ? 'is-read' : ''}">
    <div class="card-top"><span class="card-no">${String(index + 1).padStart(2, '0')}</span><span class="meta-line">${sourcePill(item.category)}<span>${esc(item.date)} · ${esc(item.source)}</span></span></div>
    <h3>${esc(item.title)}</h3>
    <p class="summary-text">${esc(item.summary)}</p>
    <footer class="card-foot">
      <a class="source-link" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">查看原文 ${icon('external', 15)}</a>
      <div class="card-actions">${favButton('affair', item.id)}${readChip(item.id)}</div>
    </footer>
  </article>`;
}

function idiomCard(item, index) {
  const content = `${item.example ? `<div class="example-box"><span>例句</span><p>${esc(item.example)}</p></div>` : ''}
    <div class="relation-grid">
      <div><span>近义</span><p>${item.synonyms?.length ? esc(item.synonyms.join(' / ')) : '—'}</p></div>
      <div><span>反义</span><p>${item.antonyms?.length ? esc(item.antonyms.join(' / ')) : '—'}</p></div>
    </div>`;
  return `<article class="study-card idiom-card ${isRead(item.id) ? 'is-read' : ''}">
    <div class="idiom-head">
      <div class="idiom-title"><h3 class="idiom-word">${esc(item.word)}</h3>${item.pinyin ? `<span class="pinyin">${esc(item.pinyin)}</span>` : ''}</div>
      <span class="card-no">${String(index + 1).padStart(2, '0')}</span>
    </div>
    <div class="tag-row">${sourcePill(item.memorySource ? '花生1000词' : '四海词库', 'tag-muted')}${item.pos ? sourcePill(item.pos) : ''}${sourcePill(item.group || '公考高频', 'tag-muted')}</div>
    <p class="meaning-text">${esc(item.meaning)}</p>
    ${detailBlock(item.id, '看例句与近反义', content)}
    <footer class="card-foot">
      <span class="foot-note">先回忆，再展开</span>
      <div class="card-actions">${favButton('idiom', item.id)}${readChip(item.id, '我记住了', '已掌握')}</div>
    </footer>
  </article>`;
}

function wordCard(item, index) {
  const content = `${item.example ? `<div class="example-box"><span>例句</span><p>${esc(item.example)}</p></div>` : ''}
    <div class="relation-grid single">
      <div><span>用法提示</span><p>先看语义侧重，再结合语境辨析；可与同组实词对比记忆。</p></div>
    </div>`;
  return `<article class="study-card word-card ${isRead(item.id) ? 'is-read' : ''}">
    <div class="idiom-head">
      <div class="idiom-title"><h3 class="idiom-word">${esc(item.word)}</h3></div>
      <span class="card-no">${String(index + 1).padStart(2, '0')}</span>
    </div>
    <div class="tag-row">${sourcePill(item.memorySource ? '花生1000词' : '四海800词', 'tag-muted')}${item.group ? sourcePill(item.group, 'tag-muted') : ''}</div>
    <p class="meaning-text">${esc(item.meaning)}</p>
    ${detailBlock(item.id, '看例句与用法', content)}
    <footer class="card-foot">
      <span class="foot-note">辨析语义侧重</span>
      <div class="card-actions">${favButton('word', item.id)}${readChip(item.id, '我记住了', '已掌握')}</div>
    </footer>
  </article>`;
}

function commonCard(item, index) {
  return `<article class="study-card common-card ${isRead(item.id) ? 'is-read' : ''}">
    <div class="card-top"><span class="card-no">${String(index + 1).padStart(2, '0')}</span><span class="meta-line">${sourcePill(item.category)}${item.group ? sourcePill(item.group, 'tag-muted') : ''}<span>${item.source?.startsWith('四海') ? '四海讲义' : '考点'}</span></span></div>
    <h3>${esc(item.title)}</h3>
    <p class="summary-text">${esc(item.point)}</p>
    ${item.trap ? `<div class="tip-box"><span class="tip-label">${icon('target', 15)} 易错辨析</span><p>${esc(item.trap)}</p></div>` : ''}
    <footer class="card-foot">
      <span class="foot-note">${item.source?.startsWith('四海') ? '讲义精选' : '考点速记'}</span>
      <div class="card-actions">${favButton('common', item.id)}${readChip(item.id, '标记掌握', '已掌握')}</div>
    </footer>
  </article>`;
}

function sourceExtra() {
  return `<div class="source-strip">
    <div><span class="eyebrow">EXTENDED READING</span><p>成语与实词已合并你提供的花生十三《高频1000词记忆版（黑白）》与四海词库；常识讲义来自四海《常识判断讲义》，并保留公开高频词库作为补充。</p></div>
    <a class="text-btn" href="${SOURCE_LINKS.sihai}" target="_blank" rel="noopener noreferrer">四海公考官网 ${icon('external', 15)}</a>
  </div>`;
}

function specialLearning() {
  const lib = state.library;
  const months = lib?.annual?.months?.length || 12;
  const chapters = lib?.lecture?.chapters?.length || 4;
  const cases = lib?.counts?.cases || 650;
  return `<section class="special-section">
    <div class="section-head">
      <div><span class="eyebrow">SPECIAL LIBRARY</span><h2>专题学习</h2></div>
      <span class="section-note">全年时政、政治理论、常考专题、申论案例与四海讲义</span>
    </div>
    <div class="special-grid">
      <a class="special-card" href="#/xingce/annual">
        <span class="special-char">年</span>
        <div><strong>2026 全年时政</strong><p>${months} 个月逐月梳理 · 年度十大新闻</p></div>
        ${icon('arrow', 18)}
      </a>
      <a class="special-card" href="#/shenlun/topics">
        <span class="special-char">题</span>
        <div><strong>十五五规划 · 党的知识</strong><p>核心考点 + 申论写作角度 + 金句</p></div>
        ${icon('arrow', 18)}
      </a>
      <a class="special-card" href="#/shenlun/cases">
        <span class="special-char">案</span>
        <div><strong>申论案例图谱</strong><p>${cases} 个案例 · 关键词与应用主题</p></div>
        ${icon('arrow', 18)}
      </a>
      <a class="special-card" href="#/xingce/lecture">
        <span class="special-char">讲</span>
        <div><strong>四海常识讲义</strong><p>${chapters} 章系统梳理 · 历史科技地理法律</p></div>
        ${icon('arrow', 18)}
      </a>
    </div>
  </section>`;
}

async function fetchLibrary(force = false) {
  if (state.library && !force) return state.library;
  try {
    const res = await fetch(apiUrl('/api/library'));
    if (!res.ok) throw new Error('专题资料加载失败');
    const lib = await res.json();
    if (!lib.annual || !lib.topics || !lib.lecture || !lib.cases || !lib.politics || !lib.normative) throw new Error('专题资料格式不完整');
    state.library = lib;
    state.libraryError = false;
    return lib;
  } catch (error) {
    state.libraryError = true;
    return null;
  }
}

function libraryUnavailable(label = '专题资料') {
  return `<div class="empty-state">${esc(label)}暂时未能加载。<button class="text-btn" type="button" data-action="reload-library">重新加载 ${icon('refresh', 14)}</button></div>`;
}

function xingceView() {
  const tab = state.route.xc;
  const data = state.data;
  const tabs = XC_TABS.map((item) => {
    let count = 0;
    if (item.key === 'current') count = (data.currentAffairs || []).length;
    else if (item.key === 'annual') count = state.library?.annual?.months?.length || 0;
    else if (item.key === 'idioms') count = (data.idioms || []).length;
    else if (item.key === 'words') count = (data.words || []).length;
    else if (item.key === 'common') count = (data.commonSense || []).length;
    else if (item.key === 'lecture') count = state.library?.lecture?.chapters?.length || 0;
    else if (item.key === 'politics') count = state.library?.politics?.documents?.length || 0;
    return `<button class="subtab ${tab === item.key ? 'is-active' : ''}" type="button" role="tab" aria-selected="${tab === item.key}" data-action="set-xctab" data-tab="${item.key}">${item.label}<span>${count}</span></button>`;
  }).join('');
  let content = '';
  if (tab === 'current') {
    content = `<div class="module-intro"><span class="module-badge">政</span><div><strong>时政热点</strong><p>来自中国政府网最新公开政策。先读摘要，了解政策主题与核心内容；需要时打开原文查看完整表述。</p></div></div>
      <div class="library-bar"><span>2026 全年时政与常考专题已单独整理</span><div><a class="btn btn-outline btn-small" href="#/xingce/annual">2026全年时政 ${icon('arrow', 15)}</a><a class="btn btn-outline btn-small" href="#/shenlun/topics">十五五规划 · 党的知识 ${icon('arrow', 15)}</a></div></div>
      <div class="stack">${(data.currentAffairs || []).map(affairCard).join('') || '<div class="empty-state">今日时政内容暂缺，点击刷新重试。</div>'}</div>`;
  } else if (tab === 'annual') {
    content = state.library ? annualLibraryView() : libraryUnavailable('2026全年时政');
  } else if (tab === 'idioms') {
    content = `<div class="module-intro"><span class="module-badge">语</span><div><strong>高频成语</strong><p>已合并你提供的花生十三《高频1000词记忆版（黑白）》及四海词库，共 ${state.library?.counts?.idioms || '—'} 条。每天轮换 4 个，先回忆，再展开例句与考点。</p></div></div>
      <div class="library-bar"><span>今日 4 个 · 词库共 ${state.library?.counts?.idioms || '—'} 条</span><button class="btn btn-outline btn-small" type="button" data-action="open-vocab" data-type="idioms">检索全部成语 ${icon('arrow', 15)}</button></div>
      <div class="grid-2">${(data.idioms || []).map(idiomCard).join('') || '<div class="empty-state">今日成语内容暂缺。</div>'}</div>`;
  } else if (tab === 'words') {
    content = `<div class="module-intro"><span class="module-badge">词</span><div><strong>实词辨析</strong><p>已合并你提供的花生十三《高频1000词记忆版（黑白）》及四海词库，共 ${state.library?.counts?.words || '—'} 条。每天 2 个高频实词，侧重语义侧重和语境搭配。</p></div></div>
      <div class="library-bar"><span>今日 2 个 · 词库共 ${state.library?.counts?.words || '—'} 条</span><button class="btn btn-outline btn-small" type="button" data-action="open-vocab" data-type="words">检索全部实词 ${icon('arrow', 15)}</button></div>
      <div class="grid-2">${(data.words || []).map(wordCard).join('') || '<div class="empty-state">今日实词内容暂缺。</div>'}</div>`;
  } else if (tab === 'politics') {
    content = state.library ? politicsLibraryView() : libraryUnavailable('政治理论背诵清单');
  } else {
    if (tab === 'common') {
      content = `<div class="module-intro"><span class="module-badge">识</span><div><strong>常识判断</strong><p>每天 4 条，优先轮换四海《常识判断讲义》中的高频考点；先记核心结论，再回到讲义看完整脉络。</p></div></div>
      <div class="library-bar"><span>今日 4 条 · 讲义速记 ${state.library?.counts?.commonSense || '—'} 条</span><a class="btn btn-outline btn-small" href="#/xingce/lecture">打开系统讲义 ${icon('arrow', 15)}</a></div>
      <div class="grid-2">${(data.commonSense || []).map(commonCard).join('') || '<div class="empty-state">今日常识内容暂缺。</div>'}</div>`;
    } else {
      content = state.library ? lectureLibraryView() : libraryUnavailable('常识讲义');
    }
  }
  return `<header class="page-head">
      <div><span class="eyebrow">XINGCE · DAILY</span><h1>行测 · 日积月累</h1><p>把碎片时间，变成稳定得分。</p></div>
      <button class="btn btn-outline" type="button" data-action="open-quiz" ${((data.idioms?.length || 0) + (data.commonSense?.length || 0)) < 2 ? 'disabled' : ''}>${icon('play', 17)} 今日小测 <span>${Math.min(8, (data.idioms?.length || 0) + (data.commonSense?.length || 0))} 题</span></button>
    </header>
    <div class="subtabs" role="tablist" aria-label="行测分类" style="--tab-count:${XC_TABS.length}">${tabs}</div>
    ${content}
    ${sourceExtra()}`;
}

function practiceView() {
  const practice = state.practice;
  const data = practice.data;
  let body = '';
  if (practice.error && !data) {
    body = `<div class="empty-state">题库暂时无法加载：${esc(practice.error)}<button class="text-btn" type="button" data-action="retry-practice-bank">重新加载 ${icon('refresh', 14)}</button></div>`;
  } else if (!data) {
    body = '<div class="archive-loading">正在加载题库…</div>';
  } else {
    const questions = data.questions || [];
    const badges = { idiom: '成', word: '词', current: '时', common: '识' };
    const kickers = { idiom: 'IDIOM', word: 'WORD', current: 'CURRENT AFFAIRS', common: 'COMMON SENSE' };
    const withAnswer = questions.filter((item) => Number.isInteger(item.correct)).length;
    const cards = (data.categories || []).map((category) => {
      const pool = questions.filter((item) => item.category === category.key);
      const answerCount = pool.filter((item) => Number.isInteger(item.correct)).length;
      return `<article class="practice-card">
        <div class="practice-top"><span class="module-badge">${badges[category.key] || '题'}</span><span class="eyebrow">${kickers[category.key] || 'PRACTICE'}</span></div>
        <h2>${esc(category.label)}</h2>
        <p>${esc(category.description)}</p>
        <div class="practice-count"><strong>${pool.length}</strong><span>道可练</span><small>每轮 10 道</small></div>
        <div class="practice-meta">有参考答案 ${answerCount} / ${pool.length}</div>
        <button class="btn btn-primary" type="button" data-action="start-practice" data-bank="${esc(category.key)}" ${pool.length ? '' : 'disabled'}>${icon('play', 17)} 开始刷题</button>
      </article>`;
    }).join('');
    body = `<div class="practice-summary"><span>${data.exams?.length || 6} 套陕西省考行测真题</span><span>共 ${questions.length} 题</span><span>有参考答案 ${withAnswer} 题</span></div>
      <div class="practice-grid">${cards}</div>
      <div class="practice-note">${icon('target', 17)} 答错会自动进入“我的学习 · 错题本”；答案暂缺的题不计入正确率，也不会进入错题本。登录账号后会随学习记录同步。</div>`;
  }
  return `<header class="page-head">
      <div><span class="eyebrow">PRACTICE · SHAANXI</span><h1>刷题 · 陕西行测真题</h1><p>2021—2026 年陕西省考，只保留成语、实词、时政、常识四类题。</p></div>
      <span class="head-stamp" aria-hidden="true">刷</span>
    </header>
    <div class="module-intro"><span class="module-badge">刷</span><div><strong>分类刷真题</strong><p>已删除原来的刷题题库，改为你提供的 6 套陕西省考行测真题。按成语、实词、时政、常识分类，每轮随机 10 道；题干与选项均保留原题内容。</p></div></div>
    ${body}
    <div class="source-strip"><div><span class="eyebrow">SOURCE</span><p>题目为 2021—2026 年陕西省公务员录用考试《行测》（网友回忆版），仅保留成语、实词、时政、常识四类。当前 2021、2025、2026 年有参考答案；2022—2024 年答案暂缺。按你的要求暂不添加解析。</p></div></div>`;
}

async function ensurePracticeBank(force = false) {
  if (state.practice.loading) return;
  if (state.practice.data && !force) return;
  state.practice.loading = true;
  state.practice.error = '';
  if (state.route.name === 'practice') render(true);
  try {
    const res = await fetch(apiUrl('/api/banks/questions', { fresh: force }));
    if (!res.ok) throw new Error('题库加载失败');
    const data = await res.json();
    if (!Array.isArray(data.questions) || !Array.isArray(data.categories)) throw new Error('题库格式不完整');
    state.practice.data = data;
  } catch (error) {
    state.practice.error = error.message || '题库加载失败';
  } finally {
    state.practice.loading = false;
    if (state.route.name === 'practice') render(true);
  }
}

function essayCard(item, index) {
  return `<article class="essay-card ${index === 0 ? 'is-feature' : ''}">
    <div class="essay-top"><span class="meta-line">${sourcePill(item.section || '人民日报评论')}<span>${esc(item.date)}</span></span><span class="essay-index">${String(index + 1).padStart(2, '0')}</span></div>
    <h3>${esc(item.title)}</h3>
    <p class="essay-thesis"><span>核心立意</span>${esc(item.thesis)}</p>
    <div class="tag-row">${(item.themes || []).map((theme) => `<span class="keyword"># ${esc(theme)}</span>`).join('')}</div>
    <div class="essay-foot">
      <span class="essay-meta">${esc(item.author || '人民日报')} · ${item.wordCount || '—'} 字 · 约 ${item.readingTime || 3} 分钟</span>
      <button class="btn btn-primary btn-small" type="button" data-action="open-reader" data-id="${esc(item.id)}">精读拆解 ${icon('arrow', 16)}</button>
    </div>
  </article>`;
}

function dailyNormativeItems() {
  const normative = state.library?.normative;
  const items = normative?.items || [];
  if (!items.length) return [];
  const offset = daysBetween('2026-12-31', state.data.date);
  const start = ((offset * 5) % items.length + items.length) % items.length;
  return Array.from({ length: Math.min(5, items.length) }, (_, index) => items[(start + index) % items.length]);
}

function normativeDailyCard(item) {
  return `<article class="study-card normative-card">
    <div class="card-top"><span class="meta-line"><span class="tag tag-muted">第 ${item.period} 期</span><span>第 ${item.number} 题</span></span></div>
    <p class="summary-text">${esc(item.scenario)}</p>
    ${detailBlock(item.id, '看规范词', `<p class="normative-answer">${esc(item.answer)}</p>`)}
    <footer class="card-foot"><span class="foot-note">先自己概括，再对照规范表达</span><div class="card-actions">${readChip(item.id, '我记住了', '已掌握')}</div></footer>
  </article>`;
}

function normativeLibraryView() {
  const normative = state.library.normative;
  const items = normative.items || [];
  const daily = dailyNormativeItems();
  const dailyRead = daily.filter((item) => isRead(item.id)).length;
  const grouped = new Map();
  for (const item of items) {
    if (!grouped.has(item.period)) grouped.set(item.period, []);
    grouped.get(item.period).push(item);
  }
  const periodHtml = normative.periods.map((period) => {
    const list = grouped.get(period.period) || [];
    return `<details class="lecture-section">
      <summary><span>${esc(period.title)}</span><small>${list.length} 条 · 点击展开</small></summary>
      <div class="lecture-body"><div class="normative-list">${list.map((item) => `<div class="normative-row">
        <span class="normative-row-no">${item.number}</span>
        <div><strong class="normative-term">${esc(item.answer)}</strong><p>${esc(item.scenario)}</p></div>
      </div>`).join('')}</div></div>
    </details>`;
  }).join('');
  const countermeasures = normative.countermeasures;
  const counterHtml = countermeasures.categories.map((category) => `<details class="lecture-section">
    <summary><span>${esc(category.name)}</span><small>${category.items.length} 条对策 · 点击展开</small></summary>
    <div class="lecture-body"><div class="normative-list">${category.items.map((item) => `<div class="normative-row">
      <span class="normative-row-no">${item.number}</span>
      <div><span class="normative-scene">适用场景：${esc(item.scenario)}</span><p>${esc(item.measure)}</p></div>
    </div>`).join('')}</div></div>
  </details>`).join('');
  return `<div class="module-intro"><span class="module-badge">范</span><div><strong>申论规范词积累</strong><p>整理自飞扬申论课堂 16 期规范词（答案版＋练习版）及《常用对策总结》，共 ${items.length} 条规范词、12 类 ${countermeasures.itemCount} 条常用对策。每天轮换 5 个，先自己概括，再看规范表达。</p></div></div>
    <div class="section-head normative-head"><div><span class="eyebrow">DAILY FIVE</span><h2>今日 5 个规范词</h2></div><span class="section-note">${shortDate(state.data.date)} · 已掌握 ${dailyRead}/${daily.length}</span></div>
    <div class="normative-daily-list">${daily.map(normativeDailyCard).join('')}</div>
    <div class="section-head normative-head"><div><span class="eyebrow">NORMATIVE WORDS</span><h2>规范词积累 · 16 期</h2></div><span class="section-note">按资料顺序展开，共 ${items.length} 条</span></div>
    <div class="lecture-sections normative-periods">${periodHtml}</div>
    <div class="section-head normative-head"><div><span class="eyebrow">COUNTERMEASURES</span><h2>常用对策总结 · 12 类</h2></div><span class="section-note">共 ${countermeasures.itemCount} 条具体做法</span></div>
    <div class="lecture-sections normative-periods">${counterHtml}</div>
    <div class="source-strip"><div><span class="eyebrow">SOURCE</span><p>内容整理自你提供的飞扬申论课堂 16 期规范词 PDF 与《常用对策总结.xlsx》，仅用于个人学习。规范词答案与练习版已逐条核对，常用对策按原表 12 类分类展示。</p></div></div>`;
}

function shenlunView() {
  const data = state.data;
  const tab = state.route.sl || 'daily';
  const topicCount = state.library?.topics?.topics?.length || 0;
  const caseCount = state.library?.counts?.cases || 0;
  const normativeCount = state.library?.counts?.normative || 0;
  const tabs = `<div class="subtabs" role="tablist" aria-label="申论分类" style="--tab-count:4">
    <button class="subtab ${tab === 'daily' ? 'is-active' : ''}" type="button" role="tab" aria-selected="${tab === 'daily'}" data-action="set-sltab" data-tab="daily">每日精读<span>${(data.essays || []).length}</span></button>
    <button class="subtab ${tab === 'normative' ? 'is-active' : ''}" type="button" role="tab" aria-selected="${tab === 'normative'}" data-action="set-sltab" data-tab="normative">规范词<span>${normativeCount}</span></button>
    <button class="subtab ${tab === 'topics' ? 'is-active' : ''}" type="button" role="tab" aria-selected="${tab === 'topics'}" data-action="set-sltab" data-tab="topics">常考专题<span>${topicCount}</span></button>
    <button class="subtab ${tab === 'cases' ? 'is-active' : ''}" type="button" role="tab" aria-selected="${tab === 'cases'}" data-action="set-sltab" data-tab="cases">案例图谱<span>${caseCount}</span></button>
  </div>`;
  const daily = `<div class="module-intro"><span class="module-badge">论</span><div><strong>评论精读</strong><p>每日从人民网“人民日报重要言论库”公开评论中精选。保留原文与出处，拆解为可直接用于申论的学习笔记。</p></div></div>
    <div class="essay-grid">${(data.essays || []).map(essayCard).join('') || '<div class="empty-state">今日申论内容暂缺，点击刷新重试。</div>'}</div>
    <div class="source-strip"><div><span class="eyebrow">SOURCE</span><p>原文版权归人民日报及人民网所有，仅供个人学习。请通过原文链接阅读完整出处。</p></div><a class="text-btn" href="${SOURCE_LINKS.people}" target="_blank" rel="noopener noreferrer">人民网观点频道 ${icon('external', 15)}</a></div>`;
  const topics = state.library
    ? `<div class="module-intro"><span class="module-badge">题</span><div><strong>常考专题素材</strong><p>“十五五”规划与党的相关知识，既是时政必考，也是申论大作文的常用立意来源。先掌握核心表述，再积累写作角度与金句。</p></div></div>
      ${topicCards('shenlun')}`
    : libraryUnavailable('申论常考专题');
  const cases = state.library ? casesLibraryView() : libraryUnavailable('申论案例图谱');
  const normative = state.library ? normativeLibraryView() : libraryUnavailable('申论规范词');
  return `<header class="page-head">
      <div><span class="eyebrow">SHENLUN · CLOSE READING</span><h1>申论 · 精读与积累</h1><p>从评论里拆出立意、结构、金句；用规范词、常用对策、专题和案例积累写作表达。</p></div>
      <span class="head-stamp" aria-hidden="true">论</span>
    </header>
    ${tabs}
    ${tab === 'normative' ? normative : tab === 'topics' ? topics : tab === 'cases' ? cases : daily}`;
}

function annualLibraryView() {
  const annual = state.library.annual;
  const selected = state.annualMonth;
  const months = selected ? annual.months.filter((m) => m.month === selected) : annual.months;
  const pills = [`<button class="month-pill ${selected === 0 ? 'is-active' : ''}" type="button" data-action="set-annual-month" data-month="0">全年</button>`]
    .concat(annual.months.map((m) => `<button class="month-pill ${selected === m.month ? 'is-active' : ''}" type="button" data-action="set-annual-month" data-month="${m.month}">${m.month}月</button>`))
    .join('');
  const highlights = annual.highlights
    ? `<details class="study-details annual-highlights" data-detail-id="annual-highlights">
        <summary>2026 年度十大新闻<span>展开 / 收起</span></summary>
        <div class="details-inner annual-highlight-grid">
          <div><div class="details-label">国内十大新闻</div><ol class="point-list">${annual.highlights.domestic.map((item) => `<li>${esc(item)}</li>`).join('')}</ol></div>
          <div><div class="details-label">国际十大新闻</div><ol class="point-list">${annual.highlights.international.map((item) => `<li>${esc(item)}</li>`).join('')}</ol></div>
        </div>
      </details>`
    : '';
  const monthCards = months.map((month) => `<article class="month-card">
    <header class="month-head"><span class="month-num">${String(month.month).padStart(2, '0')}</span><div><span class="month-label">${month.month}月</span><h3>${esc(month.headline)}</h3></div></header>
    <div class="month-events">${month.events.map((event) => {
      const source = annual.sources?.[event.source];
      return `<div class="event-item">
        <div class="event-meta"><span>${esc(event.date)}</span>${(event.tags || []).map((tag) => `<span class="keyword">${esc(tag)}</span>`).join('')}</div>
        <h4>${esc(event.title)}</h4>
        <p>${esc(event.detail)}</p>
        ${source ? `<a class="event-source" href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">来源：${esc(source.name)} ${icon('external', 13)}</a>` : ''}
      </div>`;
    }).join('')}</div>
  </article>`).join('');
  return `<div class="module-intro"><span class="module-badge">年</span><div><strong>2026 全年时政</strong><p>${esc(annual.intro)}</p></div></div>
    ${highlights}
    <div class="section-head annual-month-head"><div><span class="eyebrow">MONTHLY TIMELINE</span><h2>月度大事</h2></div><span class="section-note">${selected ? `当前显示 ${selected} 月` : `当前显示全年 ${annual.months.length} 个月`}</span></div>
    <div class="month-pills" role="tablist" aria-label="月份筛选">${pills}</div>
    <div class="month-grid">${monthCards}</div>
    <div class="section-head topic-heading"><div><span class="eyebrow">KEY TOPICS</span><h2>常考专题</h2></div><span class="section-note">十五五规划 · 党的相关知识</span></div>
    ${topicCards('affairs')}`;
}

function lectureLibraryView() {
  const lecture = state.library.lecture;
  const chapters = lecture.chapters.map((chapter) => `<section class="lecture-chapter">
    <div class="lecture-chapter-head"><span class="lecture-chapter-mark">${esc(chapter.title.replace(/^第[一二三四五六七八九十]+章\s*/, '').slice(0, 1))}</span><div><div class="eyebrow">CHAPTER</div><h2>${esc(chapter.title)}</h2></div></div>
    <div class="lecture-sections">${chapter.sections.map((section) => `<details class="lecture-section">
      <summary><span>${esc(section.title)}</span><small>${section.blocks.reduce((sum, block) => sum + block.notes.length, 0)} 条笔记 · 点击展开</small></summary>
      <div class="lecture-body">${section.blocks.map((block) => `<div class="lecture-block">
        <h4>${esc(block.title)}</h4>
        <div class="lecture-notes">${block.notes.map((note) => {
          const text = note.text;
          const isSub = text.length <= 14 && !/[。；：！？，、）)]$/.test(text);
          return isSub ? `<h5 class="lecture-sub">${esc(text)}</h5>` : `<p>${esc(text)}</p>`;
        }).join('')}</div>
      </div>`).join('')}</div>
    </details>`).join('')}</div>
  </section>`).join('');
  return `<div class="module-intro"><span class="module-badge">讲</span><div><strong>四海常识讲义</strong><p>按“人文历史—科技—地理—法律”四章整理，共 ${lecture.chapters.length} 章 ${lecture.chapters.reduce((sum, chapter) => sum + chapter.sections.length, 0)} 节。点击任意小节展开完整讲义笔记。</p></div></div>
    <div class="lecture-chapters">${chapters}</div>
    <div class="source-strip"><div><span class="eyebrow">SOURCE</span><p>讲义内容整理自你提供的《【四海】常识判断讲义》，仅用于个人学习。建议先看速记卡片，再回到这里建立完整知识框架。</p></div><a class="text-btn" href="${SOURCE_LINKS.sihai}" target="_blank" rel="noopener noreferrer">四海公考官网 ${icon('external', 15)}</a></div>`;
}

function politicsNoteHTML(text) {
  return esc(text).replace(/【([^】]{1,80})】/g, '<strong class="politics-key">【$1】</strong>');
}

function politicsLibraryView() {
  const politics = state.library.politics;
  const documents = politics.documents || [];
  const totalNotes = documents.reduce((sum, item) => sum + (item.notes?.length || 0), 0);
  const categories = (politics.categoryOrder || [...new Set(documents.map((item) => item.category))]).map((name) => ({
    name,
    documents: documents.filter((item) => item.category === name),
  })).filter((item) => item.documents.length);
  const chapters = categories.map((category) => `<section class="lecture-chapter politics-chapter">
    <div class="lecture-chapter-head"><span class="lecture-chapter-mark">${esc(category.name.slice(0, 1))}</span><div><div class="eyebrow">POLITICS · ${category.documents.length} 份</div><h2>${esc(category.name)}</h2></div></div>
    <div class="lecture-sections">${category.documents.map((doc) => `<details class="lecture-section politics-doc">
      <summary><span>${String(doc.order).padStart(2, '0')} · ${esc(doc.title)}</span><small>${doc.notes.length} 条背诵点 · ${doc.pages} 页</small></summary>
      <div class="lecture-body">
        <div class="lecture-notes politics-notes">${doc.notes.map((note) => `<p>${politicsNoteHTML(note)}</p>`).join('')}</div>
        <p class="politics-file">来源：${esc(doc.sourceFile)}</p>
      </div>
    </details>`).join('')}</div>
  </section>`).join('');
  return `<div class="module-intro"><span class="module-badge">理</span><div><strong>政治理论背诵清单</strong><p>整理自你提供的 22 份四海《政治理论基础背诵清单》，按“十五五、马原、马政经、创新理论、方针政策”分为 ${categories.length} 类，共 ${documents.length} 份资料、${totalNotes} 条背诵点。点击任意一份展开。</p></div></div>
    <div class="lecture-chapters">${chapters}</div>
    <div class="source-strip"><div><span class="eyebrow">SOURCE</span><p>内容整理自你提供的 22 份四海《政治理论基础背诵清单》PDF，仅用于个人学习。已去除重复页眉和页码，并用红色标出原文中的【重点】；背诵时先看重点，再结合完整表述理解。</p></div><a class="text-btn" href="${SOURCE_LINKS.sihai}" target="_blank" rel="noopener noreferrer">四海公考官网 ${icon('external', 15)}</a></div>`;
}

function casesLibraryView() {
  const casesData = state.library.cases;
  const sectionCount = casesData.chapters.reduce((sum, chapter) => sum + chapter.sections.length, 0);
  const caseCount = state.library.counts?.cases || casesData.chapters.reduce((sum, chapter) => sum + chapter.sections.reduce((sectionSum, section) => sectionSum + section.cases.length, 0), 0);
  const chapters = casesData.chapters.map((chapter) => `<section class="lecture-chapter">
    <div class="lecture-chapter-head"><span class="lecture-chapter-mark">${esc(chapter.title.replace(/^第[一二三四五六七八九十]+章\s*/, '').slice(0, 1))}</span><div><div class="eyebrow">CHAPTER</div><h2>${esc(chapter.title)}</h2></div></div>
    <div class="lecture-sections">${chapter.sections.map((section) => `<details class="lecture-section">
      <summary><span>${esc(section.title)}</span><small>${section.cases.length} 个案例 · 点击展开</small></summary>
      <div class="lecture-body">
        ${section.intro ? `<p class="case-intro">${esc(section.intro)}</p>` : ''}
        <div class="case-list">${section.cases.map((item, index) => `<article class="case-card">
          <div class="case-head"><span class="case-index">${String(index + 1).padStart(2, '0')}</span><h4>${esc(item.title)}</h4></div>
          ${item.keywords?.length ? `<div class="case-keywords"><span class="case-label">关键词</span>${item.keywords.map((word) => `<span class="keyword">${esc(word)}</span>`).join('')}</div>` : ''}
          <p class="case-body">${esc(item.body)}</p>
          ${item.themes?.length ? `<div class="case-themes"><span class="case-label">适用主题</span>${item.themes.map((theme) => `<span class="keyword">${esc(theme)}</span>`).join('')}</div>` : ''}
        </article>`).join('')}</div>
        ${section.notes ? `<div class="case-notes"><h4>案例启示</h4><p>${esc(section.notes)}</p></div>` : ''}
      </div>
    </details>`).join('')}</div>
  </section>`).join('');
  return `<div class="module-intro"><span class="module-badge">案</span><div><strong>申论案例图谱</strong><p>整理自你提供的《2027飞扬申论案例图谱》，共 ${casesData.chapters.length} 章 ${sectionCount} 节 ${caseCount} 个案例。每个案例包含关键词、案例素材和适用主题，每节末尾附案例启示。</p></div></div>
    <div class="lecture-chapters">${chapters}</div>
    <div class="source-strip"><div><span class="eyebrow">SOURCE</span><p>案例内容整理自你提供的《2027飞扬申论案例图谱》，仅用于个人学习。写申论时不要堆砌案例名称，要用案例解释治理机制、支撑论点并迁移到新情境。</p></div></div>`;
}

function topicCards(context = 'affairs') {
  const topics = state.library?.topics?.topics || [];
  return `<div class="topic-grid">${topics.map((topic) => `<article class="topic-card">
    <div class="topic-top"><span class="meta-line">${sourcePill(topic.badge || '常考专题')}<span>${context === 'shenlun' ? '申论素材' : '时政专题'}</span></span><span class="topic-mark" aria-hidden="true">${context === 'shenlun' ? '论' : '政'}</span></div>
    <h3>${esc(topic.title)}</h3>
    <p class="topic-summary">${esc(topic.summary)}</p>
    <div class="tag-row">${(topic.tags || []).map((tag) => `<span class="keyword"># ${esc(tag)}</span>`).join('')}</div>
    <details class="topic-details" ${context === 'affairs' ? 'open' : ''}>
      <summary><span>核心考点</span><small>点击展开 / 收起</small></summary>
      <ol class="topic-points">${(topic.points || []).map((point) => `<li><b>${esc(point.heading)}</b><p>${esc(point.text)}</p></li>`).join('')}</ol>
    </details>
    <details class="topic-details" ${context === 'shenlun' ? 'open' : ''}>
      <summary><span>申论用法</span><small>点击展开 / 收起</small></summary>
      <div class="topic-shenlun">${(topic.shenlun || []).map((item) => `<div class="shenlun-angle"><b>${esc(item.heading)}</b><p>${esc(item.text)}</p></div>`).join('')}</div>
      <div class="topic-quotes">${(topic.quotes || []).map((quote) => `<blockquote class="topic-quote"><p>“${esc(quote.text)}”</p><cite>— ${esc(quote.source)}</cite></blockquote>`).join('')}</div>
    </details>
    <div class="tip-box"><span class="tip-label">${icon('target', 15)} 备考提示</span><p>${esc(topic.examTip)}</p></div>
    <div class="topic-sources">${(topic.sources || []).map((source) => `<a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.name)} ${icon('external', 13)}</a>`).join('')}</div>
  </article>`).join('')}</div>`;
}

function essayById(id) {
  return (state.data.essays || []).find((item) => item.id === id);
}

function readerOverlay() {
  const essay = essayById(state.reader);
  if (!essay) return '';
  const tab = state.readerTab;
  const draftKey = `${state.data.date}:${essay.id}`;
  const draft = state.store.drafts[draftKey] || '';
  const draftCount = Array.from(draft.replace(/\s/g, '')).length;
  let content = '';
  if (tab === 'article') {
    content = `<div class="article-body">${(essay.paragraphs || []).map((para) => `<p>${esc(para)}</p>`).join('')}</div>
      <div class="reader-source-note">${icon('external', 15)} ${esc(essay.notice || '')} <a href="${esc(essay.url)}" target="_blank" rel="noopener noreferrer">查看原文</a></div>`;
  } else if (tab === 'analyze') {
    content = `<section class="analysis-block">
        <span class="analysis-label">核心立意</span>
        <blockquote class="thesis-quote">${esc(essay.thesis)}</blockquote>
      </section>
      <section class="analysis-block">
        <span class="analysis-label">行文脉络</span>
        <p class="analysis-hint">从每段首句看作者如何一步步推进。</p>
        <ol class="outline-list">${(essay.outline || []).map((line) => `<li>${esc(line)}</li>`).join('')}</ol>
      </section>
      <section class="analysis-block">
        <span class="analysis-label">金句摘抄</span>
        <div class="golden-list">${(essay.golden || []).map((line, index) => `<div class="golden-item"><p>${esc(line)}</p><button class="copy-btn" type="button" data-action="copy-golden" data-id="${esc(essay.id)}" data-index="${index}" aria-label="复制金句" title="复制金句">${icon('copy', 16)}</button></div>`).join('')}</div>
      </section>
      <section class="analysis-block">
        <span class="analysis-label">适用主题</span>
        <div class="tag-row">${(essay.themes || []).map((theme) => `<span class="keyword"># ${esc(theme)}</span>`).join('') || '<span class="muted">综合</span>'}</div>
        <p class="analysis-hint">带着这些主题回看原文，想一想还能换成哪些论据。</p>
      </section>`;
  } else {
    content = `<div class="prompt-box"><span class="analysis-label">申论练习题</span><p>${esc(essay.prompt)}</p></div>
      <textarea id="draftArea" class="draft-area" data-draft-key="${esc(draftKey)}" spellcheck="false" placeholder="在这里写下你的立意、分论点或一段开头…">${esc(draft)}</textarea>
      <div class="draft-bar">
        <span><b id="draftCount">${draftCount}</b> 字 · <span id="draftSaved">自动保存在本机</span></span>
        <button class="btn btn-primary btn-small" type="button" data-action="finish-draft" data-id="${esc(essay.id)}">${isRead(essay.id) ? '已完成' : '完成作答'}</button>
      </div>`;
  }
  const tabs = [
    { key: 'article', label: '原文' },
    { key: 'analyze', label: '拆解' },
    { key: 'practice', label: '练习' },
  ].map((item) => `<button class="reader-tab ${tab === item.key ? 'is-active' : ''}" type="button" data-action="reader-tab" data-tab="${item.key}">${item.label}</button>`).join('');
  return `<div class="overlay reader-overlay">
    <div class="overlay-scrim" data-action="close-reader"></div>
    <aside class="reader" role="dialog" aria-modal="true" aria-labelledby="readerTitle">
      <header class="reader-head">
        <button class="icon-btn" type="button" data-action="close-reader" aria-label="关闭精读" title="关闭">${icon('close', 20)}</button>
        <div class="reader-head-mid"><span class="tag">${esc(essay.section || '申论精读')}</span><span>${esc(essay.date)} · ${esc(essay.author || '人民日报')}</span></div>
        <div class="reader-head-actions">${favButton('essay', essay.id)}${readChip(essay.id, '标为已读', '已读')}</div>
      </header>
      <div class="reader-tabs" role="tablist">${tabs}</div>
      <div class="reader-scroll" id="readerScroll">
        <h1 id="readerTitle">${esc(essay.title)}</h1>
        <div class="reader-meta"><span>${esc(essay.source || '人民日报')}</span><span>${essay.wordCount || '—'} 字</span><span>约 ${essay.readingTime || 3} 分钟</span></div>
        ${content}
      </div>
    </aside>
  </div>`;
}

function openEssay(id, tab = 'article') {
  if (!essayById(id)) return;
  state.reader = id;
  state.readerTab = tab;
  render(true);
  requestAnimationFrame(() => document.getElementById('readerScroll')?.scrollTo(0, 0));
}

function copyTextFallback(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  area.remove();
  return ok;
}

async function copyText(text) {
  let ok = false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      ok = true;
    }
  } catch {
    ok = false;
  }
  if (!ok) ok = copyTextFallback(text);
  toast(ok ? '已复制金句' : '复制失败，可长按文字手动复制');
}

function shuffledOptions(correctText, distractors, seed) {
  const seen = new Set();
  const options = [correctText, ...distractors].filter((text) => {
    if (!text || seen.has(text)) return false;
    seen.add(text);
    return true;
  });
  let random = seed >>> 0;
  const rand = () => {
    random = (random * 1664525 + 1013904223) >>> 0;
    return random / 4294967296;
  };
  for (let i = options.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return { options, correct: options.indexOf(correctText) };
}

function buildQuiz(data) {
  const dateSeed = parseDate(data.date).year * 10000 + parseDate(data.date).month * 100 + parseDate(data.date).day;
  const questions = [];
  const idioms = data.idioms || [];
  if (idioms.length >= 2) {
    idioms.forEach((item, index) => {
      const distractors = idioms.filter((other) => other.id !== item.id).map((other) => other.meaning);
      const { options, correct } = shuffledOptions(item.meaning, distractors, dateSeed + index * 37);
      questions.push({
        id: `${data.date}:idiom:${item.id}`,
        type: 'idiom',
        prompt: `「${item.word}」的意思是？`,
        options,
        correct,
        explain: `${item.word}：${item.meaning}`,
      });
    });
  }
  const common = data.commonSense || [];
  if (common.length >= 2) {
    common.forEach((item, index) => {
      const distractors = common.filter((other) => other.id !== item.id).map((other) => other.point);
      const { options, correct } = shuffledOptions(item.point, distractors, dateSeed + 500 + index * 53);
      questions.push({
        id: `${data.date}:common:${item.id}`,
        type: 'common',
        prompt: `「${item.title}」的核心考点是？`,
        options,
        correct,
        explain: `${item.title}：${item.point}`,
      });
    });
  }
  return questions.slice(0, 8);
}

function startQuiz() {
  const questions = buildQuiz(state.data);
  if (!questions.length) {
    toast('今日暂无可用题目');
    return;
  }
  state.quiz = { questions, index: 0, selected: null, finished: false, results: {}, source: 'daily' };
  render(true);
}

async function startPracticeQuiz(bankKey) {
  if (!state.practice.data) await ensurePracticeBank();
  const pool = (state.practice.data?.questions || []).filter((question) => question.category === bankKey);
  if (!pool.length) {
    toast('这个题库暂时没有题目');
    return;
  }
  const limit = Math.min(10, pool.length);
  const picked = pool.length <= limit ? [...pool] : [...pool].sort(() => Math.random() - 0.5).slice(0, limit);
  state.quiz = {
    questions: picked.map((question) => ({ ...question, options: [...question.options] })),
    index: 0,
    selected: null,
    finished: false,
    results: {},
    source: 'practice',
    bank: bankKey,
  };
  render(true);
}

function answerQuiz(optionIndex) {
  const quiz = state.quiz;
  if (!quiz || quiz.selected !== null || quiz.finished) return;
  const question = quiz.questions[quiz.index];
  if (optionIndex < 0 || optionIndex >= question.options.length) return;
  quiz.selected = optionIndex;
  const gradable = Number.isInteger(question.correct);
  const correct = gradable && optionIndex === question.correct;
  quiz.results[question.id] = gradable ? (correct ? 1 : 0) : -1;
  if (quiz.source !== 'practice' && gradable) {
    const day = dayState(state.data.date, true);
    day.quiz ||= { correct: 0, total: 0 };
    day.quiz.total += 1;
    if (correct) day.quiz.correct += 1;
  }
  if (gradable && correct) {
    delete state.store.mistakes[question.id];
  } else if (gradable) {
    state.store.mistakes[question.id] = {
      date: state.data.date,
      prompt: question.prompt,
      correct: question.options[question.correct],
      chosen: question.options[optionIndex],
      explain: question.explain,
    };
  }
  saveStore();
  render(true);
}

function nextQuizQuestion() {
  const quiz = state.quiz;
  if (!quiz) return;
  if (quiz.index + 1 >= quiz.questions.length) {
    quiz.finished = true;
    quiz.selected = null;
  } else {
    quiz.index += 1;
    quiz.selected = null;
  }
  render(true);
}

function quizOverlay() {
  const quiz = state.quiz;
  if (!quiz) return '';
  const isPractice = quiz.source === 'practice';
  if (quiz.finished) {
    const gradable = quiz.questions.filter((q) => Number.isInteger(q.correct));
    const missing = quiz.questions.length - gradable.length;
    const wrong = gradable.filter((q) => quiz.results[q.id] === 0);
    const correctCount = gradable.filter((q) => quiz.results[q.id] === 1).length;
    const answeredCount = Object.keys(quiz.results).length;
    const score = gradable.length ? Math.round((correctCount / gradable.length) * 100) : null;
    const resultLine = missing
      ? `共 ${quiz.questions.length} 题，答对 ${correctCount} 题，已答 ${answeredCount} 题；其中 ${missing} 题答案暂缺，未计入正确率。`
      : `共 ${quiz.questions.length} 题，答对 ${correctCount} 题，已答 ${answeredCount} 题。`;
    return `<div class="overlay modal-overlay">
      <div class="overlay-scrim" data-action="quiz-close"></div>
      <section class="modal quiz-modal" role="dialog" aria-modal="true" aria-labelledby="quizTitle">
        <header class="modal-head"><div><span class="eyebrow">${isPractice ? 'PRACTICE RESULT' : 'DAILY QUIZ'}</span><h2 id="quizTitle">${isPractice ? '刷题结果' : '今日小测结果'}</h2></div><button class="icon-btn" type="button" data-action="quiz-close" aria-label="关闭">${icon('close', 20)}</button></header>
        <div class="quiz-result"><div class="score-ring" style="--p:${score ?? 0}"><strong>${score === null ? '—' : score}</strong><span>${score === null ? '' : '分'}</span></div><div><p>${resultLine}</p><p class="muted">${wrong.length ? '错题已自动收进“我的学习 · 错题本”。' : gradable.length ? isPractice ? '本轮全部答对，继续保持。' : '全部答对，今天的状态很不错。' : '本轮题目暂无参考答案，已记录你的作答。'}</p></div></div>
        ${wrong.length ? `<div class="wrong-list">${wrong.map((q) => `<div class="wrong-item"><b>${esc(q.prompt)}</b><p>正确答案：${esc(q.options[q.correct])}</p></div>`).join('')}</div>` : ''}
        <div class="modal-actions"><button class="btn btn-outline" type="button" data-action="quiz-retry">再测一次</button><button class="btn btn-primary" type="button" data-action="quiz-close">完成</button></div>
      </section>
    </div>`;
  }
  const question = quiz.questions[quiz.index];
  const gradable = Number.isInteger(question.correct);
  const typeLabel = PRACTICE_TYPE_LABELS[question.type] || '常识';
  const optionButtons = question.options.map((option, index) => {
    let cls = '';
    if (quiz.selected !== null) {
      if (gradable) {
        if (index === question.correct) cls = 'is-correct';
        else if (index === quiz.selected) cls = 'is-wrong';
        else cls = 'is-dim';
      } else if (index === quiz.selected) {
        cls = 'is-selected';
      }
    }
    return `<button class="quiz-option ${cls}" type="button" data-action="quiz-answer" data-index="${index}" ${quiz.selected !== null ? 'disabled' : ''}>
      <span class="option-letter">${String.fromCharCode(65 + index)}</span><span class="option-text">${esc(option)}</span>${gradable && quiz.selected !== null && index === question.correct ? icon('check', 18) : ''}
    </button>`;
  }).join('');
  let explanation = '';
  if (quiz.selected !== null) {
    if (!gradable) {
      explanation = `<div class="quiz-explain"><b>已作答</b><p>本题参考答案暂缺，已记录你的选择。</p></div>`;
    } else {
      const isCorrect = quiz.selected === question.correct;
      const detail = question.explain ? esc(question.explain).replace(/\n/g, '<br>') : `参考答案：${esc(question.options[question.correct])}`;
      explanation = `<div class="quiz-explain ${isCorrect ? 'is-correct' : ''}"><b>${isCorrect ? '回答正确' : '再记一遍'}</b><p>${detail}</p></div>`;
    }
  }
  return `<div class="overlay modal-overlay">
    <div class="overlay-scrim" data-action="quiz-close"></div>
    <section class="modal quiz-modal" role="dialog" aria-modal="true" aria-labelledby="quizTitle">
      <header class="modal-head"><div><span class="eyebrow">${isPractice ? 'PRACTICE' : 'DAILY QUIZ'} · ${typeLabel}</span><h2 id="quizTitle">第 ${quiz.index + 1} / ${quiz.questions.length} 题</h2></div><button class="icon-btn" type="button" data-action="quiz-close" aria-label="关闭">${icon('close', 20)}</button></header>
      <div class="quiz-progress"><i style="width:${Math.round(((quiz.index + (quiz.selected !== null ? 1 : 0)) / quiz.questions.length) * 100)}%"></i></div>
      <h3 class="quiz-question">${esc(question.prompt).replace(/\n/g, '<br>')}</h3>
      ${question.source ? `<p class="quiz-source">${icon('archive', 14)} ${esc(question.source)}</p>` : ''}
      <div class="quiz-options">${optionButtons}</div>
      ${explanation}
      <div class="modal-actions"><button class="btn btn-primary" type="button" data-action="quiz-next" ${quiz.selected === null ? 'disabled' : ''}>${quiz.index + 1 >= quiz.questions.length ? '查看结果' : '下一题'} ${icon('arrow', 16)}</button></div>
    </section>
  </div>`;
}

async function openVocab(type) {
  const isIdiom = type === 'idioms';
  state.vocab = { type, title: isIdiom ? '高频成语词库' : '高频实词词库', items: null, query: '', limit: 60, error: '' };
  render(true);
  try {
    const res = await fetch(apiUrl(`/api/banks/${type}`));
    if (!res.ok) throw new Error('词库加载失败');
    const data = await res.json();
    if (!state.vocab || state.vocab.type !== type) return;
    state.vocab.items = Array.isArray(data) ? data : [];
  } catch (error) {
    if (state.vocab && state.vocab.type === type) state.vocab.error = error.message || '词库加载失败';
  }
  if (state.vocab) render(true);
}

function vocabMatches(item, query) {
  if (!query) return true;
  const haystack = `${item.word || ''} ${item.meaning || ''} ${item.group || ''} ${(item.synonyms || []).join(' ')}`.toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((part) => haystack.includes(part));
}

function vocabItemHTML(item) {
  const isIdiom = item.kind === 'idiom';
  const details = `${item.example ? `<div class="example-box"><span>例句</span><p>${esc(item.example)}</p></div>` : ''}
    ${isIdiom ? `<div class="relation-grid">
      <div><span>近义</span><p>${item.synonyms?.length ? esc(item.synonyms.join(' / ')) : '—'}</p></div>
      <div><span>反义</span><p>${item.antonyms?.length ? esc(item.antonyms.join(' / ')) : '—'}</p></div>
    </div>` : ''}`;
  return `<article class="vocab-item">
    <div class="vocab-item-head"><div><h4>${esc(item.word)}</h4>${item.pinyin ? `<span class="pinyin">${esc(item.pinyin)}</span>` : ''}</div><div class="tag-row">${item.memorySource ? sourcePill('花生1000词', 'tag-muted') : ''}${item.pos ? sourcePill(item.pos) : ''}${item.group ? sourcePill(item.group, 'tag-muted') : ''}</div></div>
    <p class="vocab-meaning">${esc(item.meaning)}</p>
    ${details ? `<details class="topic-details"><summary><span>例句与辨析</span><small>点击展开 / 收起</small></summary><div class="vocab-details">${details}</div></details>` : ''}
  </article>`;
}

function renderVocabList() {
  const vocab = state.vocab;
  const listEl = document.getElementById('vocabList');
  if (!vocab || !listEl) return;
  const matches = (vocab.items || []).filter((item) => vocabMatches(item, vocab.query.trim()));
  const shown = matches.slice(0, vocab.limit);
  listEl.innerHTML = shown.length ? shown.map(vocabItemHTML).join('') : '<div class="empty-state">没有找到匹配词条，换个关键词试试。</div>';
  const count = document.getElementById('vocabCount');
  if (count) count.textContent = String(matches.length);
  const more = document.getElementById('vocabMore');
  if (more) more.hidden = matches.length <= shown.length;
}

function vocabOverlay() {
  const vocab = state.vocab;
  if (!vocab) return '';
  let body = '';
  if (vocab.error) {
    body = `<div class="empty-state">${esc(vocab.error)} <button class="text-btn" type="button" data-action="open-vocab" data-type="${esc(vocab.type)}">重新加载</button></div>`;
  } else if (!vocab.items) {
    body = '<div class="archive-loading">正在加载全部词条…</div>';
  } else {
    const matches = vocab.items.filter((item) => vocabMatches(item, vocab.query.trim()));
    const shown = matches.slice(0, vocab.limit);
    body = `<div class="vocab-toolbar">
        <label class="vocab-search">${icon('search', 17)}<input id="vocabSearch" type="search" placeholder="${vocab.type === 'idioms' ? '搜索成语、释义、近义词…' : '搜索实词、释义或词组…'}" value="${esc(vocab.query)}" autocomplete="off" /></label>
        <span class="vocab-count">共 <b id="vocabCount">${matches.length}</b> 条</span>
      </div>
      <p class="modal-note">词条已合并你提供的花生十三《高频1000词记忆版（黑白）》与四海词库，共 ${vocab.items.length} 条可检索内容。输入关键词即可筛选。</p>
      <div class="vocab-list" id="vocabList">${shown.length ? shown.map(vocabItemHTML).join('') : '<div class="empty-state">没有找到匹配词条，换个关键词试试。</div>'}</div>
      <div class="vocab-more-row"><button id="vocabMore" class="btn btn-outline btn-small" type="button" data-action="vocab-more" ${matches.length <= shown.length ? 'hidden' : ''}>显示更多词条</button></div>`;
  }
  return `<div class="overlay modal-overlay">
    <div class="overlay-scrim" data-action="close-vocab"></div>
    <section class="modal vocab-modal" role="dialog" aria-modal="true" aria-labelledby="vocabTitle">
      <header class="modal-head"><div><span class="eyebrow">VOCABULARY LIBRARY</span><h2 id="vocabTitle">${esc(vocab.title)}</h2></div><button class="icon-btn" type="button" data-action="close-vocab" aria-label="关闭">${icon('close', 20)}</button></header>
      ${body}
    </section>
  </div>`;
}

function archiveOverlay() {
  const archive = state.archive;
  return `<div class="overlay modal-overlay">
    <div class="overlay-scrim" data-action="close-archive"></div>
    <section class="modal archive-modal" role="dialog" aria-modal="true" aria-labelledby="archiveTitle">
      <header class="modal-head"><div><span class="eyebrow">ARCHIVE</span><h2 id="archiveTitle">往期日课</h2></div><button class="icon-btn" type="button" data-action="close-archive" aria-label="关闭">${icon('close', 20)}</button></header>
      <div class="archive-list">
        ${archive ? (archive.length ? archive.map((day) => `<button class="archive-item ${day.date === state.data.date ? 'is-active' : ''}" type="button" data-action="load-date" data-date="${day.date}">
          <span class="archive-date"><strong>${shortDate(day.date)}</strong><small>${day.weekday || ''} · 第 ${day.issueNo || '—'} 期</small></span>
          <span class="archive-counts">时政 ${day.stats?.currentAffairs || 0} · 申论 ${day.stats?.essays || 0}<i>${icon('arrow', 16)}</i></span>
        </button>`).join('') : '<div class="empty-state">还没有往期内容，明天再来看看。</div>') : '<div class="archive-loading">正在整理往期…</div>'}
      </div>
      <p class="modal-note">每天约 06:35 自动生成新一期。往期内容同样支持离线缓存后阅读。</p>
    </section>
  </div>`;
}

function statCard(label, value, suffix, note) {
  return `<div class="stat-card"><span class="stat-label">${label}</span><div class="stat-value">${value}${suffix ? `<small>${suffix}</small>` : ''}</div><span class="stat-note">${note}</span></div>`;
}

function weekStrip() {
  const cells = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const date = shiftDate(state.today, offset);
    const count = readCount(date);
    const { day } = parseDate(date);
    cells.push(`<div class="week-cell ${date === state.today ? 'is-today' : ''} ${count ? 'has-read' : ''}">
      <span class="week-name">${WEEK_SHORT[weekdayOf(date)]}</span>
      <span class="week-dot">${count || ''}</span>
      <span class="week-day">${day}</span>
    </div>`);
  }
  return `<div class="week-strip">${cells.join('')}<div class="week-caption"><span>最近 7 天</span><span>圆点内为当日已读项数</span></div></div>`;
}

function installContent() {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return '<div class="install-state">已作为独立应用运行。可从主屏幕图标直接打开，离线也能读最近内容。</div>';
  if (state.installPrompt) return '<div class="install-state">把公考日课装到平板主屏幕，像 App 一样打开。</div><button class="btn btn-primary btn-small" type="button" data-action="install">安装到平板</button>';
  const secure = window.isSecureContext;
  if (!secure) return '<div class="install-state">当前是局域网 HTTP 地址，可以正常学习；如需安装为平板应用并获得完整离线能力，请改用 HTTPS 地址打开。</div>';
  if (/iPad|iPhone|iPod/.test(navigator.userAgent)) return '<div class="install-state">在 Safari 中点“分享”按钮，选择“添加到主屏幕”，即可像 App 一样使用。</div>';
  return '<div class="install-state">在浏览器菜单中选择“安装应用”或“添加到主屏幕”，即可安装。</div>';
}

function favList() {
  const favs = Object.values(state.store.favs).sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
  if (!favs.length) return '<p class="muted">还没有收藏。读到喜欢的成语、常识或金句，点书签图标就会出现在这里。</p>';
  return `<div class="fav-list">${favs.map((fav) => `<div class="fav-item">
    <div><span class="tag tag-muted">${esc(fav.typeLabel || '收藏')}</span><p class="fav-title">${esc(fav.title)}</p><p class="fav-sub">${esc(fav.subtitle || '')}</p></div>
    <button class="icon-btn small" type="button" data-action="remove-fav" data-id="${esc(fav.id)}" aria-label="移除收藏" title="移除收藏">${icon('bookmarkFilled', 18)}</button>
  </div>`).join('')}</div>`;
}

function mistakeList() {
  const mistakes = Object.values(state.store.mistakes).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  if (!mistakes.length) return '<p class="muted">还没有错题。做一次今日小测，答错的题会自动收进来。</p>';
  return `<div class="mistake-list">${mistakes.slice(0, 5).map((item) => `<div class="mistake-item"><b>${esc(item.prompt)}</b><p>正确答案：${esc(item.correct)}</p><p class="muted">你选了：${esc(item.chosen)}</p></div>`).join('')}</div>
    ${mistakes.length > 5 ? `<p class="muted small">还有 ${mistakes.length - 5} 道错题已保存在本机。</p>` : ''}`;
}

function accountPanel() {
  if (!AUTH_CONFIG) return '';
  const auth = state.auth;
  if (auth.user) {
    const email = auth.user.email || '已登录账号';
    const initial = Array.from(email.trim())[0]?.toUpperCase() || '我';
    const status = auth.syncing || auth.busy
      ? '正在同步学习记录…'
      : auth.error
        ? `同步失败：${esc(auth.error)}`
        : auth.lastSyncAt
          ? `已同步 · ${esc(formatTime(auth.lastSyncAt))}`
          : '已登录，等待同步';
    return `<section class="panel account-panel" id="accountPanel">
      <div class="panel-head"><span class="eyebrow">ACCOUNT</span><h2>账号与云端同步</h2></div>
      <div class="account-current">
        <span class="account-avatar" aria-hidden="true">${esc(initial)}</span>
        <div><strong>${esc(email)}</strong><p>已读、收藏、作答和错题会自动保存到云端</p></div>
      </div>
      <p class="panel-copy auth-status" aria-live="polite">${status}</p>
      <div class="button-row">
        <button class="btn btn-outline btn-small" type="button" data-action="auth-sync" ${auth.syncing || auth.busy ? 'disabled' : ''}>${icon('refresh', 16)} 立即同步</button>
        <button class="btn btn-outline btn-small" type="button" data-action="auth-signout" ${auth.busy ? 'disabled' : ''}>退出登录</button>
      </div>
      <p class="auth-note">换设备时，用同一个邮箱和密码登录，就能接着之前的进度学习。</p>
    </section>`;
  }
  return `<section class="panel account-panel" id="accountPanel">
    <div class="panel-head"><span class="eyebrow">ACCOUNT</span><h2>登录同步学习记录</h2></div>
    <p class="panel-copy">登录后，已读、收藏、作答和错题会保存到云端。换一台设备登录同一账号，就能接着学。</p>
    <form id="authForm" class="auth-form" autocomplete="on">
      <label class="field-label" for="authEmail">邮箱</label>
      <input id="authEmail" class="field-input" type="email" name="email" autocomplete="email" placeholder="name@example.com" value="${esc(auth.email || '')}" required />
      <label class="field-label" for="authPassword">密码</label>
      <input id="authPassword" class="field-input" type="password" name="password" autocomplete="current-password" placeholder="至少 6 位" minlength="6" required />
      <div class="button-row">
        <button class="btn btn-primary btn-small" type="submit" ${auth.busy ? 'disabled' : ''}>${auth.busy ? '处理中…' : '登录'}</button>
        <button class="btn btn-outline btn-small" type="button" data-action="auth-signup" ${auth.busy ? 'disabled' : ''}>注册新账号</button>
      </div>
    </form>
    <p class="auth-note">第一次使用请点“注册新账号”。如果注册后提示验证邮箱，请按邮件完成验证再登录。</p>
    ${auth.error ? `<p class="auth-error" role="alert">${esc(auth.error)}</p>` : ''}
    ${auth.message ? `<p class="auth-message">${esc(auth.message)}</p>` : ''}
  </section>`;
}

function meView() {
  const stats = computeStats();
  const settings = state.store.settings;
  const examDate = settings.examDate || '';
  const countdown = examDate ? daysBetween(state.today, examDate) : null;
  return `<header class="page-head">
      <div><span class="eyebrow">MY STUDY</span><h1>我的学习</h1><p>把每天的“一点点”，攒成上岸的底气。</p></div>
      <span class="head-stamp" aria-hidden="true">我</span>
    </header>
    <div class="stat-grid">
      ${statCard('累计已读', stats.totalRead, '项', '所有日课')}
      ${statCard('连续学习', stats.streak, '天', stats.streak ? '保持住' : '从今天开始')}
      ${statCard('收藏', stats.favs, '条', '随时回看')}
      ${statCard('小测正确率', stats.accuracy === null ? '—' : stats.accuracy, stats.accuracy === null ? '' : '%', stats.total ? `共答 ${stats.total} 题` : '还没做过小测')}
    </div>
    ${accountPanel()}
    <section class="panel week-panel"><div class="panel-head"><span class="eyebrow">LAST 7 DAYS</span><h2>本周节奏</h2></div>${weekStrip()}</section>
    <div class="me-grid">
      <section class="panel setting-panel">
        <div class="panel-head"><span class="eyebrow">EXAM</span><h2>考试倒计时</h2></div>
        <label class="field-label" for="examDate">我的考试日期</label>
        <input id="examDate" class="field-input" type="date" value="${esc(examDate)}" />
        <div class="setting-foot">${countdown !== null ? (countdown >= 0 ? `<span>距离考试还有 <b>${countdown}</b> 天</span>` : '<span>这个日期已经过去了</span>') : '<span>设置后，首页会显示倒计时</span>'}${examDate ? '<button class="text-btn" type="button" data-action="clear-exam">清除</button>' : ''}</div>
      </section>
      <section class="panel setting-panel">
        <div class="panel-head"><span class="eyebrow">APPEARANCE</span><h2>阅读外观</h2></div>
        <div class="setting-row"><span>主题</span><div class="segmented">${THEMES.map((theme) => `<button class="${settings.theme === theme.key ? 'is-active' : ''}" type="button" data-action="set-theme" data-theme="${theme.key}">${theme.label}</button>`).join('')}</div></div>
        <div class="setting-row"><span>字号</span><div class="segmented">${FONTS.map((font) => `<button class="${settings.font === font.key ? 'is-active' : ''}" type="button" data-action="set-font" data-font="${font.key}">${font.label}</button>`).join('')}</div></div>
      </section>
      <section class="panel setting-panel">
        <div class="panel-head"><span class="eyebrow">SYNC & BACKUP</span><h2>更新与备份</h2></div>
        <p class="panel-copy">每天约 06:35、12:35、18:35 自动更新（云端定时触发）。学习进度和作答保存在当前设备，可导出备份。</p>
        <div class="button-row"><button class="btn btn-outline btn-small" type="button" data-action="refresh">${icon('refresh', 16)} 检查更新</button><button class="btn btn-outline btn-small" type="button" data-action="export">${icon('download', 16)} 导出备份</button><button class="btn btn-outline btn-small" type="button" data-action="import">${icon('upload', 16)} 导入备份</button></div>
      </section>
      <section class="panel setting-panel install-panel">
        <div class="panel-head"><span class="eyebrow">TABLET APP</span><h2>安装到平板</h2></div>
        ${installContent()}
        <p class="panel-copy">建议在 Wi-Fi 下打开一次今日内容，离线后也能读已缓存的一期。</p>
      </section>
    </div>
    <div class="me-grid">
      <section class="panel"><div class="panel-head"><span class="eyebrow">FAVORITES</span><h2>我的收藏</h2></div>${favList()}</section>
      <section class="panel"><div class="panel-head"><span class="eyebrow">MISTAKES</span><h2>错题本</h2>${Object.keys(state.store.mistakes).length ? '<button class="text-btn" type="button" data-action="clear-mistakes">清空</button>' : ''}</div>${mistakeList()}</section>
    </div>
    <section class="panel sources-panel">
      <div class="panel-head"><span class="eyebrow">SOURCES</span><h2>资料来源与说明</h2></div>
      <div class="source-links">
        <a href="${SOURCE_LINKS.gov}" target="_blank" rel="noopener noreferrer">中国政府网 · 最新政策 ${icon('external', 14)}</a>
        <a href="${SOURCE_LINKS.people}" target="_blank" rel="noopener noreferrer">人民网 · 人民日报重要言论库 ${icon('external', 14)}</a>
        <a href="${SOURCE_LINKS.sihai}" target="_blank" rel="noopener noreferrer">四海公考官网 ${icon('external', 14)}</a>
        <a href="${SOURCE_LINKS.sihaiApp}" target="_blank" rel="noopener noreferrer">四海公考 APP 下载 ${icon('external', 14)}</a>
        <a href="${SOURCE_LINKS.idiomRepo}" target="_blank" rel="noopener noreferrer">公开词表补充来源（开源） ${icon('external', 14)}</a>
      </div>
      <p class="panel-copy">公考日课是个人学习工具，与四海公考、粉笔、飞扬申论课堂均无隶属关系。你提供的花生十三《高频1000词记忆版（黑白）》、四海 PDF、政治理论与申论规范词资料、《2027飞扬申论案例图谱》及 6 套陕西省考行测 PDF 已整理为学习内容，仅用于个人学习，请勿二次传播或商用。刷题题目仅收录成语、实词、时政、常识四类，答案与解析未完整收录；应用不会主动抓取付费课程。时政、申论及 2026 年度时政资料来自公开权威来源，版权归原作者及媒体所有。</p>
      <div class="sources-foot"><span>公考日课 v${VERSION} · 本机学习数据</span><button class="text-btn danger" type="button" data-action="clear-progress">清除本机学习记录</button></div>
    </section>`;
}

function mainContent() {
  if (state.route.name === 'xingce') return xingceView();
  if (state.route.name === 'shenlun') return shenlunView();
  if (state.route.name === 'practice') return practiceView();
  if (state.route.name === 'me') return meView();
  return todayView();
}

function bootErrorView() {
  return `<div class="boot-screen error-screen">
    <div class="boot-mark">公</div>
    <div class="boot-title">公考日课</div>
    <p class="boot-error">${esc(state.bootError || '正在准备今日内容…')}</p>
    <button class="btn btn-primary" type="button" data-action="retry-boot">${icon('refresh', 17)} 重新连接</button>
    <p class="boot-hint">首次启动需要联网生成当期内容；生成后可离线阅读。</p>
  </div>`;
}

function render(preserveScroll = false) {
  const app = document.getElementById('app');
  if (!app) return;
  const scrollY = window.scrollY;
  const readerScrollTop = document.getElementById('readerScroll')?.scrollTop || 0;
  if (!state.data) {
    app.innerHTML = bootErrorView();
    document.body.classList.remove('no-scroll');
    return;
  }
  app.innerHTML = layout(mainContent());
  document.body.classList.toggle('no-scroll', Boolean(state.reader || state.quiz || state.archiveOpen || state.vocab));
  if (preserveScroll && state.reader) {
    const readerScroll = document.getElementById('readerScroll');
    if (readerScroll) readerScroll.scrollTop = readerScrollTop;
  }
  if (preserveScroll) {
    requestAnimationFrame(() => window.scrollTo(0, scrollY));
  }
}

function toggleRead(id) {
  const day = dayState(state.data.date, true);
  if (day.read[id]) delete day.read[id];
  else day.read[id] = true;
  saveStore();
  render(true);
}

function favouriteTitle(type, item) {
  if (type === 'affair') return { typeLabel: '时政', title: item.title, subtitle: `${item.source} · ${item.date}` };
  if (type === 'idiom') return { typeLabel: '成语', title: item.word, subtitle: item.meaning };
  if (type === 'word') return { typeLabel: '实词', title: item.word, subtitle: item.meaning };
  if (type === 'common') return { typeLabel: '常识', title: item.title, subtitle: item.point };
  return { typeLabel: '申论', title: item.title, subtitle: `${item.section} · ${item.date}` };
}

function toggleFav(type, id) {
  if (state.store.favs[id]) {
    delete state.store.favs[id];
    saveStore();
    render(true);
    toast('已取消收藏');
    return;
  }
  let item;
  if (type === 'affair') item = (state.data.currentAffairs || []).find((x) => x.id === id);
  else if (type === 'idiom') item = (state.data.idioms || []).find((x) => x.id === id);
  else if (type === 'word') item = (state.data.words || []).find((x) => x.id === id);
  else if (type === 'common') item = (state.data.commonSense || []).find((x) => x.id === id);
  else item = essayById(id);
  if (!item) return;
  state.store.favs[id] = {
    id, type, ...favouriteTitle(type, item), date: state.data.date, savedAt: new Date().toISOString(),
  };
  saveStore();
  render(true);
  toast('已加入收藏');
}

async function openArchive() {
  state.archiveOpen = true;
  render(true);
  if (state.archive) return;
  try {
    const res = await fetch(apiUrl('/api/archive', { fresh: true }));
    if (!res.ok) throw new Error('往期列表加载失败');
    const payload = await res.json();
    if (payload.ok === false) throw new Error(payload.error || '往期列表加载失败');
    state.archive = payload.days || [];
    if (state.archiveOpen) render(true);
  } catch (error) {
    state.archiveOpen = false;
    render(true);
    toast(error.message || '往期列表加载失败');
  }
}

async function loadIssue(date) {
  try {
    const res = await fetch(apiUrl(`/api/days/${date}`));
    if (!res.ok) throw new Error('这一期内容暂时无法加载');
    const issue = await res.json();
    if (!issue || issue.ok === false) throw new Error(issue?.error || '这一期内容暂时无法加载');
    state.data = issue;
    state.viewDate = date;
    state.archiveOpen = false;
    state.reader = null;
    state.quiz = null;
    state.openDetails.clear();
    if (location.hash !== '#/today') {
      location.hash = '#/today';
    } else {
      render(false);
      window.scrollTo(0, 0);
    }
    toast(`已切换到 ${shortDate(date)}`);
  } catch (error) {
    toast(error.message || '加载失败');
  }
}

async function fetchLatest() {
  const res = await fetch(apiUrl('/api/today', { fresh: true }));
  const issue = await res.json();
  if (!res.ok || !issue || issue.ok === false) {
    const error = new Error(issue?.error || '今天的内容还没有生成，请稍后再试。');
    error.code = 'NO_ISSUE';
    throw error;
  }
  return issue;
}

async function goToday() {
  try {
    const issue = await fetchLatest();
    state.latestData = issue;
    state.data = issue;
    state.viewDate = issue.date;
    state.archiveOpen = false;
    state.reader = null;
    state.quiz = null;
    state.openDetails.clear();
    if (location.hash !== '#/today') location.hash = '#/today';
    else { render(false); window.scrollTo(0, 0); }
  } catch (error) {
    toast(error.message || '暂时无法回到今日');
  }
}

async function refreshContent({ silent = false } = {}) {
  if (state.busy) return;
  const wasViewingLatest = state.data.date === state.latestData?.date;
  state.busy = true;
  render(true);
  try {
    if (STATIC_MODE) {
      const issue = await fetchLatest();
      const changed =
        !state.latestData ||
        issue.updatedAt !== state.latestData.updatedAt ||
        issue.date !== state.latestData.date;
      state.latestData = issue;
      if (wasViewingLatest || changed) {
        state.data = issue;
        state.viewDate = issue.date;
      }
      state.archive = null;
      if (!silent) {
        toast(
          changed
            ? `已更新到最新一期（${shortDate(issue.date)}）`
            : '当前已是最新一期，云端每天约 06:35、12:35、18:35 自动更新',
        );
      }
      return;
    }
    const res = await fetch('/api/refresh', { method: 'POST' });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || payload.ok === false) throw new Error(payload.error || '更新失败，请稍后再试。');
    if (payload.issue) {
      state.latestData = payload.issue;
      if (wasViewingLatest) {
        state.data = payload.issue;
        state.viewDate = payload.issue.date;
      }
      fetch('/api/today').catch(() => {});
    }
    state.archive = null;
    if (!silent) toast('内容已是最新');
  } catch (error) {
    if (!silent) {
      const message = /fetch|network|Failed/i.test(error.message || '') ? '无法连接更新服务，请检查网络。' : error.message;
      toast(message || '更新失败');
    }
  } finally {
    state.busy = false;
    if (state.data) render(true);
  }
}

function exportData() {
  const payload = { app: 'gongkao-daily', version: 1, exportedAt: new Date().toISOString(), data: state.store };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `gongkao-daily-backup-${state.today}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast('备份已导出');
}

async function importData(file) {
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const incoming = parsed?.data || parsed;
    if (!incoming || typeof incoming !== 'object' || !incoming.days || typeof incoming.days !== 'object') {
      throw new Error('备份文件格式不正确');
    }
    if (!window.confirm('导入会覆盖本机当前的学习进度，确定继续吗？')) return;
    const base = defaultStore();
    state.store = {
      ...base,
      ...incoming,
      days: incoming.days || {},
      favs: incoming.favs || {},
      drafts: incoming.drafts || {},
      mistakes: incoming.mistakes || {},
      settings: { ...base.settings, ...(incoming.settings || {}) },
    };
    applyPreferences();
    saveStore();
    render(false);
    toast('备份已导入');
  } catch (error) {
    toast(error.message || '导入失败');
  } finally {
    const input = document.getElementById('importFile');
    if (input) input.value = '';
  }
}

function clearProgress() {
  const loggedIn = Boolean(AUTH_CONFIG && state.auth.session);
  const message = loggedIn
    ? '确定清除学习进度、收藏、作答和错题吗？这会同时清除云端记录，其他设备也会被清空。此操作不可撤销。'
    : '确定清除本机的学习进度、收藏、作答和错题吗？此操作不可撤销。';
  if (!window.confirm(message)) return;
  const settings = { ...state.store.settings };
  state.store = { ...defaultStore(), settings };
  saveStore();
  render(true);
  toast(loggedIn ? '已清除学习记录，正在同步云端' : '已清除本机学习记录');
}

function installApp() {
  if (!state.installPrompt) {
    toast('请使用浏览器菜单中的“安装应用 / 添加到主屏幕”。');
    return;
  }
  const prompt = state.installPrompt;
  prompt.prompt();
  prompt.userChoice?.then((choice) => {
    state.installPrompt = null;
    if (choice.outcome === 'accepted') toast('已安装到平板');
    render(true);
  }).catch(() => {});
}

async function handleClick(event) {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const action = target.dataset.action;
  if (target.tagName === 'A' && action !== 'go-today') return;
  switch (action) {
    case 'go-today':
      event.preventDefault();
      await goToday();
      break;
    case 'set-xctab':
      if (state.route.name === 'xingce') {
        const key = target.dataset.tab;
        if (state.route.xc !== key) location.hash = `#/xingce/${key}`;
      }
      break;
    case 'set-sltab':
      if (state.route.name === 'shenlun') {
        const tab = target.dataset.tab;
        location.hash = tab === 'topics' ? '#/shenlun/topics' : tab === 'cases' ? '#/shenlun/cases' : tab === 'normative' ? '#/shenlun/normative' : '#/shenlun';
      }
      break;
    case 'set-annual-month':
      state.annualMonth = Number(target.dataset.month) || 0;
      render(true);
      break;
    case 'reload-library':
      await fetchLibrary(true);
      render(true);
      if (!state.library) toast('专题资料仍然无法加载，请检查网络。');
      break;
    case 'open-vocab':
      await openVocab(target.dataset.type);
      break;
    case 'close-vocab':
      state.vocab = null;
      render(true);
      break;
    case 'vocab-more':
      if (state.vocab) {
        state.vocab.limit += 60;
        renderVocabList();
      }
      break;
    case 'toggle-read':
      toggleRead(target.dataset.id);
      break;
    case 'toggle-fav':
      toggleFav(target.dataset.type, target.dataset.id);
      break;
    case 'open-reader':
      openEssay(target.dataset.id, 'article');
      break;
    case 'close-reader':
      state.reader = null;
      state.readerTab = 'article';
      render(true);
      break;
    case 'reader-tab':
      state.readerTab = target.dataset.tab;
      render(true);
      requestAnimationFrame(() => document.getElementById('readerScroll')?.scrollTo(0, 0));
      break;
    case 'copy-golden': {
      const essay = essayById(target.dataset.id);
      const line = essay?.golden?.[Number(target.dataset.index)];
      if (line) await copyText(line);
      break;
    }
    case 'finish-draft': {
      const day = dayState(state.data.date, true);
      if (!day.read[target.dataset.id]) day.read[target.dataset.id] = true;
      saveStore();
      render(true);
      toast('作答已保存，文章已标记为已读');
      break;
    }
    case 'open-quiz':
      startQuiz();
      break;
    case 'start-practice':
      await startPracticeQuiz(target.dataset.bank);
      break;
    case 'retry-practice-bank':
      await ensurePracticeBank(true);
      break;
    case 'quiz-answer':
      answerQuiz(Number(target.dataset.index));
      break;
    case 'quiz-next':
      nextQuizQuestion();
      break;
    case 'quiz-close':
      state.quiz = null;
      render(true);
      break;
    case 'quiz-retry':
      {
        const practiceBank = state.quiz?.source === 'practice' ? state.quiz.bank : null;
        state.quiz = null;
        if (practiceBank) await startPracticeQuiz(practiceBank);
        else startQuiz();
      }
      break;
    case 'open-archive':
      await openArchive();
      break;
    case 'close-archive':
      state.archiveOpen = false;
      render(true);
      break;
    case 'load-date':
      await loadIssue(target.dataset.date);
      break;
    case 'refresh':
      await refreshContent();
      break;
    case 'retry-boot':
      state.bootError = '正在重新连接…';
      render(false);
      await initialLoad();
      break;
    case 'set-theme':
      state.store.settings.theme = target.dataset.theme;
      applyPreferences();
      saveStore();
      render(true);
      break;
    case 'set-font':
      state.store.settings.font = target.dataset.font;
      applyPreferences();
      saveStore();
      render(true);
      break;
    case 'install':
      installApp();
      break;
    case 'export':
      exportData();
      break;
    case 'import':
      document.getElementById('importFile')?.click();
      break;
    case 'remove-fav':
      delete state.store.favs[target.dataset.id];
      saveStore();
      render(true);
      toast('已移除收藏');
      break;
    case 'clear-mistakes':
      if (window.confirm('确定清空错题本吗？')) {
        state.store.mistakes = {};
        saveStore();
        render(true);
        toast('错题本已清空');
      }
      break;
    case 'clear-exam':
      state.store.settings.examDate = '';
      saveStore();
      render(true);
      break;
    case 'clear-progress':
      clearProgress();
      break;
    case 'open-account':
      if (state.route.name !== 'me') location.hash = '#/me';
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    case 'auth-signup':
      await signUpWithEmail();
      break;
    case 'auth-sync':
      await syncAccountNow();
      break;
    case 'auth-signout':
      await signOutAccount();
      break;
    default:
      break;
  }
}

function handleInput(event) {
  const target = event.target;
  if (target.id === 'vocabSearch') {
    if (state.vocab) {
      state.vocab.query = target.value;
      state.vocab.limit = 60;
      renderVocabList();
    }
    return;
  }
  if (target.id === 'draftArea') {
    const key = target.dataset.draftKey;
    state.store.drafts[key] = target.value;
    saveStore();
    const count = document.getElementById('draftCount');
    if (count) count.textContent = String(Array.from(target.value.replace(/\s/g, '')).length);
    const saved = document.getElementById('draftSaved');
    if (saved) saved.textContent = '已自动保存';
  }
}

function handleChange(event) {
  const target = event.target;
  if (target.id === 'examDate') {
    const value = /^\d{4}-\d{2}-\d{2}$/.test(target.value) ? target.value : '';
    state.store.settings.examDate = value;
    saveStore();
    render(true);
    toast(value ? '考试日期已保存' : '已清除考试日期');
  }
  if (target.id === 'importFile') {
    importData(target.files?.[0]);
  }
}

function handleDetails(event) {
  const details = event.target.closest?.('details[data-detail-id]');
  if (!details) return;
  const id = details.dataset.detailId;
  if (details.open) state.openDetails.add(id);
  else state.openDetails.delete(id);
}

function handleKeydown(event) {
  if (event.key !== 'Escape') return;
  if (state.reader) {
    state.reader = null;
    state.readerTab = 'article';
    render(true);
  } else if (state.quiz) {
    state.quiz = null;
    render(true);
  } else if (state.archiveOpen) {
    state.archiveOpen = false;
    render(true);
  } else if (state.vocab) {
    state.vocab = null;
    render(true);
  }
}

async function initialLoad() {
  state.today = todayShanghai();
  const libraryPromise = fetchLibrary();
  try {
    const issue = await fetchLatest();
    state.data = issue;
    state.latestData = issue;
    state.viewDate = issue.date;
    await libraryPromise;
    state.bootError = '';
    state.booted = true;
    applyPreferences();
    render(false);
    if (issue.date < state.today && state.online) {
      setTimeout(() => refreshContent({ silent: true }), 1200);
    }
  } catch (error) {
    state.bootError = error.message || '加载失败，请稍后重试。';
    render(false);
  }
}

function bindEvents() {
  document.addEventListener('click', handleClick);
  document.addEventListener('submit', handleAuthSubmit);
  document.addEventListener('input', handleInput);
  document.addEventListener('change', handleChange);
  document.addEventListener('toggle', handleDetails, true);
  document.addEventListener('keydown', handleKeydown);
  window.addEventListener('hashchange', () => {
    state.route = parseHash();
    state.reader = null;
    state.quiz = null;
    state.archiveOpen = false;
    state.vocab = null;
    state.openDetails.clear();
    render(false);
    window.scrollTo(0, 0);
    if (state.route.name === 'practice') ensurePracticeBank();
  });
  window.addEventListener('online', () => {
    state.online = true;
    render(true);
    if (state.data && state.data.date < state.today) refreshContent({ silent: true });
    if (AUTH_CONFIG && state.auth.session) {
      pullCloudProgress()
        .then((result) => {
          if (result.changed && state.booted) render(true);
        })
        .catch(() => {});
    }
  });
  window.addEventListener('offline', () => {
    state.online = false;
    render(true);
  });
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    state.installPrompt = event;
    if (state.booted) render(true);
  });
  window.addEventListener('appinstalled', () => {
    state.installPrompt = null;
    render(true);
    toast('公考日课已安装到平板');
  });
}

async function boot() {
  state.store = loadStore();
  state.today = todayShanghai();
  state.online = navigator.onLine;
  state.route = parseHash();
  if (AUTH_CONFIG) {
    const stored = readStoredAuthSession();
    if (stored) {
      state.auth.session = stored;
      state.auth.user = stored.user;
    }
  }
  if (!location.hash) history.replaceState(null, '', '#/today');
  applyPreferences();
  bindEvents();
  if (!STATIC_MODE && 'serviceWorker' in navigator) {
    try {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    } catch {
      // 离线单文件通过 file:// 打开时没有 Service Worker，不影响核心功能。
    }
  }
  await initialLoad();
  if (state.route.name === 'practice') ensurePracticeBank();
  if (AUTH_CONFIG) initializeAuth();
}

boot();
