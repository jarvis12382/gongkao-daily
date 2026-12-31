#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { updateDaily, shanghaiDate, weekdayOf } from './scripts/update.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(ROOT, 'public');
const DAYS_DIR = path.join(ROOT, 'data', 'days');
const BANKS_DIR = path.join(ROOT, 'data', 'banks');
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
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const AUTO_SLOTS = ['06:35', '12:35', '18:35'];
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.zip': 'application/zip',
  '.apk': 'application/vnd.android.package-archive',
};

let lastRefreshAt = 0;
let lastSlotKey = '';

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
}

async function readIssue(date) {
  const file = path.join(DAYS_DIR, `${date}.json`);
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

async function listDayFiles() {
  try {
    return (await fs.readdir(DAYS_DIR))
      .filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name))
      .sort()
      .reverse();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function latestIssue() {
  for (const file of await listDayFiles()) {
    try {
      return await readIssue(file.slice(0, 10));
    } catch {
      // 忽略损坏的历史文件
    }
  }
  return null;
}

async function archiveList() {
  const files = await listDayFiles();
  const list = [];
  for (const file of files.slice(0, 120)) {
    try {
      const issue = await readIssue(file.slice(0, 10));
      list.push({
        date: issue.date,
        weekday: issue.weekday,
        issueNo: issue.issueNo,
        updatedAt: issue.updatedAt,
        stats: issue.stats,
      });
    } catch {
      // 跳过损坏的文件
    }
  }
  return list;
}

async function readBank(name) {
  const file = BANK_FILES[name];
  if (!file) return null;
  return JSON.parse(await fs.readFile(path.join(BANKS_DIR, file), 'utf8'));
}

async function handleApi(req, res, url) {
  const { pathname } = url;
  if (req.method === 'GET' && pathname === '/api/health') {
    const issue = await latestIssue();
    return sendJson(res, 200, {
      ok: true,
      today: shanghaiDate(),
      latestDate: issue?.date || null,
      days: (await listDayFiles()).length,
      now: new Date().toISOString(),
    });
  }
  if (req.method === 'GET' && pathname === '/api/today') {
    const issue = await latestIssue();
    if (!issue) return sendJson(res, 503, { ok: false, error: '今日内容尚未生成，请稍后重试。' });
    return sendJson(res, 200, issue);
  }
  if (req.method === 'GET' && pathname === '/api/archive') {
    return sendJson(res, 200, { ok: true, today: shanghaiDate(), days: await archiveList() });
  }
  if (req.method === 'GET' && pathname === '/api/library') {
    const [annual, topics, lecture, cases, idioms, words, commonSense, politics, normative] = await Promise.all([
      readBank('annual'),
      readBank('topics'),
      readBank('lecture'),
      readBank('cases'),
      readBank('idioms'),
      readBank('words'),
      readBank('common-sense'),
      readBank('politics'),
      readBank('normative'),
    ]);
    return sendJson(res, 200, {
      annual,
      topics,
      lecture,
      cases,
      politics,
      normative,
      counts: {
        idioms: idioms?.length || 0,
        words: words?.length || 0,
        commonSense: commonSense?.length || 0,
        politics: politics?.documents?.length || 0,
        normative: normative?.items?.length || 0,
        cases: cases?.chapters?.reduce((sum, chapter) => sum + chapter.sections.reduce((sectionSum, section) => sectionSum + section.cases.length, 0), 0) || 0,
      },
    });
  }
  const bankMatch = pathname.match(/^\/api\/banks\/([a-z-]+)$/);
  if (req.method === 'GET' && bankMatch) {
    const bank = await readBank(bankMatch[1]);
    if (!bank) return sendJson(res, 404, { ok: false, error: '词库不存在' });
    return sendJson(res, 200, bank);
  }
  const dayMatch = pathname.match(/^\/api\/days\/(\d{4}-\d{2}-\d{2})$/);
  if (req.method === 'GET' && dayMatch) {
    try {
      return sendJson(res, 200, await readIssue(dayMatch[1]));
    } catch (error) {
      if (error.code === 'ENOENT') return sendJson(res, 404, { ok: false, error: '这一天还没有内容。' });
      throw error;
    }
  }
  if (req.method === 'POST' && pathname === '/api/refresh') {
    if (Date.now() - lastRefreshAt < 3000) {
      return sendJson(res, 200, { ok: true, throttled: true, issue: await latestIssue() });
    }
    lastRefreshAt = Date.now();
    try {
      const issue = await updateDaily({ force: true });
      lastRefreshAt = Date.now();
      return sendJson(res, 200, { ok: true, issue });
    } catch (error) {
      if (error.code === 'UPDATE_BUSY') {
        return sendJson(res, 409, { ok: false, error: '正在更新中，请稍后再试。' });
      }
      return sendJson(res, 502, { ok: false, error: error.message || '更新失败' });
    }
  }
  return sendJson(res, 404, { ok: false, error: '接口不存在' });
}

async function serveStatic(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { allow: 'GET, HEAD' });
    return res.end('Method Not Allowed');
  }
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400);
    return res.end('Bad Request');
  }
  if (pathname === '/') pathname = '/index.html';
  if (pathname.includes('\0') || pathname.includes('..')) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  const filePath = path.resolve(PUBLIC_DIR, '.' + pathname);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== PUBLIC_DIR) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) throw Object.assign(new Error('Not file'), { code: 'ENOENT' });
    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      'content-type': MIME[ext] || 'application/octet-stream',
      'content-length': stat.size,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
    };
    if (ext === '.html' || ext === '.js' || ext === '.css' || ext === '.webmanifest') {
      headers['cache-control'] = 'no-cache';
    } else if (ext === '.png' || ext === '.svg' || ext === '.ico') {
      headers['cache-control'] = 'public, max-age=604800';
    } else {
      headers['cache-control'] = 'public, max-age=3600';
    }
    if (path.basename(filePath) === 'sw.js') headers['cache-control'] = 'no-cache';
    res.writeHead(200, headers);
    if (req.method === 'HEAD') return res.end();
    res.end(await fs.readFile(filePath));
  } catch (error) {
    if (error.code === 'ENOENT') {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('404 Not Found');
    }
    throw error;
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return await serveStatic(req, res, url);
  } catch (error) {
    console.error('[server]', error);
    if (!res.headersSent) {
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('500 Internal Server Error');
    } else {
      res.end();
    }
  }
});

