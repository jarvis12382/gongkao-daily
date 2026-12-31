import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = async (...parts) => JSON.parse(await fs.readFile(path.join(ROOT, ...parts), 'utf8'));

test('离线词库完整且可用于每日轮换', async () => {
  const idioms = await readJson('data', 'banks', 'idioms.json');
  const words = await readJson('data', 'banks', 'words.json');
  const common = await readJson('data', 'banks', 'common-sense.json');
  assert.ok(idioms.length >= 700, `成语数量不足：${idioms.length}`);
  assert.ok(words.length >= 100, `实词数量不足：${words.length}`);
  assert.equal(idioms.filter((item) => item.memorySource).length, 839, '花生十三成语记忆条数不正确');
  assert.equal(words.filter((item) => item.memorySource).length, 151, '花生十三实词记忆条数不正确');
  assert.ok(common.length >= 250, `常识数量不足：${common.length}`);
  assert.equal(new Set(idioms.map((item) => item.word)).size, idioms.length, '成语词条重复');
  assert.equal(new Set(words.map((item) => item.word)).size, words.length, '实词词条重复');
  assert.equal(new Set(common.map((item) => item.id)).size, common.length, '常识 ID 重复');
  for (const item of idioms) {
    assert.ok(item.id && item.word && item.meaning, '成语字段缺失');
    assert.ok(Array.isArray(item.synonyms) && Array.isArray(item.antonyms));
  }
  for (const item of common) {
    assert.ok(item.id && item.category && item.title && item.point && typeof item.trap === 'string', '常识字段缺失');
  }
  for (const item of words) {
    assert.ok(item.id && item.word && item.meaning, '实词字段缺失');
    if (!item.memorySource || item.example) assert.ok(item.example, '实词例句缺失');
    if (item.memorySource) assert.ok(item.memoryGroup && item.memorySubgroup && item.memoryPage, '实词记忆分组缺失');
  }
});

test('陕西行测刷题题库：6 套、四类、240 题', async () => {
  const bank = await readJson('data', 'banks', 'questions.json');
  assert.equal(bank.version, 2, '题库格式版本错误');
  assert.deepEqual(
    bank.categories.map((item) => item.key),
    ['idiom', 'word', 'current', 'common'],
    '分类必须只有成语、实词、时政、常识四类',
  );
  assert.equal(bank.exams.length, 6, '套数错误');
  assert.deepEqual(bank.exams.map((item) => item.year), [2021, 2022, 2023, 2024, 2025, 2026], '年份不完整');
  assert.equal(bank.questions.length, 240, '总题数错误');
  for (const key of ['idioms', 'common', 'commonPractice', 'sources']) {
    assert.ok(!(key in bank), `残留旧题库字段：${key}`);
  }

  const expected = { idiom: 43, word: 67, current: 30, common: 100 };
  for (const [category, count] of Object.entries(expected)) {
    assert.equal(bank.questions.filter((item) => item.category === category).length, count, `分类数量错误：${category}`);
  }
  assert.equal(new Set(bank.questions.map((item) => item.id)).size, 240, '题目 ID 重复');
  for (const item of bank.questions) {
    assert.ok(item.id && item.prompt && item.source && item.sourceFile, `题目字段缺失：${item.id}`);
    assert.equal(item.type, item.category, `题型与分类不一致：${item.id}`);
    assert.ok(item.explain === '', `按要求暂不添加解析：${item.id}`);
    assert.equal(item.options.length, 4, `选项数量错误：${item.id}`);
    assert.equal(new Set(item.options).size, 4, `选项重复：${item.id}`);
    assert.ok(item.options.every((option) => typeof option === 'string' && option.trim()), `选项为空：${item.id}`);
    assert.ok(item.correct === null || (Number.isInteger(item.correct) && item.correct >= 0 && item.correct < 4), `答案索引错误：${item.id}`);
  }
  assert.equal(bank.questions.filter((item) => Number.isInteger(item.correct)).length, 120, '有答案题数错误');
  const noAnswerYears = new Set([2022, 2023, 2024]);
  for (const year of [2021, 2025, 2026]) {
    const items = bank.questions.filter((item) => item.year === year);
    assert.ok(items.length > 0 && items.every((item) => Number.isInteger(item.correct)), `${year} 年应全部有参考答案`);
  }
  for (const item of bank.questions) {
    if (noAnswerYears.has(item.year)) assert.equal(item.correct, null, `${item.year} 年不应有答案：${item.id}`);
  }
  const known = new Set(['idiom', 'word', 'current', 'common']);
  assert.ok(bank.questions.every((item) => known.has(item.category)), '出现四类之外的题目');
});

test('政治理论背诵清单 22 份、771 条完整', async () => {
  const politics = await readJson('data', 'banks', 'politics.json');
  const total = politics.documents.reduce((sum, item) => sum + item.notes.length, 0);
  assert.equal(politics.documents.length, 22, '政治理论资料数量不正确');
  assert.equal(total, 771, '政治理论背诵点数量不正确');
  assert.deepEqual(politics.categoryOrder, ['十五五', '马原', '马政经', '创新理论', '方针政策']);
  assert.equal(new Set(politics.documents.map((item) => item.order)).size, 22, '政治理论资料序号重复');
  for (const item of politics.documents) {
    assert.ok(item.id && item.title && item.category && item.sourceFile && item.notes.length, `政治理论字段缺失：${item.order}`);
    assert.ok(item.notes.every((note) => note.trim()), `政治理论存在空条目：${item.order}`);
    assert.ok(item.notes.every((note) => !note.includes('关注“花生十三”公众号') && !/^第\s*\d+\s*页$/.test(note)), `政治理论残留页眉页脚：${item.order}`);
  }
});

