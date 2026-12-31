// 生成可直接部署到 GitHub Pages 等静态托管的云端版。
// 云端每天由 GitHub Actions 运行 update.mjs，再重新生成本目录并发布。
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist', 'site');
const PUBLIC_DIR = path.join(ROOT, 'public');
const BANKS_DIR = path.join(ROOT, 'data', 'banks');
const DAYS_DIR = path.join(ROOT, 'data', 'days');
const BANK_FILES = {
  idioms: 'idioms.json',
  words: 'words.json',
  'common-sense': 'common-sense.json',
  lecture: 'lecture.json',
  annual: 'annual.json',
  topics: 'topics.json',
  cases: 'cases.json',
  questions: 'questions.json',
  politics: 'politics.json',
  normative: 'normative.json',
};
const readJson = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));

await fs.rm(OUT, { recursive: true, force: true });
await fs.mkdir(OUT, { recursive: true });
await fs.cp(PUBLIC_DIR, OUT, {
  recursive: true,
  filter: (source) => {
    const name = path.basename(source);
    return name !== 'downloads' && name !== 'sw.js';
  },
});

const indexPath = path.join(OUT, 'index.html');
let index = await fs.readFile(indexPath, 'utf8');
index = index
  .replace(/href="\/(?=[^"]*(?:\.css|\.png|\.webmanifest))/g, 'href="./')
  .replace(/src="\/(?=app\.js)/g, 'src="./')
  .replace('</head>', '    <script>window.__GK_STATIC__ = true;</script>\n  </head>');
await fs.writeFile(indexPath, index, 'utf8');

const manifestPath = path.join(OUT, 'manifest.webmanifest');
const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
manifest.start_url = './#/today';
manifest.scope = './';
manifest.icons = manifest.icons.map((item) => ({ ...item, src: item.src.replace(/^\/+/, './') }));
manifest.shortcuts = manifest.shortcuts.map((item) => ({
  ...item,
  url: item.url.replace(/^\//, './'),
  icons: item.icons.map((icon) => ({ ...icon, src: icon.src.replace(/^\/+/, './') })),
}));
await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
await fs.writeFile(path.join(OUT, '.nojekyll'), '', 'utf8');

const bankEntries = await Promise.all(
  Object.entries(BANK_FILES).map(async ([name, file]) => [name, await readJson(path.join(BANKS_DIR, file))]),
);
const banks = Object.fromEntries(bankEntries);
await fs.mkdir(path.join(OUT, 'api', 'banks'), { recursive: true });
for (const [name, data] of bankEntries) {
  await fs.writeFile(path.join(OUT, 'api', 'banks', `${name}.json`), JSON.stringify(data), 'utf8');
}

const cases = banks.cases;
const library = {
  annual: banks.annual,
  topics: banks.topics,
  lecture: banks.lecture,
  cases,
  politics: banks.politics,
  normative: banks.normative,
  counts: {
    idioms: banks.idioms.length,
    words: banks.words.length,
    commonSense: banks['common-sense'].length,
    politics: banks.politics.documents.length,
    normative: banks.normative.items.length,
    cases:
      cases?.chapters?.reduce(
        (sum, chapter) => sum + chapter.sections.reduce((sectionSum, section) => sectionSum + section.cases.length, 0),
        0,
      ) || 0,
  },
};
await fs.writeFile(path.join(OUT, 'api', 'library.json'), JSON.stringify(library), 'utf8');

const dayFiles = (await fs.readdir(DAYS_DIR))
  .filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name))
  .sort()
  .reverse();
const days = [];
for (const file of dayFiles) {
  const issue = await readJson(path.join(DAYS_DIR, file));
  days.push({
    date: issue.date,
    weekday: issue.weekday,
    issueNo: issue.issueNo,
    updatedAt: issue.updatedAt,
    stats: issue.stats,
  });
}
const latest = dayFiles.length ? await readJson(path.join(DAYS_DIR, dayFiles[0])) : null;
if (!latest) throw new Error('data/days 下没有可用内容');
await fs.mkdir(path.join(OUT, 'api', 'days'), { recursive: true });
for (const file of dayFiles) {
  await fs.copyFile(path.join(DAYS_DIR, file), path.join(OUT, 'api', 'days', file));
}
await fs.writeFile(path.join(OUT, 'api', 'today.json'), JSON.stringify(latest), 'utf8');
await fs.writeFile(
  path.join(OUT, 'api', 'archive.json'),
  JSON.stringify({ ok: true, today: latest.date, days: days.slice(0, 120) }),
  'utf8',
);

console.log(
  `云端静态站已生成：${OUT}（今天 ${latest.date}，最近更新 ${latest.updatedAt}，往期 ${days.length} 期）`,
);