function timeInShanghai(date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Shanghai',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.hour}:${parts.minute}`;
}

async function ensureToday() {
  const today = shanghaiDate();
  try {
    await fs.access(path.join(DAYS_DIR, `${today}.json`));
  } catch {
    try {
      await updateDaily({ force: true });
    } catch (error) {
      if (error.code !== 'UPDATE_BUSY') console.error('[update]', error.message);
    }
  }
}

function runScheduler() {
  setInterval(async () => {
    const today = shanghaiDate();
    const now = timeInShanghai();
    const slot = [...AUTO_SLOTS].reverse().find((value) => now >= value);
    const key = slot ? `${today} ${slot}` : '';
    if (!key || key === lastSlotKey) return;
    lastSlotKey = key;
    try {
      await updateDaily({ force: true });
    } catch (error) {
      if (error.code !== 'UPDATE_BUSY') console.error('[scheduler]', error.message);
    }
  }, 60_000).unref();
}

function lanAddresses() {
  const result = [];
  for (const [name, entries] of Object.entries(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.family === 'IPv4' && !entry.internal) result.push({ name, address: entry.address });
    }
  }
  return result;
}

server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  公考日课 · 本地服务已启动');
  console.log(`  本机：   http://localhost:${PORT}`);
  for (const item of lanAddresses()) console.log(`  局域网： http://${item.address}:${PORT}  (${item.name})`);
  console.log('  数据目录：' + DAYS_DIR);
  console.log('');
  ensureToday();
  runScheduler();
});

server.on('error', (error) => {
  console.error(`服务启动失败：${error.message}`);
  process.exitCode = 1;
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}
