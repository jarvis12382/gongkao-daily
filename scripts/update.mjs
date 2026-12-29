#!/usr/bin/env node
// 每日内容生成器：公开来源抓取 + 本地题库轮换。零第三方依赖。
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const DAYS_DIR = path.join(DATA_DIR, 'days');
const BANKS_DIR = path.join(DATA_DIR, 'banks');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const LOCK_FILE = path.join(DATA_DIR, '.update.lock');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';
const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
const ESSAY_SECTIONS = [
  {
    name: '人民时评',
    url: 'http://opinion.people.com.cn/GB/8213/49160/49219/index.html',
  },
  {
    name: '评论员观察',
    url: 'http://opinion.people.com.cn/GB/8213/49160/457597/index.html',
  },
  {
    name: '人民论坛',
    url: 'http://opinion.people.com.cn/GB/8213/49160/49220/index.html',
  },
  {
    name: '金台随笔',
    url: 'http://opinion.people.com.cn/GB/8213/49160/461967/index.html',
  },
];
const POLICY_FEED = 'https://www.gov.cn/zhengce/zuixin/ZUIXINZHENGCE.json';
const ROTATION_BASE = '2026-12-29';

const TOPIC_TERMS = [
  '高质量发展', '中国式现代化', '新质生产力', '全过程人民民主', '共同富裕',
  '乡村振兴', '基层治理', '社会治理', '民生', '就业', '教育', '科技', '创新',
  '人才', '文化', '文化自信', '生态', '绿色', '低碳', '改革', '开放', '法治',
  '安全', '消费', '内需', '投资', '农业', '粮食', '能源', '医疗', '养老',
  '生育', '住房', '人工智能', '数字', '营商环境', '民营经济', '青年', '干部',
  '作风', '党建', '从严治党', '调查研究', '人民城市', '交通', '旅游', '体育',
  '思政课', '思政教育', '育人', '长期主义', '工匠精神', '产业',
];

let updateInFlight = false;

function clip(value, max) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return text.length > max ? text.slice(0, max) + '…' : text;
}

function normalizeDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function shanghaiDate(date = new Date()) {
  return normalizeDate(date);
}

function dateParts(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return { year, month, day };
}

