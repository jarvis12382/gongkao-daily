// 生成单文件离线版，供安卓 APK 的 assets 使用，也可直接在平板浏览器打开。
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const BANKS = path.join(ROOT, 'data', 'banks');
const OUT = path.join(ROOT, 'dist', 'gongkao-daily-offline.html');
const ANDROID_ASSET = path.join(ROOT, 'android', 'assets', 'index.html');
const readJson = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));

const files = (await fs.readdir(path.join(ROOT, 'data', 'days')))
  .filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name))
  .sort();
if (!files.length) throw new Error('data/days 下没有可用的一期内容');
const today = await readJson(path.join(ROOT, 'data', 'days', files.at(-1)));
const [annual, topics, lecture, cases, idioms, words, commonSense, questions, politics, normative] = await Promise.all([
  readJson(path.join(BANKS, 'annual.json')),
  readJson(path.join(BANKS, 'topics.json')),
  readJson(path.join(BANKS, 'lecture.json')),
  readJson(path.join(BANKS, 'cases.json')),
  readJson(path.join(BANKS, 'idioms.json')),
  readJson(path.join(BANKS, 'words.json')),
  readJson(path.join(BANKS, 'common-sense.json')),
  readJson(path.join(BANKS, 'questions.json')),
  readJson(path.join(BANKS, 'politics.json')),
  readJson(path.join(BANKS, 'normative.json')),
]);
const library = {
  annual,
  topics,
  lecture,
  cases,
  politics,
  normative,
  counts: { idioms: idioms.length, words: words.length, commonSense: commonSense.length, politics: politics.documents.length, normative: normative.items.length, cases: cases.chapters.reduce((sum, chapter) => sum + chapter.sections.reduce((sectionSum, section) => sectionSum + section.cases.length, 0), 0) },
};
const embedded = {
  today,
  library,
  banks: { idioms, words, 'common-sense': commonSense, questions, politics, normative },
};
const dataScript = `<script>
window.__GK_OFFLINE__ = ${JSON.stringify(embedded).replace(/</g, '\\u003c')};
(function () {
  const data = window.__GK_OFFLINE__;
  const json = (value, status = 200) => Promise.resolve(new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json; charset=utf-8' } }));
  const pathOf = (input) => {
    const raw = typeof input === 'string' ? input : (input && input.url) || '';
    const apiAt = raw.indexOf('/api/');
    if (apiAt >= 0) return raw.slice(apiAt);
    try { const url = new URL(raw, location.href); return url.pathname + url.search; } catch { return raw; }
  };
  window.fetch = function (input, init) {
    const p = pathOf(input);
    const method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (p.startsWith('/api/today')) return json(data.today);
    if (p.startsWith('/api/library')) return json(data.library);
    if (p.startsWith('/api/archive')) return json({ ok: true, today: data.today.date, days: [{ date: data.today.date, weekday: data.today.weekday, issueNo: data.today.issueNo, updatedAt: data.today.updatedAt, stats: data.today.stats }] });
    if (p.startsWith('/api/refresh')) return json({ ok: true, issue: data.today });
    if (p.startsWith('/api/health')) return json({ ok: true, today: data.today.date, latestDate: data.today.date, days: 1 });
    if (p.startsWith('/api/days/')) {
      const date = p.split('/').pop().split('?')[0];
      return date === data.today.date ? json(data.today) : json({ ok: false, error: '离线版仅包含本期内容。' }, 404);
    }
    if (p.startsWith('/api/banks/')) {
      const name = p.split('/').pop().split('?')[0];
      return data.banks[name] ? json(data.banks[name]) : json({ ok: false, error: '离线包未包含该词库。' }, 404);
    }
    return Promise.reject(new Error('离线模式下无法访问：' + p));
  };
})();
</script>`;

let html = await fs.readFile(path.join(PUB, 'index.html'), 'utf8');
const css = await fs.readFile(path.join(PUB, 'styles.css'), 'utf8');
let app = await fs.readFile(path.join(PUB, 'app.js'), 'utf8');
app = app.replace("navigator.serviceWorker.register('/sw.js').catch(() => {});", "try { navigator.serviceWorker.register('/sw.js').catch(() => {}); } catch {}");
html = html
  .replace(/\s*<link rel="manifest"[^>]*>/i, '')
  .replace(/\s*<link rel="icon"[^>]*>/i, '')
  .replace(/\s*<link rel="apple-touch-icon"[^>]*>/i, '')
  .replace(/\s*<script src="auth-config\.js"><\/script>/i, '')
  .replace(/\s*<link rel="stylesheet"[^>]*>/i, () => `\n    <style>\n${css}\n    </style>`)
  .replace(/\s*<script type="module" src="\/app\.js"><\/script>/i, () => `\n    ${dataScript}`);
html = html.replace(/<\/body>/i, () => `\n    <script>\n${app}\n    </script>\n  </body>`);

await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, html, 'utf8');
await fs.mkdir(path.dirname(ANDROID_ASSET), { recursive: true });
await fs.writeFile(ANDROID_ASSET, html, 'utf8');
console.log(`离线单文件已生成：${OUT} (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB)`);