test('申论规范词 16 期、常用对策 12 类完整', async () => {
  const normative = await readJson('data', 'banks', 'normative.json');
  assert.equal(normative.periods.length, 16, '规范词期数不正确');
  assert.equal(normative.items.length, 320, '规范词条数不正确');
  assert.equal(new Set(normative.items.map((item) => item.id)).size, 320, '规范词 ID 重复');
  for (const period of normative.periods) {
    assert.equal(normative.items.filter((item) => item.period === period.period).length, 20, `第${period.period}期条数不正确`);
  }
  for (const item of normative.items) {
    assert.ok(item.scenario && item.answer, `规范词字段缺失：${item.id}`);
    assert.ok(!item.scenario.includes('关注“飞扬申论课堂”公众号'), `规范词残留页眉：${item.id}`);
  }
  const countermeasures = normative.countermeasures;
  assert.equal(countermeasures.categories.length, 12, '常用对策类别数不正确');
  assert.equal(countermeasures.itemCount, 70, '常用对策条数不正确');
  assert.equal(countermeasures.categories.reduce((sum, category) => sum + category.items.length, 0), 70);
  assert.ok(countermeasures.categories.every((category) => category.name && category.items.every((item) => item.scene || item.scenario) && category.items.every((item) => item.measure)));
});

test('2026全年时政、常考专题与常识讲义完整', async () => {
  const annual = await readJson('data', 'banks', 'annual.json');
  const topics = await readJson('data', 'banks', 'topics.json');
  const lecture = await readJson('data', 'banks', 'lecture.json');
  const cases = await readJson('data', 'banks', 'cases.json');
  assert.equal(annual.months.length, 12);
  assert.deepEqual(annual.months.map((month) => month.month), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.ok(annual.months.every((month) => month.events.length >= 3));
  assert.equal(annual.highlights.domestic.length, 10);
  assert.equal(annual.highlights.international.length, 10);
  assert.equal(topics.topics.length, 2);
  for (const topic of topics.topics) {
    assert.ok(topic.title && topic.summary && topic.points.length >= 6 && topic.shenlun.length >= 4 && topic.quotes.length >= 2 && topic.sources.length >= 2);
  }
  assert.equal(lecture.chapters.length, 4);
  const noteCount = lecture.chapters.reduce((sum, chapter) => sum + chapter.sections.reduce((sectionSum, section) => sectionSum + section.blocks.reduce((blockSum, block) => blockSum + block.notes.length, 0), 0), 0);
  assert.ok(noteCount >= 2000, `讲义笔记数量不足：${noteCount}`);
  assert.equal(cases.chapters.length, 8);
  assert.equal(cases.chapters.reduce((sum, chapter) => sum + chapter.sections.length, 0), 65);
  assert.equal(cases.chapters.reduce((sum, chapter) => sum + chapter.sections.reduce((sectionSum, section) => sectionSum + section.cases.length, 0), 0), 650);
  assert.ok(cases.chapters.every((chapter) => chapter.sections.every((section) => section.cases.length === 10 && section.notes)));
});

test('最近一期内容结构与来源链接完整', async () => {
  const files = (await fs.readdir(path.join(ROOT, 'data', 'days')))
    .filter((name) => /^\d{4}-\d{2}-\d{2}\.json$/.test(name))
    .sort();
  assert.ok(files.length, '还没有生成任何一期内容');
  const issue = await readJson('data', 'days', files.at(-1));
  assert.match(issue.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(issue.weekday.startsWith('星期'), true);
  assert.ok(issue.issueNo >= 1);
  assert.equal(issue.idioms.length, 4);
  assert.equal(issue.words.length, 2);
  assert.equal(issue.commonSense.length, 4);
  assert.ok(issue.currentAffairs.length >= 1, '缺少时政内容');
  assert.ok(issue.essays.length >= 1, '缺少申论内容');
  for (const item of issue.currentAffairs) {
    assert.ok(item.id && item.title && item.summary && item.points.length && /^https:\/\/www\.gov\.cn\//.test(item.url));
  }
  for (const item of issue.essays) {
    assert.ok(item.id && item.title && item.author && item.thesis && item.golden.length);
    assert.ok(item.paragraphs.length >= 3, '评论正文过短');
    assert.ok(item.paragraphs.join('').length > 500, '评论正文不完整');
    assert.ok(item.prompt.includes('议论文'));
    assert.match(item.url, /^http:\/\/opinion\.people\.com\.cn\//);
  }
  assert.equal(issue.stats.total, issue.currentAffairs.length + issue.idioms.length + issue.words.length + issue.commonSense.length + issue.essays.length);
});

test('PWA 静态资源齐备', async () => {
  const manifest = await readJson('public', 'manifest.webmanifest');
  assert.equal(manifest.short_name, '公考日课');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    await fs.access(path.join(ROOT, 'public', icon.src));
  }
  for (const file of ['index.html', 'app.js', 'styles.css', 'sw.js', 'icons/apple-touch-icon.png']) {
    await fs.access(path.join(ROOT, 'public', file));
  }
});