function epochDay(dateStr) {
  const { year, month, day } = dateParts(dateStr);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

export function weekdayOf(dateStr) {
  return WEEKDAYS[new Date(`${dateStr}T12:00:00+08:00`).getDay()];
}

function mod(value, length) {
  return ((value % length) + length) % length;
}

function decodeEntities(value) {
  return String(value || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&ensp;/gi, ' ')
    .replace(/&emsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(Number(num)));
}

function stripTags(value) {
  return decodeEntities(
    String(value || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function cleanParagraph(value) {
  return decodeEntities(String(value || '').replace(/<[^>]+>/g, ' '))
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchText(url, { timeout = 25_000 } = {}) {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, {
        redirect: 'follow',
        headers: {
          'user-agent': UA,
          accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
          'accept-language': 'zh-CN,zh;q=0.9',
        },
        signal: AbortSignal.timeout(timeout),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (error) {
      lastError = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  throw new Error(`抓取失败 ${url}：${lastError?.message || '未知错误'}`);
}

function paragraphsFrom(html, pattern = /<p[^>]*>([\s\S]*?)<\/p>/gi) {
  const output = [];
  let match;
  while ((match = pattern.exec(html))) {
    const text = cleanParagraph(match[1]);
    if (text.length >= 2) output.push(text);
  }
  return [...new Set(output)];
}

function splitSentences(paragraphs) {
  const result = [];
  for (const para of paragraphs) {
    const chunks = para.match(/[^。！？；]+[。！？；]?/g) || [para];
    for (const chunk of chunks) {
      const text = chunk.trim();
      if (text.length >= 12) result.push(text);
    }
  }
  return result;
}

function countHits(text, term) {
  if (!term) return 0;
  let count = 0;
  let cursor = 0;
  while ((cursor = text.indexOf(term, cursor)) !== -1) {
    count += 1;
    cursor += term.length;
  }
  return count;
}

function topKeywords(text, limit = 4) {
  const scored = TOPIC_TERMS.map((term, index) => ({
    term,
    score: countHits(text, term) * 10 - index * 0.02,
  }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((item) => item.term);
}

function sentenceScore(sentence, index, mode) {
  let score = 0;
  const length = sentence.length;
  if (length >= 18 && length <= 110) score += 2;
  else if (length <= 160) score += 1;
  if (/[0-9０-９]|到\s*20\d\d\s*年|百分之|[0-9]+%/.test(sentence)) score += 1.7;
  if (mode === 'policy') {
    if (/坚持|以.{0,14}为|目标|任务|重点|原则|举措|要求|推动|加强|健全|完善|促进|实施|保障|提升|建设/.test(sentence)) score += 1.6;
    if (/现将|通知如下|目录|附表|附件|现印发给你们|请结合实际|已经国务院同意|新华社北京/.test(sentence)) score -= 3.5;
    if (/^[（(]?[一二三四五六七八九十0-9]+[）)、.．]/.test(sentence) && sentence.length < 30) score -= 2.5;
  } else {
    if (/不仅|更|既|也|让|才能|只有|必须|要|在于|折射|见证|意味着|体现|彰显|说到底|归根结底|不是.{0,20}而是/.test(sentence)) score += 1.8;
    if (/例|比如|据说|日前|近日/.test(sentence)) score -= 0.4;
  }
  score += Math.max(0, 1.2 - index * 0.015);
  return score;
}

function pickSentences(paragraphs, count, mode) {
  const candidates = [];
  paragraphs.forEach((para) => {
    const chunks = para.match(/[^。！？；]+[。！？；]?/g) || [para];
    chunks.forEach((raw) => {
      const sentence = raw.trim();
      if (sentence.length < 14 || sentence.length > 190) return;
      candidates.push({
        sentence,
        index: candidates.length,
        score: sentenceScore(sentence, candidates.length, mode),
      });
    });
  });
  const chosen = [];
  for (const item of [...candidates].sort((a, b) => b.score - a.score)) {
    if (chosen.some((x) => x.sentence === item.sentence)) continue;
    if (chosen.some((x) => x.sentence.includes(item.sentence) || item.sentence.includes(x.sentence))) continue;
    chosen.push(item);
    if (chosen.length >= count) break;
  }
  if (chosen.length < count) {
    for (const item of candidates) {
      if (!chosen.some((x) => x.sentence === item.sentence)) chosen.push(item);
      if (chosen.length >= count) break;
    }
  }
  return chosen
    .sort((a, b) => a.index - b.index)
    .slice(0, count)
    .map((item) => clip(item.sentence, 150));
}

function parseMeta(html, name) {
  const pattern = new RegExp(`<meta[^>]+name=["']${name}["'][^>]+content=["']([^"']*)["']`, 'i');
  const reverse = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+name=["']${name}["']`, 'i');
  return decodeEntities((html.match(pattern) || html.match(reverse) || [])[1] || '').trim();
}

function parsePeopleSection(html, section) {
  const pattern = /href=['"]([^'"]*\/n1\/\d{4}\/\d{4}\/c\d+-\d+\.html)['"][^>]*>([\s\S]*?)<\/a>\s*<i[^>]*>\s*(\d{4}-\d{2}-\d{2})\s*<\/i>/gi;
  const items = [];
  const seen = new Set();
  let match;
  while ((match = pattern.exec(html))) {
    const url = new URL(match[1], 'http://opinion.people.com.cn').href;
    if (seen.has(url)) continue;
    seen.add(url);
    const title = stripTags(match[2]).replace(/\s+/g, ' ').trim();
    if (title) items.push({ title, url, date: match[3], section });
  }
  return items;
}

async function fetchEssayCandidates(today) {
  const results = await Promise.allSettled(
    ESSAY_SECTIONS.map(async (section) => {
      const html = await fetchText(section.url);
      return parsePeopleSection(html, section.name);
    }),
  );
  const notes = [];
  const candidates = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      candidates.push(...result.value.filter((item) => item.date <= today));
    } else {
      notes.push(`${ESSAY_SECTIONS[index].name}列表抓取失败`);
    }
  });
  const seen = new Set();
  const unique = candidates
    .filter((item) => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  return { candidates: unique.slice(0, 8), notes };
}

function pickThesis(paragraphs, title) {
  const cleanTitle = title.replace(/（[^）]*）/g, '');
  const parts = cleanTitle.split('的');
  const keyPhrase = (parts.length > 1 ? parts[0] : cleanTitle).replace(/^从/, '').replace(/[“”"《》]/g, '').slice(0, 12);
  const candidates = [];
  paragraphs.slice(0, 10).forEach((para, paraIndex) => {
    const chunks = para.match(/[^。！？；]+[。！？；]?/g) || [para];
    chunks.forEach((raw) => {
      const sentence = raw.trim();
      if (sentence.length < 14 || sentence.length > 190) return;
      let score = 0;
      if (sentence.length >= 22 && sentence.length <= 115) score += 2;
      if (/不是|而是|正在于|就是|意味着|道理|启示|告诉我们|必须|需要|应当|坚持|才能|关键|本质|说到底|归根结底|要/.test(sentence)) score += 2;
      if (paraIndex === 0) score += 1.2;
      if (/^不久前|^日前|^近日|^又到|^不由想起|^冬季|^走进|^近年来|^网上|^从.{1,10}到/.test(sentence)) score -= 1.4;
      if (paraIndex > 6) score -= 0.8;
      if (keyPhrase.length >= 2 && sentence.includes(keyPhrase)) score += 2.2;
      score -= paraIndex * 0.08;
      candidates.push({ sentence, score });
    });
  });
  candidates.sort((a, b) => b.score - a.score);
  return clip(candidates[0]?.sentence || paragraphs[0], 140);
}

function parsePeopleArticle(html, meta) {
  const h1 = html.match(/<h1>\s*([\s\S]*?)<\/h1>/i);
  const title = stripTags(h1?.[1] || meta.title);
  if (!title) throw new Error('未找到评论标题');
  const bodyStart = html.indexOf('id="rm_txt_zw"');
  if (bodyStart === -1) throw new Error('未找到评论正文');
  let bodyEnd = html.indexOf('<div class="edit', bodyStart);
  if (bodyEnd === -1) bodyEnd = html.length;
  const bodyHtml = html.slice(bodyStart, bodyEnd);
  const paragraphs = paragraphsFrom(bodyHtml).filter(
    (text) =>
      !/^《\s*人民日报/.test(text) &&
      !/^（\s*人民日报/.test(text) &&
      !/^分享让更多人看到/.test(text) &&
      text.length < 2500,
  );
  if (paragraphs.length < 3) throw new Error('评论正文解析结果过短');
  const authorMatch = html.match(/<div class="author cf">([\s\S]*?)<\/div>/i);
  const author = stripTags(authorMatch?.[1] || '');
  const sourceRaw = parseMeta(html, 'source') || '来源：人民日报';
  const source = sourceRaw.replace(/^来源[:：]\s*/, '') || '人民日报';
  const contentId = parseMeta(html, 'contentid') || meta.url.match(/c\d+-(\d+)/)?.[1] || meta.url;
  const publishedAt = parseMeta(html, 'publishdate') || meta.date;
  const url = meta.url;
  const fullText = paragraphs.join('\n');
  const sentences = splitSentences(paragraphs);
  const leadSentence = sentences[0] || paragraphs[0];
  const thesis = pickThesis(paragraphs, title);
  const golden = pickSentences(paragraphs, 4, 'essay');
  const outline = paragraphs.slice(0, 6).map((para) => {
    const first = (para.match(/[^。！？；]+[。！？；]?/) || [para])[0].trim();
    return clip(first, 80);
  });
  const themes = topKeywords(`${title}\n${title}\n${paragraphs.slice(0, 4).join('\n')}`, 4);
  const themeText = themes.length ? themes.slice(0, 2).join('、') : '综合';
  const wordCount = fullText.replace(/\s/g, '').length;
  return {
    id: `rmrb:${contentId}`,
    type: 'essay',
    title,
    author,
    section: meta.section,
    source,
    date: publishedAt,
    url,
    readingTime: Math.max(1, Math.ceil(wordCount / 320)),
    wordCount,
    paragraphs,
    thesis,
    leadSentence,
    golden: golden.length ? golden : [leadSentence],
    outline,
    themes,
    prompt: `请结合上述评论，围绕“${themeText}”这一主题，自拟题目，写一篇 800—1000 字的议论文。要求：观点明确，论证充分，联系实际。`,
    notice: '原文版权归人民日报/人民网所有，仅供个人学习使用。',
  };
}

async function fetchEssayDetails(candidates) {
  const settled = await Promise.allSettled(
    candidates.map(async (item) => {
      const html = await fetchText(item.url);
      return parsePeopleArticle(html, item);
    }),
  );
  const notes = [];
  const details = [];
  settled.forEach((result, index) => {
    if (result.status === 'fulfilled') details.push(result.value);
    else notes.push(`文章解析失败：${candidates[index].title}`);
  });
  return { details, notes };
}

function policyCategory(title) {
  if (/条例|办法|规定|决定|修正案/.test(title)) return '法规文件';
  if (/规划|纲要|方案|意见|通知|计划/.test(title)) return '政策部署';
  if (/中共中央/.test(title)) return '中央文件';
  if (/国务院/.test(title)) return '国务院文件';
  return '政策动态';
}

function parseGovArticle(html, meta) {
  const h1 = html.match(/<h1[^>]*id=["']ti["'][^>]*>([\s\S]*?)<\/h1>/i);
  const title = stripTags(h1?.[1] || meta.title);
  if (!title) throw new Error('未找到政策标题');
  const bodyStart = html.indexOf('id="UCAP-CONTENT"');
  if (bodyStart === -1) throw new Error('未找到政策正文');
  let bodyEnd = html.indexOf('<div class="editor"', bodyStart);
  if (bodyEnd === -1) bodyEnd = html.length;
  const bodyHtml = html.slice(bodyStart, bodyEnd);
  const paragraphs = paragraphsFrom(bodyHtml)
    .filter((text) => !/^【我要纠错】/.test(text))
    .filter((text) => text.length < 4000)
    .filter((text) => {
      const compactText = text.replace(/\s/g, '');
      const compactTitle = title.replace(/\s/g, '');
      return !(compactText.length > 8 && compactTitle.includes(compactText));
    });
  if (!paragraphs.length) throw new Error('政策正文为空');
  const dateMatch = html.match(/<div class="pages-date">[\s\S]*?(\d{4}-\d{2}-\d{2})/i);
  const date = dateMatch?.[1] || meta.date;
  const sourceMatch = html.match(/来源[:：]\s*(?:<[^>]+>)?\s*([^<\s]+)/);
  const source = stripTags(sourceMatch?.[1] || '中国政府网');
  const contentId = meta.url.match(/content[_-](\d+)/)?.[1] || meta.url;
  const fullText = paragraphs.join('\n');
  const summaryCandidates = paragraphs.filter(
    (text) =>
      text.length >= 32 &&
      !/^(各省|自治区|直辖市|国务院各部委|国办发|国发|中办发|新华社北京)/.test(text) &&
      !/已经国务院同意|现印发给你们|请结合实际认真贯彻执行/.test(text),
  );
  const summary = clip((summaryCandidates.length ? summaryCandidates : paragraphs).slice(0, 2).join(' '), 300);
  const points = pickSentences(paragraphs, 3, 'policy');
  const keywords = topKeywords(title + '\n' + fullText, 5);
  const storedParas = [];
  let length = 0;
  for (const para of paragraphs) {
    if (length + para.length > 5000 && storedParas.length >= 4) break;
    storedParas.push(para);
    length += para.length;
    if (storedParas.length >= 32) break;
  }
  return {
    id: `gov:${contentId}`,
    type: 'affair',
    title,
    category: policyCategory(title),
    source,
    date,
    url: meta.url,
    summary,
    points: points.length ? points : paragraphs.slice(0, 3).map((p) => clip(p, 150)),
    keywords,
    tip: keywords.length
      ? `围绕“${keywords.slice(0, 3).join('、')}”记忆文件定位、时间节点与任务举措；原文中的“到××年”“坚持”“健全”等表述常是设错点。`
      : '关注文件的发布主体、时间节点、核心任务与保障措施，这些是时政填空和常识判断的常见设错点。',
    paragraphs: storedParas,
    notice: paragraphs.length > storedParas.length ? '正文为节选，完整内容请查看原文。' : '',
  };
}

async function fetchAffairCandidates(today) {
  const json = JSON.parse(await fetchText(POLICY_FEED));
  const candidates = (Array.isArray(json) ? json : [])
    .filter((item) => item.TITLE && item.URL && item.DOCRELPUBTIME)
    .filter((item) => item.DOCRELPUBTIME <= today)
    .sort((a, b) => String(b.DOCRELPUBTIME).localeCompare(String(a.DOCRELPUBTIME)))
    .slice(0, 8)
    .map((item) => ({
      title: String(item.TITLE).trim(),
      url: item.URL,
      date: String(item.DOCRELPUBTIME),
    }));
  const { details, notes } = await fetchAffairDetails(candidates);
  return { candidates: details, notes };
}

async function fetchAffairDetails(candidates) {
  const settled = await Promise.allSettled(
    candidates.map(async (item) => {
      const html = await fetchText(item.url);
      return parseGovArticle(html, item);
    }),
  );
  const notes = [];
  const details = [];
  settled.forEach((result, index) => {
    if (result.status === 'fulfilled') details.push(result.value);
    else notes.push(`政策解析失败：${candidates[index].title}`);
  });
  return { details, notes };
}

function chooseForDay({ existing = [], candidates = [], used = {}, today, limit }) {
  const existingIds = new Set(existing.map((item) => item.id));
  const byId = new Map();
  for (const item of existing) byId.set(item.id, item);
  for (const item of candidates) byId.set(item.id, item);
  const all = [...byId.values()];
  const fresh = all
    .filter((item) => existingIds.has(item.id) || !used[item.id] || used[item.id] >= today)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.id).localeCompare(String(a.id)));
  const chosen = fresh.slice(0, limit);
  if (chosen.length < limit) {
    const chosenIds = new Set(chosen.map((item) => item.id));
    const rest = all
      .filter((item) => !chosenIds.has(item.id))
      .sort((a, b) => String(used[a.id] || '').localeCompare(String(used[b.id] || '')) || String(b.date).localeCompare(String(a.date)));
    chosen.push(...rest.slice(0, limit - chosen.length));
  }
  return chosen.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

async function readJson(file, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
}

async function writeJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(value, null, 2), 'utf8');
}

async function listDayFiles() {
  try {
    return (await fs.readdir(DAYS_DIR))
      .filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name))
      .sort();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function readLatestIssue(today) {
  const files = (await listDayFiles()).filter((file) => file.slice(0, 10) <= today);
  for (let index = files.length - 1; index >= 0; index -= 1) {
    try {
      return await readJson(path.join(DAYS_DIR, files[index]));
    } catch {
      // 跳过损坏的历史文件，继续向前寻找
    }
  }
  return null;
}

async function acquireLock() {
  try {
    const handle = await fs.open(LOCK_FILE, 'wx');
    await handle.writeFile(JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
    await handle.close();
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    try {
      const stat = await fs.stat(LOCK_FILE);
      if (Date.now() - stat.mtimeMs > 10 * 60 * 1000) {
        await fs.unlink(LOCK_FILE);
        return acquireLock();
      }
    } catch {
      // 锁文件刚好被释放时，直接重试
      return acquireLock();
    }
    const busy = new Error('内容正在更新，请稍后再试');
    busy.code = 'UPDATE_BUSY';
    throw busy;
  }
}

export async function updateDaily({ force = false } = {}) {
  if (updateInFlight) {
    const busy = new Error('内容正在更新，请稍后再试');
    busy.code = 'UPDATE_BUSY';
    throw busy;
  }
  updateInFlight = true;
  let locked = false;
  try {
    await acquireLock();
    locked = true;
    const today = shanghaiDate();
    await fs.mkdir(DAYS_DIR, { recursive: true });
    const [idioms, words, commonSense, state, existing, previous] = await Promise.all([
      readJson(path.join(BANKS_DIR, 'idioms.json'), []),
      readJson(path.join(BANKS_DIR, 'words.json'), []),
      readJson(path.join(BANKS_DIR, 'common-sense.json'), []),
      readJson(STATE_FILE, { used: { affairs: {}, essays: {} } }),
      readJson(path.join(DAYS_DIR, `${today}.json`), null),
      readLatestIssue(today),
    ]);
    if (!Array.isArray(idioms) || idioms.length < 10) throw new Error('成语词库缺失，请先运行 npm run prepare-banks');
    if (!Array.isArray(words) || words.length < 2) throw new Error('实词词库缺失，请先导入 PDF 词库');
    if (!Array.isArray(commonSense) || commonSense.length < 10) throw new Error('常识词库缺失，请先运行 npm run prepare-banks');
    state.used ||= {};
    state.used.affairs ||= {};
    state.used.essays ||= {};

    const notes = [];
    const [affairResult, essayResult] = await Promise.allSettled([
      fetchAffairCandidates(today),
      fetchEssayCandidates(today),
    ]);
    let affairCandidates = [];
    let essayCandidates = [];
    if (affairResult.status === 'fulfilled') {
      affairCandidates = affairResult.value.candidates;
      notes.push(...affairResult.value.notes);
    } else {
      notes.push(`时政来源暂时不可用：${affairResult.reason.message}`);
    }
    if (essayResult.status === 'fulfilled') {
      notes.push(...essayResult.value.notes);
      const details = await fetchEssayDetails(essayResult.value.candidates);
      essayCandidates = details.details;
      notes.push(...details.notes);
    } else {
      notes.push(`申论来源暂时不可用：${essayResult.reason.message}`);
    }

    let affairs = chooseForDay({
      existing: existing?.currentAffairs || [],
      candidates: affairCandidates,
      used: state.used.affairs,
      today,
      limit: 3,
    });
    let affairsStale = false;
    if (!affairs.length && previous?.currentAffairs?.length) {
      affairs = previous.currentAffairs;
      affairsStale = true;
    }
    const affairExistingIds = new Set((existing?.currentAffairs || []).map((item) => item.id));
    const affairsReused = affairs.some(
      (item) =>
        !affairExistingIds.has(item.id) &&
        state.used.affairs[item.id] &&
        state.used.affairs[item.id] < today,
    );
    if (affairsReused) notes.push('时政暂无新条目，已复用近期精选');

    let essays = chooseForDay({
      existing: existing?.essays || [],
      candidates: essayCandidates,
      used: state.used.essays,
      today,
      limit: 3,
    });
    let essaysStale = false;
    if (!essays.length && previous?.essays?.length) {
      essays = previous.essays;
      essaysStale = true;
    }
    const essayExistingIds = new Set((existing?.essays || []).map((item) => item.id));
    const essaysReused = essays.some(
      (item) =>
        !essayExistingIds.has(item.id) &&
        state.used.essays[item.id] &&
        state.used.essays[item.id] < today,
    );
    if (essaysReused) notes.push('申论暂无新评论，已复用近期精选');
    if (!affairs.length && !essays.length) {
      throw new Error('公开来源暂时不可访问，且没有可用的历史内容。');
    }

    const rotationOffset = epochDay(today) - epochDay(ROTATION_BASE);
    const idiomStart = mod(rotationOffset * 4, idioms.length);
    const idiomList = Array.from({ length: 4 }, (_, offset) => idioms[(idiomStart + offset) % idioms.length]);
    const wordStart = mod(rotationOffset * 2, words.length);
    const wordList = Array.from({ length: 2 }, (_, offset) => words[(wordStart + offset) % words.length]);
    const commonStart = mod(rotationOffset * 4, commonSense.length);
    const commonList = Array.from({ length: 4 }, (_, offset) => commonSense[(commonStart + offset) % commonSense.length]);
    const files = await listDayFiles();
    const issueNo = new Set([...files.map((file) => file.slice(0, 10)), today].filter((date) => date <= today)).size;
    const now = new Date();
    const issue = {
      date: today,
      weekday: weekdayOf(today),
      issueNo,
      updatedAt: now.toISOString(),
      currentAffairs: affairs,
      idioms: idiomList,
      words: wordList,
      commonSense: commonList,
      essays,
      stats: {
        currentAffairs: affairs.length,
        idioms: idiomList.length,
        words: wordList.length,
        commonSense: commonList.length,
        essays: essays.length,
        total: affairs.length + idiomList.length + wordList.length + commonList.length + essays.length,
      },
      meta: {
        stale: {
          currentAffairs: affairsStale || affairsReused,
          essays: essaysStale || essaysReused,
        },
        notes,
        banks: { idioms: idioms.length, words: words.length, commonSense: commonSense.length },
        rotation: {
          idioms: { start: idiomStart, length: idiomList.length },
          words: { start: wordStart, length: wordList.length },
          commonSense: { start: commonStart, length: commonList.length },
        },
        generator: '公考日课 1.0',
      },
    };

    for (const item of affairs) state.used.affairs[item.id] = today;
    for (const item of essays) state.used.essays[item.id] = today;
    state.lastUpdate = now.toISOString();

    await writeJson(path.join(DAYS_DIR, `${today}.json`), issue);
    await writeJson(STATE_FILE, state);
    console.log(
      `[${today}] 第${issueNo}期已生成：时政 ${affairs.length}、成语 ${idiomList.length}、实词 ${wordList.length}、常识 ${commonList.length}、申论 ${essays.length}` +
        (notes.length ? `；提示 ${notes.length} 条` : ''),
    );
    return issue;
  } finally {
    if (locked) await fs.unlink(LOCK_FILE).catch(() => {});
    updateInFlight = false;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  updateDaily({ force: true }).catch((error) => {
    console.error(error.stack || error.message);
    if (error.code === 'UPDATE_BUSY') process.exitCode = 2;
    else process.exitCode = 1;
  });
}
