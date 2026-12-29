// 生成旧版公开词库备份；当前每日使用的 idioms.json / common-sense.json 已合并四海 PDF 内容。
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BANKS = path.join(ROOT, 'data', 'banks');
const PROXY = 'https://ghproxy.net/https://raw.githubusercontent.com/';
const IDIOM_SOURCE = PROXY + 'daiwd233/GongKaoLearn/main/cy_words.js';
const FALLBACK = 'https://raw.githubusercontent.com/daiwd233/GongKaoLearn/main/cy_words.js';

async function fetchText(url) {
  let lastError;
  for (const target of [url, FALLBACK]) {
    try {
      const res = await fetch(target, {
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; GongkaoDaily/1.0)' },
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function splitTags(value) {
  return String(value || '')
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

await fs.mkdir(BANKS, { recursive: true });

const source = await fetchText(IDIOM_SOURCE);
const match = source.match(/const\s+WORDS_DATA_CY\s*=\s*(\[[\s\S]*?\]);?\s*$/);
if (!match) throw new Error('无法解析成语源文件结构');
const rawIdioms = JSON.parse(match[1]);
const idioms = rawIdioms
  .map((item, index) => ({
    id: `cy${String(index + 1).padStart(3, '0')}`,
    word: String(item.en || '').replace(/[\u200b-\u200d\ufeff]/g, '').trim(),
    pinyin: String(item.pinyin || '').trim(),
    meaning: String(item.cn || '').replace(/[\u200b-\u200d\ufeff]/g, '').trim(),
    pos: String(item.pos || '').trim(),
    example: String(item.example || '').replace(/[\u200b-\u200d\ufeff]/g, '').trim(),
    synonyms: splitTags(item.synonyms),
    antonyms: splitTags(item.antonyms),
  }))
  .filter((item) => item.word && item.meaning);

const rawCommon = JSON.parse(
  await fs.readFile(path.join(ROOT, 'scripts', 'seed-common-sense.json'), 'utf8'),
);
const commonSense = rawCommon.map(([category, title, point, trap], index) => ({
  id: `cs${String(index + 1).padStart(3, '0')}`,
  category,
  title,
  point,
  trap,
}));

await fs.writeFile(path.join(BANKS, 'legacy-idioms.json'), JSON.stringify(idioms, null, 2));
await fs.writeFile(
  path.join(BANKS, 'legacy-common-sense.json'),
  JSON.stringify(commonSense, null, 2),
);

console.log(`成语词库：${idioms.length} 条`);
console.log(`常识词库：${commonSense.length} 条`);
