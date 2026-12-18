// 真实 Chrome（无头）+ Puppeteer 端到端测试
// 运行：npm install && npm test
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const scriptPath = path.resolve(here, '..', 'pixiv-hide.user.js');
const fixture = fs.readFileSync(path.join(here, 'fixture.html'));
const fixtureLive = fs.readFileSync(path.join(here, 'fixture-live.html'));
const fixtureSparse = fs.readFileSync(path.join(here, 'fixture-sparse.html'));
const fixturePurchase = fs.readFileSync(path.join(here, 'fixture-purchase.html'));
const fixtureModern = fs.readFileSync(path.join(here, 'fixture-modern.html'));
const fixtureIllustration = fs.readFileSync(path.join(here, 'fixture-illustration.html'));
const fixtureArtSearch = fs.readFileSync(path.join(here, 'fixture-art-search.html'));
const fixtureArtDetail = fs.readFileSync(path.join(here, 'fixture-art-detail.html'));
const fixtureArtReact = fs.readFileSync(path.join(here, 'fixture-art-react.html'));
const fixtureArtFallback = fs.readFileSync(path.join(here, 'fixture-art-fallback.html'));
const fixtureRulesScope = fs.readFileSync(path.join(here, 'fixture-rules-scope.html'));
// 过滤日志夹具直接内嵌，跟随测试脚本一起发布。
const fixtureLogs = Buffer.from(`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>过滤日志 - 本地测试夹具</title>
<style>body{font:15px/1.6 system-ui,sans-serif;margin:24px;padding-bottom:200px}.novel-card{margin:8px 0;padding:8px 12px;border:1px solid #ccc;border-radius:8px;list-style:none}.tag-container a{margin-right:10px}</style>
</head><body><h1>过滤日志夹具</h1><ul id="works"></ul></body></html>`);
// 手机触屏版小说详情页夹具：没有 main/#root，正文在 .novel-details-view 内，外链为 Pixiv jump.php 跳转。
const fixtureNovelDetail = Buffer.from(`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>小说详情页 - 本地测试夹具</title>
<style>body{font:15px/1.6 system-ui,sans-serif;margin:16px}.novel-details-view{border:1px solid #ccc;border-radius:8px;padding:12px}.comment-text{margin-top:10px}.tag-container a{margin-right:8px}</style>
</head><body><div id="wrapper"><div id="container"><div id="spa-contents"><article class="novel-details-view" id="novel-detail"><h1>工藤新一的日本后宫-</h1><div class="tag-container"><a href="/tags/%E5%BE%85%E5%B1%8F%E8%94%BD/novels">#待屏蔽</a></div><div class="comment-text">🔥小说合集60G🔗：<a href="/jump.php?https%3A%2F%2Ffk360.xyz%2Flinks%2Fdemo">https://fk360.xyz/links/demo</a></div></article><div id="outside-detail">详情页外的其它内容保持可见</div></div></div></div></body></html>`);
const script = fs.readFileSync(scriptPath, 'utf8');

const artworkMetaMock = {
  '6001': ['原创', '插画'],
  '6002': ['原创', '待屏蔽'],
  '6003': ['BOOTH', 'FANBOX', '有料', '依頼', '插画'],
  '6004': ['BOOTH', '待屏蔽', '有料'],
  '6006': ['风景', '插画'],
  '7001': ['原创', '风景'],
  '7002': ['原创', '待屏蔽'],
  '7003': ['BOOTH', 'FANBOX', '有料', '依頼', '插画'],
  '7004': ['BOOTH', '有料', '待屏蔽'],
  '7005': ['风景', '插画'],
  '9901': ['原创', '待屏蔽'],
  '9902': ['BOOTH', '待屏蔽', '有料']
};
const artworkApiHits = {};
const searchApiHits = { count: 0 };

const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Users/王/AppData/Local/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
].filter(Boolean);
const CHROME = CANDIDATES.find(p => fs.existsSync(p));
if (!CHROME) { console.error('找不到 Chrome/Edge，请设置环境变量 CHROME_PATH'); process.exit(2); }

const server = http.createServer((req, res) => {
  if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  if (req.url.startsWith('/ajax/illust/')) {
    const id = decodeURIComponent(req.url.slice('/ajax/illust/'.length).split(/[/?]/)[0]);
    artworkApiHits[id] = (artworkApiHits[id] || 0) + 1;
    const tags = artworkMetaMock[id] || [];
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ error: false, message: '', body: { illustId: id, tags: { tags: tags.map(tag => ({ tag })) } } }));
    return;
  }
  if (req.url.startsWith('/ajax/search/artworks/')) {
    searchApiHits.count++;
    const data = ['7001', '7002', '7003', '7004', '7005'].map(id => ({ id, title: 'mock ' + id, tags: artworkMetaMock[id] || [] }));
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ error: false, message: '', body: { illustManga: { data, total: data.length } } }));
    return;
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  res.end(req.url.startsWith('/logs/') ? fixtureLogs
    : req.url.startsWith('/novel/show.php') ? fixtureNovelDetail
    : req.url.startsWith('/rules-scope/') ? fixtureRulesScope
    : req.url.startsWith('/artworks/') ? fixtureArtDetail
      : req.url.startsWith('/art-search/') ? fixtureArtSearch
        : req.url.startsWith('/art-react/') ? fixtureArtReact
          : req.url.startsWith('/art-fallback/') ? fixtureArtFallback
            : req.url.startsWith('/modern/') ? fixtureModern
              : req.url.startsWith('/illustration/') ? fixtureIllustration
                : req.url.startsWith('/purchase/') ? fixturePurchase
                  : req.url.startsWith('/live-sparse/') ? fixtureSparse
                    : req.url.startsWith('/live/') ? fixtureLive : fixture);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const URL = 'http://127.0.0.1:' + server.address().port + '/';

const results = [];
let failed = 0;
function check(name, cond, extra) {
  if (cond) results.push('  ✓ ' + name);
  else { failed++; results.push('  ✗ ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); }
}
function section(t) { results.push('\n' + t); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--lang=zh-CN', '--hide-scrollbars', '--window-size=1280,1000'],
  defaultViewport: { width: 1280, height: 1000 }
});

try {
  const pageErrors = [];
  const page = await browser.newPage();
  page.on('pageerror', err => pageErrors.push(String(err && err.message || err)));
  page.on('console', msg => { if (msg.type() === 'error') pageErrors.push('console.error: ' + msg.text()); });
  await page.evaluateOnNewDocument(script);
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(150);

  const state = id => page.evaluate(id => {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { display: cs.display, visible: cs.display !== 'none', hidden: el.dataset.phHidden === '1', reason: el.dataset.phReason || '' };
  }, id);
  const users = () => page.evaluate(() => window.__pixivHide.list().user);
  let s;
  let toast;
  const shadow = fn => page.evaluate(fn);
  const centerOf = async sel => {
    await page.evaluate(sel => { const el = document.querySelector(sel); el.scrollIntoView({ block: 'center' }); }, sel);
    await sleep(180);
    return page.evaluate(sel => {
      const r = document.querySelector(sel).getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    }, sel);
  };

  // ---------- 0. 元数据 ----------
  section('0. 脚本元数据 / 语法');
  check('只有一个 UserScript 元数据块', (script.match(/\/\/ ==UserScript==/g) || []).length === 1);
  check('@name 精确为「Pixiv 标签屏蔽」且不带版本后缀', /^\/\/ @name\s+Pixiv 标签屏蔽\s*$/m.test(script) && /^\/\/ @version\s+4\.11\.0\s*$/m.test(script));
  check('只匹配 Pixiv 域名（不再注入所有网站）', /@match\s+https:\/\/www\.pixiv\.net\/\*/.test(script) && !/@match\s+https:\/\/\*\/\*/.test(script));
  check('同时匹配手机端 m.pixiv.net / touch.pixiv.net', /@match\s+https:\/\/m\.pixiv\.net\/\*/.test(script) && /@match\s+https:\/\/touch\.pixiv\.net\/\*/.test(script));
  check('无外部 @require / 无 GM 提权依赖', !/@require|@connect|GM_/.test(script));
  check('源码不再保留内置标签黑名单与默认标签分支', !/DEFAULT_TAGS_RAW|DEFAULT_BLACKLIST|isDefaultBanned|defaultTagsEl/.test(script));
  check('源码不再保留简介黑名单常量与判断分支', !/DESCRIPTION_BLACKLIST/.test(script));
  check('源码不再保留购买话术/平台名文字规则', !/PURCHASE_TEXT_PATTERNS/.test(script));
  check('源码不再包含语言筛选实现与面板控件', !/LANGUAGE_FILTER|detectLanguage|isOtherLanguage|ph-lang-filter|languageFilter/.test(script));
  check('源码不再保留商店域名表、内购标签例外表、短链域名表及相关辅助函数', !/PURCHASE_DOMAINS|ILLUSTRATION_PAID_TAGS_RAW|isPaidPromotionTag|LINK_PAT|hasSpamLink|matchPurchaseHref|matchPurchaseDomain/.test(script));
  check('源码不再保留超长标签无简介筛选及简介提取依赖', !/TAG_CHAR_LIMIT|MIN_DESC_CHARS|getDescriptionInfo|findGenericDescriptionInfo|descInfoFromEl|长标签无简介/.test(script));

  // ---------- 1. 初始扫描 ----------
  section('1. 初次加载：无内置标签黑名单，其它过滤规则仍生效');
  const visibleIds = [
    'nav-li', 'card-normal', 'card-baihe', 'card-black', 'card-gaylord', 'card-bl-jp',
    'card-futanari', 'card-longpress', 'card-select-span', 'card-persist', 'card-translated', 'card-legacy',
    'card-desc-zafan', 'card-spamlink', 'card-longtags'
  ];
  for (const id of visibleIds) {
    const s = await state(id);
    check(id + ' 保持可见', s && s.visible, s);
  }
  const hiddenExpected = {
    'card-desc-http': '购买推销：http'
  };
  for (const [id, reason] of Object.entries(hiddenExpected)) {
    const s = await state(id);
    check(id + ' 被隐藏（' + reason + '）', s && !s.visible && s.hidden && s.reason === reason, s);
  }
  check('初始 localStorage 无自定义标签', (await users()).length === 0);
  const initialList = await page.evaluate(() => window.__pixivHide.list());
  check('调试接口只返回自定义列表，没有默认标签列表', JSON.stringify(initialList) === '{"user":[]}', initialList);

  // ---------- 2. 匹配器 ----------
  section('2. 匹配器：任意关键词均按包含匹配（含短 ASCII 词）');
  const m = await page.evaluate(() => ({
    blBlack: window.__pixivHide.matches('black', 'bl'),
    blJp: window.__pixivHide.matches('オリジナルBL', 'bl'),
    blStandalone: window.__pixivHide.matches('BL', 'BL'),
    gaylord: window.__pixivHide.matches('gaylord', 'gay'),
    futa: window.__pixivHide.matches('futanari', 'futa'),
    cjk: window.__pixivHide.matches('百合漫画', '百合'),
    normalized: window.__pixivHide.matches('School_Swimsuit', 'school swimsuit'),
    nfkc: window.__pixivHide.matches('ＡＢＣ漫画', 'abc'),
    miss: window.__pixivHide.matches('原创日常', '百合'),
    emptyTag: window.__pixivHide.matches('', 'bl'),
    emptyKeyword: window.__pixivHide.matches('black', '')
  }));
  check('black 命中 bl（短词也是包含匹配）', m.blBlack === true, m);
  check('オリジナルBL 命中 bl', m.blJp === true, m);
  check('独立 BL 命中', m.blStandalone === true, m);
  check('gaylord 命中 gay（包含匹配）', m.gaylord === true, m);
  check('futanari 命中 futa（包含匹配）', m.futa === true, m);
  check('百合漫画 命中 百合', m.cjk === true, m);
  check('下划线/空格/大小写规范化', m.normalized === true, m);
  check('全角/大小写规范化后包含匹配', m.nfkc === true, m);
  check('不含关键词不命中', m.miss === false, m);
  check('空标签或空关键词不命中', m.emptyTag === false && m.emptyKeyword === false, m);

  // 端到端：手动添加自身就是旧内置词的标签，并验证子串命中
  check('可手动添加旧内置词 bl', await page.evaluate(() => window.__pixivHide.addTag('bl')));
  await sleep(150);
  s = await state('card-black');
  check('关键词 bl 命中标签 BLACK（子串）', s && !s.visible && s.reason === '标签：bl', s);
  s = await state('card-bl-jp');
  check('关键词 bl 命中标签 オリジナルBL', s && !s.visible && s.reason === '标签：bl', s);
  await page.evaluate(() => window.__pixivHide.removeTag('bl'));
  await sleep(150);
  check('移除 bl 后 BLACK 与 オリジナルBL 恢复可见', (await state('card-black')).visible && (await state('card-bl-jp')).visible);

  check('可手动添加旧内置词 百', await page.evaluate(() => window.__pixivHide.addTag('百')));
  await sleep(150);
  for (const id of ['card-baihe', 'card-translated', 'card-legacy']) {
    s = await state(id);
    check('关键词 百 通过显示文本或 href 原标签命中 ' + id, s && !s.visible && s.reason === '标签：百', s);
  }
  s = await state('nav-li');
  check('标签关键词只隐藏卡片，不隐藏导航', s && s.visible, s);
  s = await state('card-normal');
  check('不含关键词的卡片保持可见', s && s.visible, s);
  await page.evaluate(() => window.__pixivHide.removeTag('百'));
  await sleep(150);
  check('移除 百 后相关卡片恢复可见', (await state('card-baihe')).visible && (await state('card-translated')).visible && (await state('card-legacy')).visible);

  // ---------- 2.5 长串拆分 / 批量添加 ----------
  section('2.5 长串自动拆分与批量拉黑');
  const longAsciiSource = Array.from({ length: 52 }, (_, i) =>
    String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + (i % 26))).join('');
  const split = await page.evaluate(src => ({
    mixed: window.__pixivHide.splitKeywords('#百合,NTR、重口；オリジナルBL 调教/堕落｜扶她#futa'),
    dedup: window.__pixivHide.splitKeywords('NTR ntr ＮＴＲ，Ntr'),
    empty: window.__pixivHide.splitKeywords(' ，、；#  '),
    longAscii: window.__pixivHide.splitKeywords(src),
    longCjk: window.__pixivHide.splitKeywords('这是一个用于测试超长标签自动拆分功能的填充文字我们需要把这一整段没有标点的长串拆成多个关键词方便后续分别拉黑处理')
  }), longAsciiSource);
  const mixedExpected = ['百合', 'NTR', '重口', 'オリジナル', 'BL', '调教', '堕落', '扶她', 'futa'];
  check('按空格/中英文逗号顿号分号冒号斜杠竖线井号拆分', JSON.stringify(split.mixed) === JSON.stringify(mixedExpected), split.mixed);
  check('拆分时按规范化结果去重（大小写/全半角）', JSON.stringify(split.dedup) === JSON.stringify(['NTR']), split.dedup);
  check('只有分隔符时返回空列表', Array.isArray(split.empty) && split.empty.length === 0, split.empty);
  check('超长无分隔 ASCII 串被拆成多个不超过 40 字的片段', split.longAscii.length > 1 && split.longAscii.every(t => t.length <= 40) && split.longAscii.join('') === longAsciiSource, split.longAscii);
  check('超长无分隔中文串被拆成多个关键词片段', split.longCjk.length > 1 && split.longCjk.every(t => t.length > 0 && t.length <= 40), split.longCjk);

  const batchAdded = await page.evaluate(() => window.__pixivHide.addTags('BLACK、百合，futa'));
  await sleep(160);
  check('批量添加返回实际新增的关键词', JSON.stringify(batchAdded) === JSON.stringify(['BLACK', '百合', 'futa']), batchAdded);
  check('批量添加只写入一次并保持原顺序', JSON.stringify(await users()) === JSON.stringify(['BLACK', '百合', 'futa']), await users());
  for (const [id, kw] of [['card-black', 'BLACK'], ['card-baihe', '百合'], ['card-futanari', 'futa']]) {
    s = await state(id);
    check('批量关键词 ' + kw + ' 命中 ' + id, s && !s.visible && s.reason === '标签：' + kw, s);
  }
  toast = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    return { text: sh.getElementById('ph-toast-text').textContent, undoHidden: sh.getElementById('ph-undo').hidden };
  });
  check('批量拉黑提示新增数量并带撤销', !toast.undoHidden && toast.text.includes('3 个关键词') && toast.text.includes('BLACK'), toast);

  const mixedAdded = await page.evaluate(() => window.__pixivHide.addTags('black，重口、Futa，新关键词'));
  await sleep(160);
  check('批量添加跳过重复项（规范化比较）只新增未存在的关键词', JSON.stringify(mixedAdded) === JSON.stringify(['重口', '新关键词']), mixedAdded);
  check('混合重复项的批量结果顺序正确', JSON.stringify(await users()) === JSON.stringify(['BLACK', '百合', 'futa', '重口', '新关键词']), await users());
  toast = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    return { text: sh.getElementById('ph-toast-text').textContent, undoHidden: sh.getElementById('ph-undo').hidden };
  });
  check('部分重复时提示跳过数量', !toast.undoHidden && toast.text.includes('2 个关键词') && toast.text.includes('跳过 2 个重复项'), toast);

  await page.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-undo').click());
  await sleep(160);
  check('批量撤销只移除本次新增项，保留之前的关键词', JSON.stringify(await users()) === JSON.stringify(['BLACK', '百合', 'futa']), await users());
  for (const kw of ['BLACK', '百合', 'futa']) await page.evaluate(k => window.__pixivHide.removeTag(k), kw);
  await sleep(160);
  check('清理批量测试关键词后列表为空且卡片恢复', (await users()).length === 0 && (await state('card-black')).visible && (await state('card-baihe')).visible && (await state('card-futanari')).visible, await users());

  // ---------- 3. 动态新增卡片 ----------
  section('3. 动态新增卡片（SPA / 无限滚动）');
  await page.evaluate(() => window.__pixivHide.addTag('牛头'));
  await sleep(120);
  await page.evaluate(() => {
    const li = document.createElement('li');
    li.className = 'novel-card';
    li.id = 'card-dynamic';
    li.innerHTML = '<a class="title" href="/novel/show.php?id=99">动态卡片</a>' +
      '<div class="tag-container"><a class="tag" href="/tags/abc/novels">#牛头人</a></div>' +
      '<div class="description">动态添加卡片的简介文字。</div>';
    document.getElementById('works').appendChild(li);
  });
  await sleep(350);
  s = await state('card-dynamic');
  check('动态新增的卡片被关键词子串命中（标签：牛头人，关键词：牛头）', s && !s.visible && s.reason === '标签：牛头', s);
  await page.evaluate(() => window.__pixivHide.removeTag('牛头'));
  await sleep(150);
  s = await state('card-dynamic');
  check('移除关键词后动态卡片恢复可见', s && s.visible, s);

  // ---------- 4. 长按拉黑 ----------
  section('4. 长按标签拉黑');
  let box = await centerOf('#tag-for-longpress');
  await page.mouse.move(box.x, box.y);
  await sleep(60);
  await page.mouse.down();
  await sleep(820);
  await page.mouse.up();
  await sleep(160);

  check('长按后自定义列表包含「待拉黑标签」', JSON.stringify(await users()) === JSON.stringify(['待拉黑标签']), await users());
  s = await state('card-longpress');
  check('长按后对应卡片立即隐藏', s && !s.visible && s.reason === '标签：待拉黑标签', s);
  check('长按不会触发链接点击（__lastClicked 仍为 null）', (await page.evaluate(() => window.__lastClicked)) === null);
  check('页面未发生跳转', page.url() === URL, page.url());
  toast = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    return { hidden: sh.getElementById('ph-toast').hidden, text: sh.getElementById('ph-toast-text').textContent, undoHidden: sh.getElementById('ph-undo').hidden };
  });
  check('出现「已拉黑」提示并带撤销按钮', !toast.hidden && toast.text.includes('待拉黑标签') && toast.undoHidden === false, toast);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pixiv-hide-3.userTags') || '[]'));
  check('已写入 localStorage', JSON.stringify(stored) === JSON.stringify(['待拉黑标签']), stored);

  // 重复长按已拉黑标签（撤销后标签仍存在，此处用 API 验证去重）
  const dup = await page.evaluate(() => window.__pixivHide.addTag('待拉黑标签'));
  check('重复添加返回 false 且不重复入列', dup === false && (await users()).length === 1, { dup, list: await users() });
  await sleep(50);
  toast = await shadow(() => ({ text: document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-toast-text').textContent }));
  check('重复添加提示已在黑名单', toast.text.includes('已在自定义黑名单'), toast);

  // 撤销（先重新长按一次，让 toast 回到“已拉黑”状态再点撤销）
  await page.evaluate(() => { window.__pixivHide.removeTag('待拉黑标签'); });
  await sleep(120);
  box = await centerOf('#tag-for-longpress');
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  await sleep(760);
  await page.mouse.up();
  await sleep(120);
  toast = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    return { text: sh.getElementById('ph-toast-text').textContent, undoHidden: sh.getElementById('ph-undo').hidden };
  });
  check('再次长按后 toast 为已拉黑', toast.text.includes('已拉黑') && !toast.undoHidden, toast);
  await page.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-undo').click());
  await sleep(150);
  check('点撤销后自定义列表清空', (await users()).length === 0, await users());
  s = await state('card-longpress');
  check('点撤销后卡片恢复可见', s && s.visible, s);
  check('撤销后 localStorage 同步清空', (await page.evaluate(() => JSON.parse(localStorage.getItem('pixiv-hide-3.userTags') || '[]'))).length === 0);

  // 短按仍然正常触发点击
  await page.evaluate(() => { window.__lastClicked = null; });
  box = await centerOf('#tag-for-longpress');
  await page.mouse.click(box.x, box.y);
  await sleep(150);
  check('短按标签仍触发正常点击（不被拦截）', (await page.evaluate(() => window.__lastClicked)) === 'tag-for-longpress', await page.evaluate(() => window.__lastClicked));
  check('短按未加入黑名单', (await users()).length === 0);

  // 长按后移动 = 取消（模拟滚动/拖拽）
  box = await centerOf('#tag-for-longpress');
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  await sleep(90);
  await page.mouse.move(box.x + 80, box.y + 4, { steps: 6 });
  await sleep(750);
  await page.mouse.up();
  await sleep(120);
  check('按住后移动超过阈值不触发拉黑（可正常滚动/拖选）', (await users()).length === 0, await users());
  s = await state('card-longpress');
  check('移动取消后卡片仍可见', s && s.visible, s);

  // 长按非标签文字不触发
  box = await centerOf('#card-longpress .title');
  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  await sleep(800);
  await page.mouse.up();
  await sleep(120);
  check('长按非标签文字不加入黑名单', (await users()).length === 0, await users());

  // ---------- 5. 选中文字拉黑 ----------
  section('5. 选中标签文字 → 浮钮拉黑');
  // 5.1 span 型标签（非链接，旧版结构）
  let sbox = await centerOf('#span-for-select');
  await page.mouse.move(sbox.left + 1, sbox.top + sbox.height / 2);
  await page.mouse.down();
  await page.mouse.move(sbox.right - 1, sbox.top + sbox.height / 2, { steps: 14 });
  await sleep(60);
  await page.mouse.up();
  await sleep(450);
  let pill = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const el = sh.getElementById('ph-pill');
    const r = el.getBoundingClientRect();
    return { hidden: el.hidden, label: sh.getElementById('ph-pill-label').textContent, x: r.left + r.width / 2, y: r.top + r.height / 2, selection: String(window.getSelection()) };
  });
  check('选中 span 标签后出现浮动拉黑按钮', pill.hidden === false, pill);
  check('浮钮文字包含选中标签', pill.label.includes('选中拉黑测试'), pill);
  check('浮钮在可视区域内', pill.x > 0 && pill.x < 1280 && pill.y > 0 && pill.y < 1000, pill);
  await page.mouse.click(pill.x, pill.y);
  await sleep(300);
  check('点击浮钮后加入自定义列表', (await users()).includes('选中拉黑测试'), await users());
  s = await state('card-select-span');
  check('点击浮钮后对应卡片隐藏', s && !s.visible && s.reason === '标签：选中拉黑测试', s);
  pill = await shadow(() => ({ hidden: document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-pill').hidden }));
  check('点击后浮钮消失', pill.hidden === true, pill);

  // 5.2 链接型标签：只选中一部分也取完整标签
  sbox = await centerOf('#tag-partial');
  await page.mouse.move(sbox.left + 1, sbox.top + sbox.height / 2);
  await page.mouse.down();
  await page.mouse.move(sbox.right - 1, sbox.top + sbox.height / 2, { steps: 12 });
  await sleep(60);
  await page.mouse.up();
  await sleep(450);
  pill = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    return { hidden: sh.getElementById('ph-pill').hidden, label: sh.getElementById('ph-pill-label').textContent };
  });
  check('选中链接型标签后浮钮取完整标签名「原创」', pill.hidden === false && pill.label.includes('原创'), pill);
  await page.evaluate(() => window.getSelection().removeAllRanges());
  await sleep(350);
  pill = await shadow(() => ({ hidden: document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-pill').hidden }));
  check('取消选区后浮钮消失', pill.hidden === true, pill);

  // 5.3 超长选区不弹浮钮
  const bigSel = await page.evaluate(() => {
    const p = document.querySelector('#card-longtags .title') || document.body;
    const range = document.createRange();
    range.selectNodeContents(document.body);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    return String(sel).length;
  });
  await sleep(350);
  pill = await shadow(() => ({ hidden: document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-pill').hidden }));
  check('选中整页/超长文本（' + bigSel + ' 字符）不弹浮钮', bigSel > 300 && pill.hidden === true, pill);
  await page.evaluate(() => window.getSelection().removeAllRanges());
  await sleep(200);

  // ---------- 5.4 长按 / 拖选长串 → 自动拆词并批量拉黑 ----------
  section('5.4 长按或拖选长串：自动拆出关键词并批量拉黑');
  const baselineUsers = await users();
  check('5.4 开始前保留 5.1 添加的既有标签「选中拉黑测试」', JSON.stringify(baselineUsers) === JSON.stringify(['选中拉黑测试']), baselineUsers);
  const longPressSource = 'NTR，百合、调教；堕落｜扶她，重口，乱交，性转，轮奸，伪娘，媚黑，绿帽，滥交，群交';
  const longPressExpected = ['NTR', '百合', '调教', '堕落', '扶她', '重口', '乱交', '性转', '轮奸', '伪娘', '媚黑', '绿帽', '滥交', '群交'];
  await page.evaluate(src => {
    const li = document.createElement('li');
    li.className = 'novel-card';
    li.id = 'card-batch-longpress';
    li.innerHTML = '<a class="title" href="/novel/show.php?id=901">长串批量长按测试</a>' +
      '<div class="tag-container"><a class="tag" id="tag-batch-longpress" href="/tags/batch/novels"></a></div>' +
      '<div class="description">用于验证长按自动拆分并批量拉黑。</div>';
    li.querySelector('#tag-batch-longpress').textContent = '#' + src;
    document.getElementById('works').appendChild(li);
  }, longPressSource);
  await sleep(350);
  const longPressLen = await page.evaluate(() => document.getElementById('tag-batch-longpress').textContent.length);
  check('长按测试标签原文超过 40 字（旧版会直接忽略）', longPressLen > 40, longPressLen);
  let bb = await centerOf('#tag-batch-longpress');
  await page.mouse.move(bb.x, bb.y);
  await sleep(60);
  await page.mouse.down();
  await sleep(820);
  await page.mouse.up();
  await sleep(220);
  check('长按长标签后自动拆出全部关键词，且保留既有标签', JSON.stringify(await users()) === JSON.stringify(baselineUsers.concat(longPressExpected)), await users());
  s = await state('card-batch-longpress');
  check('长按批量拉黑后对应卡片被首个关键词隐藏', s && !s.visible && s.reason === '标签：NTR', s);
  s = await state('card-baihe');
  check('批量关键词中的「百合」也立即生效', s && !s.visible && s.reason === '标签：百合', s);
  toast = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    return { text: sh.getElementById('ph-toast-text').textContent, undoHidden: sh.getElementById('ph-undo').hidden };
  });
  check('长按批量拉黑提示 14 个关键词并带撤销', !toast.undoHidden && toast.text.includes('14 个关键词') && toast.text.includes('NTR'), toast);
  await page.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-undo').click());
  await sleep(180);
  check('批量撤销只移除新增项，保留既有标签并恢复卡片', JSON.stringify(await users()) === JSON.stringify(baselineUsers) && (await state('card-batch-longpress')).visible && (await state('card-baihe')).visible, await users());

  const selectSource = 'NTR，百合、调教；堕落｜扶她，重口，乱交，性转，轮奸，伪娘，媚黑，绿帽，滥交，群交，牛头人，绿母';
  const selectExpected = ['NTR', '百合', '调教', '堕落', '扶她', '重口', '乱交', '性转', '轮奸', '伪娘', '媚黑', '绿帽', '滥交', '群交', '牛头人', '绿母'];
  await sleep(1000); // 等长按后的 click 抑制窗口结束
  await page.evaluate(src => {
    const p = document.createElement('p');
    p.id = 'batch-select-text';
    p.textContent = src;
    document.body.appendChild(p);
    p.scrollIntoView({ block: 'center' });
    const range = document.createRange();
    range.selectNodeContents(p);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    document.dispatchEvent(new Event('selectionchange'));
  }, selectSource);
  await sleep(400);
  pill = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const el = sh.getElementById('ph-pill');
    const r = el.getBoundingClientRect();
    return { hidden: el.hidden, label: sh.getElementById('ph-pill-label').textContent, title: el.title, x: r.left + r.width / 2, y: r.top + r.height / 2, selection: String(window.getSelection()).length };
  });
  check('拖选超过 40 字（实际 ' + pill.selection + ' 字）的长串仍出现浮钮并显示关键词数量', pill.hidden === false && pill.selection > 40 && pill.label.includes('16 个关键词'), pill);
  check('浮钮提示包含拆分预览', pill.title === selectExpected.join('、'), pill.title);
  await page.mouse.click(pill.x, pill.y);
  await sleep(300);
  check('点击浮钮后选区长串被拆分并全部加入黑名单，且保留既有标签', JSON.stringify(await users()) === JSON.stringify(baselineUsers.concat(selectExpected)), await users());
  s = await state('card-baihe');
  check('拖选批量拉黑中的「百合」立即隐藏对应卡片', s && !s.visible && s.reason === '标签：百合', s);
  toast = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    return { text: sh.getElementById('ph-toast-text').textContent, undoHidden: sh.getElementById('ph-undo').hidden };
  });
  check('拖选批量拉黑提示 16 个关键词并带撤销', !toast.undoHidden && toast.text.includes('16 个关键词'), toast);
  await page.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-undo').click());
  await sleep(180);
  check('撤销拖选批量拉黑后只保留既有标签、卡片恢复且浮钮不再误弹', JSON.stringify(await users()) === JSON.stringify(baselineUsers) && (await state('card-baihe')).visible && (await shadow(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-pill').hidden)) === true, await users());
  await page.evaluate(() => { window.getSelection().removeAllRanges(); const p = document.getElementById('batch-select-text'); if (p) p.remove(); });
  await sleep(160);

  // ---------- 6. 管理面板 ----------
  section('6. 管理面板');
  const fab = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const r = sh.getElementById('ph-fab').getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(fab.x, fab.y);
  await sleep(120);
  let pinfo = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    return {
      hidden: sh.getElementById('ph-panel').hidden,
      userChips: Array.from(sh.querySelectorAll('#ph-user-tags .chip')).map(c => c.querySelector('.chip-t').textContent),
      userRemoveBtns: sh.querySelectorAll('#ph-user-tags .chip-x').length,
      hasDefaultSection: !!sh.querySelector('#ph-default-tags, #ph-default-count, .chips-default'),
      hint: sh.querySelector('.panel-hint').textContent,
      hasLanguageUI: !!sh.querySelector('#ph-lang-filter, #ph-lang-info, .lang-box')
    };
  });
  check('点悬浮按钮打开面板', pinfo.hidden === false, pinfo);
  check('面板列出自定义标签（含移除按钮）', JSON.stringify(pinfo.userChips) === JSON.stringify(['选中拉黑测试']) && pinfo.userRemoveBtns === 1, pinfo);
  check('面板不再展示内置黑名单，只保留自定义关键词', pinfo.hasDefaultSection === false && pinfo.hint.includes('关键词'), pinfo);
  check('面板不再包含语言过滤开关或语言信息', pinfo.hasLanguageUI === false, pinfo);
  const intervalInit = await page.evaluate(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const el = sh.getElementById('ph-artwork-interval');
    return { value: el.value, min: el.min, max: el.max, hint: sh.querySelector('.setting-hint').textContent, diag: window.__pixivHide.diagnose().artworkIntervalMs };
  });
  check('面板显示插画轮询间隔，默认 800ms、允许 0–1500ms、提示推荐 500–1200ms', intervalInit.value === '800' && intervalInit.min === '0' && intervalInit.max === '1500' && intervalInit.diag === 800 && intervalInit.hint.includes('0–1500ms') && intervalInit.hint.includes('默认 800ms') && intervalInit.hint.includes('500–1200ms'), intervalInit);
  const intervalSet = await page.evaluate(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    sh.getElementById('ph-artwork-interval').value = '1000';
    sh.getElementById('ph-artwork-interval-save').click();
    return { stored: localStorage.getItem('pixiv-hide-3.metaIntervalMs'), value: sh.getElementById('ph-artwork-interval').value, diag: window.__pixivHide.diagnose().artworkIntervalMs, toast: sh.getElementById('ph-toast-text').textContent };
  });
  check('在悬浮球面板填写 1000ms 并保存后写入设置且立即生效', intervalSet.stored === '1000' && intervalSet.value === '1000' && intervalSet.diag === 1000 && intervalSet.toast.includes('1000ms'), intervalSet);
  const intervalClamp = await page.evaluate(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    sh.getElementById('ph-artwork-interval').value = '5000';
    sh.getElementById('ph-artwork-interval-save').click();
    return { stored: localStorage.getItem('pixiv-hide-3.metaIntervalMs'), value: sh.getElementById('ph-artwork-interval').value, diag: window.__pixivHide.diagnose().artworkIntervalMs, toast: sh.getElementById('ph-toast-text').textContent };
  });
  check('填写超过 1500ms 的间隔会夹到上限并提示允许范围', intervalClamp.stored === '1500' && intervalClamp.value === '1500' && intervalClamp.diag === 1500 && intervalClamp.toast.includes('0–1500ms'), intervalClamp);
  const intervalZero = await page.evaluate(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    sh.getElementById('ph-artwork-interval').value = '0';
    sh.getElementById('ph-artwork-interval-save').click();
    return { stored: localStorage.getItem('pixiv-hide-3.metaIntervalMs'), value: sh.getElementById('ph-artwork-interval').value, diag: window.__pixivHide.diagnose().artworkIntervalMs, toast: sh.getElementById('ph-toast-text').textContent };
  });
  check('允许填写 0ms（不额外等待但仍串行）并提示推荐范围', intervalZero.stored === '0' && intervalZero.value === '0' && intervalZero.diag === 0 && intervalZero.toast.includes('500–1200ms'), intervalZero);
  await page.evaluate(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    sh.getElementById('ph-artwork-interval').value = '800';
    sh.getElementById('ph-artwork-interval-save').click();
  });
  await sleep(80);

  await page.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.querySelector('#ph-user-tags .chip-x').click());
  await sleep(180);
  check('点 × 移除自定义标签', (await users()).length === 0, await users());
  s = await state('card-select-span');
  check('移除后卡片恢复可见', s && s.visible, s);
  pinfo = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    return { empty: !!sh.querySelector('#ph-user-tags .empty'), hidden: sh.getElementById('ph-panel').hidden };
  });
  check('面板列表同步刷新为空态', pinfo.empty === true && pinfo.hidden === false, pinfo);

  // 手动输入添加
  await page.evaluate(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    sh.getElementById('ph-input').value = '手动标签';
    sh.getElementById('ph-add-btn').click();
  });
  await sleep(150);
  check('面板手动输入可添加标签', JSON.stringify(await users()) === JSON.stringify(['手动标签']), await users());
  check('添加后输入框清空', (await shadow(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-input').value)) === '');

  // 清空 + 撤销
  await page.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-clear').click());
  await sleep(150);
  toast = await shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    return { text: sh.getElementById('ph-toast-text').textContent, undoHidden: sh.getElementById('ph-undo').hidden, user: window.__pixivHide.list().user };
  });
  check('清空自定义后列表为空并给出撤销', toast.user.length === 0 && toast.text.includes('已清空') && !toast.undoHidden, toast);
  await page.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-undo').click());
  await sleep(150);
  check('清空后撤销可恢复', JSON.stringify(await users()) === JSON.stringify(['手动标签']), await users());
  await page.evaluate(() => window.__pixivHide.removeTag('手动标签'));
  await sleep(100);
  check('清理后自定义为空', (await users()).length === 0);

  // 旧内置词已删除，现在可按普通关键词手动添加与移除
  const def = await page.evaluate(() => window.__pixivHide.addTag('百合'));
  await sleep(120);
  toast = await shadow(() => ({ text: document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-toast-text').textContent }));
  s = await state('card-baihe');
  check('旧内置词「百合」可作为普通自定义关键词添加', def === true && JSON.stringify(await users()) === JSON.stringify(['百合']) && toast.text.includes('已拉黑'), { def, toast, user: await users() });
  check('手动添加「百合」后对应卡片隐藏', s && !s.visible && s.reason === '标签：百合', s);
  await page.evaluate(() => window.__pixivHide.removeTag('百合'));
  await sleep(120);
  s = await state('card-baihe');
  check('移除「百合」后卡片恢复可见', s && s.visible && (await users()).length === 0, s);

  // Escape / Alt+B
  await page.keyboard.press('Escape');
  await sleep(100);
  check('Escape 关闭面板', (await shadow(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-panel').hidden)) === true);
  await page.keyboard.down('Alt');
  await page.keyboard.press('b');
  await page.keyboard.up('Alt');
  await sleep(100);
  check('Alt+B 打开面板', (await shadow(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-panel').hidden)) === false);
  await page.keyboard.press('Escape');
  await sleep(80);

  // ---------- 6.5 悬浮球自由拖动 ----------
  section('6.5 悬浮球自由拖动、点击区分、边界限制与位置记忆');
  const fabState = () => shadow(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const el = sh.getElementById('ph-fab');
    const r = el.getBoundingClientRect();
    return {
      left: r.left, top: r.top, width: r.width, height: r.height,
      x: r.left + r.width / 2, y: r.top + r.height / 2,
      inlineLeft: el.style.left, inlineTop: el.style.top,
      dragging: el.classList.contains('dragging'),
      panelHidden: sh.getElementById('ph-panel').hidden
    };
  });
  let fb = await fabState();
  const dragDx = 120 - fb.left;
  const dragDy = 150 - fb.top;
  await page.mouse.move(fb.x, fb.y);
  await page.mouse.down();
  await page.mouse.move(fb.x + dragDx, fb.y + dragDy, { steps: 12 });
  let fbMid = await fabState();
  check('按住悬浮球拖动时进入 dragging 状态并实时跟随指针', fbMid.dragging === true && Math.abs(fbMid.left - 120) <= 2 && Math.abs(fbMid.top - 150) <= 2, fbMid);
  await page.mouse.up();
  await sleep(60);
  fb = await fabState();
  check('松开后悬浮球停在拖到的位置，right/bottom 改为 auto', Math.abs(fb.left - 120) <= 2 && Math.abs(fb.top - 150) <= 2 && fb.inlineLeft !== '' && fb.inlineTop !== '' && fb.dragging === false, fb);
  check('拖动结束不会误触发打开面板', fb.panelHidden === true, fb);
  const fabStored = await page.evaluate(() => JSON.parse(localStorage.getItem('pixiv-hide-3.fabPos') || 'null'));
  check('悬浮球位置写入 localStorage', fabStored && Math.abs(fabStored.x - 120) <= 2 && Math.abs(fabStored.y - 150) <= 2, fabStored);
  await sleep(40);
  await page.mouse.click(fb.x, fb.y);
  await sleep(120);
  check('拖动后普通点击仍可打开面板', (await fabState()).panelHidden === false);
  await page.keyboard.press('Escape');
  await sleep(80);

  // 拖出视口时应被限制在可视区域内
  fb = await fabState();
  await page.mouse.move(fb.x, fb.y);
  await page.mouse.down();
  await page.mouse.move(5000, 5000, { steps: 8 });
  await page.mouse.up();
  await sleep(60);
  const bounds = await page.evaluate(() => ({ vw: window.innerWidth, vh: window.innerHeight }));
  fb = await fabState();
  check('拖到视口之外会被夹在可视区域边缘', fb.left + fb.width <= bounds.vw - 4 + 1 && fb.top + fb.height <= bounds.vh - 4 + 1 && fb.left >= 4 - 1 && fb.top >= 4 - 1, { fb, bounds });

  // ---------- 6.6 自定义标签过多时的面板滚动与折叠 ----------
  section('6.6 面板标题固定、滚动不带动页面、自定义标签折叠');
  const manyPanelTags = Array.from({ length: 60 }, (_, i) => '折叠测试' + String(i).padStart(2, '0'));
  await page.evaluate(tags => {
    window.scrollTo(0, 0);
    tags.forEach(t => window.__pixivHide.addTag(t));
  }, manyPanelTags);
  await sleep(260);
  await page.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-fab').click());
  await sleep(160);
  const panelMetrics = () => page.evaluate(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const panel = sh.getElementById('ph-panel');
    const head = sh.querySelector('.panel-head');
    const close = sh.getElementById('ph-close');
    const tags = sh.getElementById('ph-user-tags');
    const toggle = sh.getElementById('ph-tags-toggle');
    const pr = panel.getBoundingClientRect();
    const hr = head.getBoundingClientRect();
    const cr = close.getBoundingClientRect();
    const pcs = getComputedStyle(panel);
    const hcs = getComputedStyle(head);
    const tcs = getComputedStyle(tags);
    return {
      hidden: panel.hidden, scrollTop: panel.scrollTop, scrollHeight: panel.scrollHeight, clientHeight: panel.clientHeight,
      overflowY: pcs.overflowY, overscrollY: pcs.overscrollBehaviorY || pcs.overscrollBehavior, touchScrolling: pcs.webkitOverflowScrolling,
      headPosition: hcs.position, panelTop: pr.top, headTop: hr.top, headBottom: hr.bottom,
      closeTop: cr.top, closeBottom: cr.bottom, closeRight: cr.right, panelRight: pr.right,
      windowY: window.scrollY, docHeight: document.documentElement.scrollHeight,
      tagsHidden: tags.hidden || tcs.display === 'none', tagsDisplay: tcs.display,
      chipCount: tags.querySelectorAll('.chip').length, countText: sh.getElementById('ph-user-count').textContent,
      toggleText: toggle.textContent, toggleExpanded: toggle.getAttribute('aria-expanded'), toggleLabel: toggle.getAttribute('aria-label'),
      stored: localStorage.getItem('pixiv-hide-3.tagsCollapsed')
    };
  });
  let pm = await panelMetrics();
  check('自定义标签很多时面板可独立纵向滚动，顶部标题栏保持 sticky', !pm.hidden && pm.scrollHeight > pm.clientHeight + 100 && pm.overflowY === 'auto' && pm.overscrollY === 'contain' && pm.headPosition === 'sticky' && pm.chipCount === 60 && pm.countText.includes('60'), pm);
  const initialHeadTop = pm.headTop;
  const initialCloseTop = pm.closeTop;
  const closeCenter = { x: (pm.closeRight - 10), y: (pm.closeTop + pm.closeBottom) / 2 };
  await page.mouse.move(closeCenter.x, closeCenter.y);
  await page.mouse.wheel({ deltaY: 900 });
  await sleep(220);
  pm = await panelMetrics();
  check('在右上角关闭按钮附近下滑只滚动面板内容，不带动底层页面', pm.scrollTop > 0 && pm.windowY === 0 && Math.abs(pm.headTop - initialHeadTop) <= 1 && Math.abs(pm.closeTop - initialCloseTop) <= 1, { initialHeadTop, initialCloseTop, pm });
  check('滚到列表底部时右上角关闭按钮仍固定在原位', Math.abs(pm.headTop - pm.panelTop - 1) <= 2 && pm.closeTop >= pm.panelTop && pm.closeBottom <= pm.headBottom + 1 && pm.closeRight <= pm.panelRight, { before: pm.headTop, after: pm.headTop, pm });
  const headerTopSticky = pm.headTop;
  await page.mouse.wheel({ deltaY: 20000 });
  await sleep(320);
  pm = await panelMetrics();
  check('到达面板底部后继续下滑不穿透到页面，页头与关闭按钮不跟随移走', pm.scrollTop > 0 && pm.scrollTop + pm.clientHeight >= pm.scrollHeight - 2 && pm.windowY === 0 && Math.abs(pm.headTop - headerTopSticky) <= 1 && pm.closeTop >= pm.panelTop && pm.closeBottom <= pm.headBottom + 1, pm);
  const collapsed = await page.evaluate(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const toggle = sh.getElementById('ph-tags-toggle');
    toggle.click();
    const tags = sh.getElementById('ph-user-tags');
    const panel = sh.getElementById('ph-panel');
    return {
      hidden: tags.hidden, display: getComputedStyle(tags).display, chips: tags.querySelectorAll('.chip').length,
      count: sh.getElementById('ph-user-count').textContent, toggleText: toggle.textContent,
      expanded: toggle.getAttribute('aria-expanded'), label: toggle.getAttribute('aria-label'),
      stored: localStorage.getItem('pixiv-hide-3.tagsCollapsed'), panelHeight: panel.getBoundingClientRect().height
    };
  });
  check('点“收起”隐藏自定义标签列表但保留数量，按钮变为“展开”并持久化', collapsed.hidden === true && collapsed.display === 'none' && collapsed.chips === 60 && collapsed.count.includes('60') && collapsed.toggleText === '展开' && collapsed.expanded === 'false' && collapsed.label.includes('展开') && collapsed.stored === '1' && collapsed.panelHeight < pm.clientHeight - 100, collapsed);
  const collapsedRefresh = await page.evaluate(() => {
    window.__pixivHide.addTag('折叠期间新增');
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const tags = sh.getElementById('ph-user-tags');
    const toggle = sh.getElementById('ph-tags-toggle');
    const whileCollapsed = { hidden: tags.hidden, count: sh.getElementById('ph-user-count').textContent, text: toggle.textContent };
    window.__pixivHide.removeTag('折叠期间新增');
    toggle.click();
    const expanded = { hidden: tags.hidden, display: getComputedStyle(tags).display, chips: tags.querySelectorAll('.chip').length, text: toggle.textContent, expanded: toggle.getAttribute('aria-expanded'), stored: localStorage.getItem('pixiv-hide-3.tagsCollapsed') };
    toggle.click();
    return { whileCollapsed, expanded, recollapsed: tags.hidden && toggle.textContent === '展开' };
  });
  check('折叠期间列表刷新仍保持收起，点“展开”恢复全部标签并更新状态', collapsedRefresh.whileCollapsed.hidden === true && collapsedRefresh.whileCollapsed.count.includes('61') && collapsedRefresh.whileCollapsed.text === '展开' && collapsedRefresh.expanded.hidden === false && collapsedRefresh.expanded.display === 'flex' && collapsedRefresh.expanded.chips === 60 && collapsedRefresh.expanded.text === '收起' && collapsedRefresh.expanded.expanded === 'true' && collapsedRefresh.expanded.stored === '0' && collapsedRefresh.recollapsed === true, collapsedRefresh);

  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(280);
  const fbReload = await fabState();
  const savedAfterClamp = await page.evaluate(() => JSON.parse(localStorage.getItem('pixiv-hide-3.fabPos') || 'null'));
  check('刷新后从 localStorage 恢复上次拖动位置', savedAfterClamp && Math.abs(fbReload.left - savedAfterClamp.x) <= 2 && Math.abs(fbReload.top - savedAfterClamp.y) <= 2, { fbReload, savedAfterClamp });
  const collapsedAfterReload = await page.evaluate(() => {
    window.__pixivHide.rescan();
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    sh.getElementById('ph-fab').click();
    const tags = sh.getElementById('ph-user-tags');
    const toggle = sh.getElementById('ph-tags-toggle');
    const state = { hidden: tags.hidden, display: getComputedStyle(tags).display, text: toggle.textContent, expanded: toggle.getAttribute('aria-expanded'), stored: localStorage.getItem('pixiv-hide-3.tagsCollapsed'), count: sh.getElementById('ph-user-count').textContent };
    toggle.click();
    return state;
  });
  check('刷新后自定义标签仍保持收起，点“展开”后恢复全部标签', collapsedAfterReload.hidden === true && collapsedAfterReload.display === 'none' && collapsedAfterReload.text === '展开' && collapsedAfterReload.expanded === 'false' && collapsedAfterReload.stored === '1' && collapsedAfterReload.count.includes('60'), collapsedAfterReload);
  const expandedAfterReload = await page.evaluate(tags => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const state = { hidden: sh.getElementById('ph-user-tags').hidden, display: getComputedStyle(sh.getElementById('ph-user-tags')).display, text: sh.getElementById('ph-tags-toggle').textContent, stored: localStorage.getItem('pixiv-hide-3.tagsCollapsed') };
    tags.forEach(t => window.__pixivHide.removeTag(t));
    return state;
  }, manyPanelTags);
  check('刷新后展开按钮可用，测试标签清理完成', expandedAfterReload.hidden === false && expandedAfterReload.display === 'flex' && expandedAfterReload.text === '收起' && expandedAfterReload.stored === '0' && (await users()).length === 0, expandedAfterReload);
  await page.evaluate(() => localStorage.removeItem('pixiv-hide-3.fabPos'));

  // ---------- 7. 持久化 ----------
  section('7. localStorage 持久化 / 刷新后仍生效');
  const added = await page.evaluate(() => window.__pixivHide.addTag('持久标签'));
  await sleep(150);
  s = await state('card-persist');
  check('API 添加「持久标签」后卡片隐藏', added === true && s && !s.visible && s.reason === '标签：持久标签', s);
  await page.evaluate(() => { const el = document.querySelector('#card-persist'); if (el) el.scrollIntoView({ block: 'center' }); });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(250);
  check('刷新后自定义列表保持', JSON.stringify(await users()) === JSON.stringify(['持久标签']), await users());
  s = await state('card-persist');
  check('刷新后卡片仍被隐藏', s && !s.visible && s.reason === '标签：持久标签', s);
  await page.evaluate(() => window.__pixivHide.removeTag('持久标签'));
  await sleep(150);
  s = await state('card-persist');
  check('刷新后仍可移除并恢复卡片', s && s.visible, s);

  // ---------- 8. 跨标签页同步 ----------
  section('8. 多标签页同步');
  const page2 = await browser.newPage();
  await page2.evaluateOnNewDocument(script);
  await page2.goto(URL, { waitUntil: 'load' });
  await page2.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await page2.evaluate(() => window.__pixivHide.addTag('跨页标签'));
  let synced = true;
  try {
    await page.waitForFunction(() => window.__pixivHide.list().user.includes('跨页标签'), { timeout: 3000 });
  } catch (e) { synced = false; }
  check('另一标签页添加后，本页黑名单同步更新', synced, await users());
  await page2.evaluate(() => window.__pixivHide.removeTag('跨页标签'));
  let syncedRemove = true;
  try {
    await page.waitForFunction(() => !window.__pixivHide.list().user.includes('跨页标签'), { timeout: 3000 });
  } catch (e) { syncedRemove = false; }
  check('另一标签页移除后，本页同步移除', syncedRemove, await users());
  await page2.close();

  // ---------- 8.5 新版 Pixiv DOM（按真实 pixiv.net 小说标签页复刻） ----------
  section('8.5 新版 Pixiv 卡片结构（Tailwind/Charcoal 重构后，按真实页面 DOM 复刻）');
  const liveErrors = [];
  const lp = await browser.newPage();
  lp.on('pageerror', err => liveErrors.push(String(err && err.message || err)));
  lp.on('console', msg => { if (msg.type() === 'error') liveErrors.push('console.error: ' + msg.text()); });
  await lp.evaluateOnNewDocument(script);
  await lp.goto(URL + 'live/tags/%E7%99%BE%E5%90%88/novels', { waitUntil: 'load' });
  await lp.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(250);
  const liveState = id => lp.evaluate(id => {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { display: cs.display, visible: cs.display !== 'none', hidden: el.dataset.phHidden === '1', reason: el.dataset.phReason || '' };
  }, id);
  let ls;
  for (const id of ['live-normal', 'live-long-desc', 'live-black', 'live-longpress', 'live-nav', 'live-purchase-benign', 'live-purchase-zh', 'live-baihe', 'live-baihe-href', 'live-desc-zafan', 'live-long']) {
    const ls = await liveState(id);
    check('新版：无内置黑名单，' + id + ' 初始保持可见', ls && ls.visible, ls);
  }
  check('新版：超长标签且无简介的卡片不再被隐藏', (await liveState('live-long')).visible === true);
  for (const id of ['live-purchase-booth']) {
    const ls = await liveState(id);
    check('新版：' + id + ' 因小说正文含 http(s) 链接被隐藏（' + (ls && ls.reason) + '）', ls && !ls.visible && ls.hidden && ls.reason === '购买推销：http', ls);
  }
  check('新版：仅含购买话术、没有商店链接/域名时保持可见（live-purchase-zh）', (await liveState('live-purchase-zh')).visible);
  await lp.evaluate(() => window.__pixivHide.addTag('百'));
  await sleep(180);
  ls = await liveState('live-baihe');
  check('新版：关键词「百」按子串隐藏标签「百合」', ls && !ls.visible && ls.reason === '标签：百', ls);
  ls = await liveState('live-baihe-href');
  check('新版：关键词「百」按子串命中 href 中的原标签「百合」', ls && !ls.visible && ls.reason === '标签：百', ls);
  check('新版：标签关键词不误隐藏正常卡片与侧栏', (await liveState('live-normal')).visible && (await liveState('live-nav')).visible);
  await lp.evaluate(() => window.__pixivHide.removeTag('百'));
  await sleep(180);
  check('新版：移除关键词后相关卡片恢复可见', (await liveState('live-baihe')).visible && (await liveState('live-baihe-href')).visible);

  await lp.evaluate(() => document.getElementById('live-tag-for-longpress').scrollIntoView({ block: 'center' }));
  await sleep(220);
  const lb = await lp.evaluate(() => { const r = document.getElementById('live-tag-for-longpress').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await lp.mouse.move(lb.x, lb.y);
  await sleep(60);
  await lp.mouse.down();
  await sleep(820);
  await lp.mouse.up();
  await sleep(180);
  let liveUsers = await lp.evaluate(() => window.__pixivHide.list().user);
  ls = await liveState('live-longpress');
  check('新版：长按标签拉黑生效且卡片隐藏', liveUsers.includes('待拉黑标签') && ls && !ls.visible && ls.reason === '标签：待拉黑标签', { liveUsers, ls });
  check('新版：长按不触发标签跳转', (await lp.evaluate(() => window.__lastClicked)) === null);
  await lp.evaluate(() => window.__pixivHide.removeTag('待拉黑标签'));
  await sleep(180);
  ls = await liveState('live-longpress');
  check('新版：撤销后卡片恢复可见', ls && ls.visible, ls);

  // 动态新增新版卡片
  await lp.evaluate(() => window.__pixivHide.addTag('牛头'));
  await sleep(120);
  await lp.evaluate(() => {
    const src = document.getElementById('live-longpress');
    const clone = src.cloneNode(true);
    clone.id = 'live-dynamic';
    clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
    const a = clone.querySelector('.gtm-novel-searchpage-result-tag');
    a.textContent = '牛头人';
    a.setAttribute('href', '/tags/abc/novels');
    clone.style.display = '';
    src.parentElement.appendChild(clone);
  });
  await sleep(350);
  ls = await liveState('live-dynamic');
  check('新版：动态新增卡片被关键词子串自动隐藏（标签：牛头人，关键词：牛头）', ls && !ls.visible && ls.reason === '标签：牛头', ls);
  await lp.evaluate(() => window.__pixivHide.removeTag('牛头'));
  await sleep(180);
  ls = await liveState('live-dynamic');
  check('新版：移除关键词后动态卡片恢复可见', ls && ls.visible, ls);
  check('新版：页面无运行时错误', liveErrors.length === 0, liveErrors);

  // 结果很少的页面上，侧栏/头部标签不应让整个页面容器被误判成卡片
  const sp = await browser.newPage();
  await sp.evaluateOnNewDocument(script);
  await sp.goto(URL + 'live-sparse/tags/%E7%99%BE%E5%90%88/novels', { waitUntil: 'load' });
  await sp.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(250);
  const sparse = await sp.evaluate(() => {
    const root = document.getElementById('sparse-root');
    const card = document.getElementById('sparse-card');
    const nav = document.getElementById('sparse-nav');
    return {
      rootDisplay: getComputedStyle(root).display,
      rootHidden: root.dataset.phHidden === '1',
      cardDisplay: getComputedStyle(card).display,
      navDisplay: getComputedStyle(nav).display
    };
  });
  check('稀疏结果页：页面容器不被误隐藏', sparse.rootDisplay !== 'none' && !sparse.rootHidden, sparse);
  check('稀疏结果页：唯一卡片与侧栏保持可见', sparse.cardDisplay !== 'none' && sparse.navDisplay !== 'none', sparse);
  await sp.close();
  await lp.close();

  // ---------- 8.6 小说 http 一刀切 / 插画商店域名过滤 ----------
  section('8.6 小说购买过滤：全文或链接含 http(s) 一刀切；插画不做内购/域名过滤');
  const pp = await browser.newPage();
  const purchaseErrors = [];
  pp.on('pageerror', err => purchaseErrors.push(String(err && err.message || err)));
  pp.on('console', msg => { if (msg.type() === 'error') purchaseErrors.push('console.error: ' + msg.text()); });
  await pp.evaluateOnNewDocument(script);
  await pp.goto(URL + 'purchase/tags/test/novels', { waitUntil: 'load' });
  await pp.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(250);
  const pstate = id => pp.evaluate(id => {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { display: cs.display, visible: cs.display !== 'none', hidden: el.dataset.phHidden === '1', reason: el.dataset.phReason || '' };
  }, id);
  for (const id of ['p-benign-story', 'p-benign-complete', 'p-benign-english', 'p-benign-support', 'p-benign-none', 'p-long-desc-nobuylink', 'p-booth-text', 'p-dlsite', 'p-fanbox', 'p-pixivfanbox', 'p-english', 'p-aifadian', 'p-paid-unlock', 'p-purchase-text-only', 'p-booth-domaintxt', 'p-domain-in-body-text']) {
    const ps = await pstate(id);
    check('小说全文和链接都没有 http，保持可见：' + id, ps && ps.visible, ps);
  }
  const novelHttpHidden = ['p-booth-href', 'p-link-in-card', 'p-aifadian-href', 'p-aifadian-text-domain', 'p-booth-subdomain', 'p-fake-domain', 'p-obfuscated-http-text', 'p-obfuscated-mega-body'];
  for (const id of novelHttpHidden) {
    const ps = await pstate(id);
    check('小说全文/卡内链接含 http(s) 即隐藏（不区分是否商店域名）：' + id + '（' + (ps && ps.reason) + '）', ps && !ps.visible && ps.hidden && ps.reason === '购买推销：http', ps);
  }
  const ph = await pp.evaluate(() => ({
    empty: window.__pixivHide.purchaseHit('故事发生在一间旧书店里。'),
    emptyEnglish: window.__pixivHide.purchaseHit('She wants to buy a gift for her friend.'),
    href: window.__pixivHide.purchaseHit('详情请点这里', ['https://booth.pm/ja/items/1']),
    fanboxText: window.__pixivHide.purchaseHit('pixivFANBOXで続きを公開'),
    dmmText: window.__pixivHide.purchaseHit('DMMで配信中'),
    textDomain: window.__pixivHide.purchaseHit('通販は booth.pm/ja/items/1 です'),
    zhText: window.__pixivHide.purchaseHit('点击购买完整版，支持正版，欢迎赞助。'),
    aifadianName: window.__pixivHide.purchaseHit('喜欢的话可以去爱发电支持我。'),
    aifadianHref: window.__pixivHide.purchaseHit('支持作者', ['https://afdian.com/a/creator']),
    aifadianTextDomain: window.__pixivHide.purchaseHit('更多内容见 afdian.net/a/creator'),
    subdomainHref: window.__pixivHide.purchaseHit('查看店铺', ['https://shop.booth.pm/items/123']),
    uppercaseTextDomain: window.__pixivHide.purchaseHit('店铺：BOOTH.PM/items/1'),
    fakeTextDomain: window.__pixivHide.purchaseHit('参考 https://booth.pm.evil.example/item 和 https://notbooth.pm/item'),
    queryOnlyHref: window.__pixivHide.purchaseHit('点这里', ['https://example.com/redirect?to=https://booth.pm']),
    plainHttp: window.__pixivHide.purchaseHit('详情见 http 开头的链接'),
    httpsText: window.__pixivHide.purchaseHit('请看 https://example.com/foo'),
    obfuscatedHmiko: window.__pixivHide.purchaseHit('【网盘链接】htt去ps://hm掉iko.c中om/p/11文020'),
    obfuscatedMega: window.__pixivHide.purchaseHit('【网盘链接】htt去ps://me掉ga.nz/fi中le/Tx4文VkBJS'),
    mixedWithoutHttp: window.__pixivHide.purchaseHit('这是一个 test 文本，只有 hm 和 iko 等英文字符。'),
    illusPlainHttp: window.__pixivHide.purchaseHit('普通外链 https://example.com/foo', [], true),
    illusObfuscated: window.__pixivHide.purchaseHit('【网盘链接】htt去ps://hm掉iko.c中om/p/11文020', [], true),
    illusNonShopHref: window.__pixivHide.purchaseHit('详情请点这里', ['https://example.com/foo'], true),
    illusBoothHref: window.__pixivHide.purchaseHit('详情请点这里', ['https://booth.pm/ja/items/1'], true),
    illusAifadianHref: window.__pixivHide.purchaseHit('支持作者', ['https://afdian.com/a/creator'], true),
    illusAifadianText: window.__pixivHide.purchaseHit('更多内容见 afdian.net/a/creator', [], true),
    illusSubdomainText: window.__pixivHide.purchaseHit('店铺 shop.booth.pm/items/123', [], true),
    illusFakeText: window.__pixivHide.purchaseHit('参考 https://booth.pm.evil.example/item 和 https://notbooth.pm/item', [], true),
    illusQueryHref: window.__pixivHide.purchaseHit('点这里', ['https://example.com/redirect?to=https://booth.pm'], true)
  }));
  check('小说 http 一刀切：不含 http 的无害文字/裸域名/中英混排返回空', ph.empty === '' && ph.emptyEnglish === '' && ph.fanboxText === '' && ph.dmmText === '' && ph.textDomain === '' && ph.zhText === '' && ph.aifadianName === '' && ph.aifadianTextDomain === '' && ph.uppercaseTextDomain === '' && ph.mixedWithoutHttp === '', ph);
  check('小说 http 一刀切：全文出现 http 或任意 http(s) 链接即命中', ph.href === 'http' && ph.plainHttp === 'http' && ph.httpsText === 'http' && ph.aifadianHref === 'http' && ph.subdomainHref === 'http' && ph.fakeTextDomain === 'http' && ph.queryOnlyHref === 'http' && ph.obfuscatedHmiko === 'http' && ph.obfuscatedMega === 'http', ph);
  check('插画不因任何 http、内购/商店链接、被干扰字拆开的网盘链接被购买过滤隐藏', ph.illusPlainHttp === '' && ph.illusNonShopHref === '' && ph.illusBoothHref === '' && ph.illusAifadianHref === '' && ph.illusAifadianText === '' && ph.illusSubdomainText === '' && ph.illusObfuscated === '', ph);
  check('插画购买过滤对伪装域名与普通/查询参数链接一律返回空', ph.illusFakeText === '' && ph.illusQueryHref === '', ph);
  check('购买过滤页无运行时错误', purchaseErrors.length === 0, purchaseErrors);
  await pp.close();

  // ---------- 8.7 改版卡片结构：不依赖固定类名 + 强化隐藏 ----------
  section('8.7 改版/手机端通用识别：无 gtm、无 old/sc 类名也能隐藏');
  const modernErrors = [];
  const mp = await browser.newPage();
  mp.on('pageerror', err => modernErrors.push(String(err && err.message || err)));
  mp.on('console', msg => { if (msg.type() === 'error') modernErrors.push('console.error: ' + msg.text()); });
  await mp.evaluateOnNewDocument(script);
  await mp.goto(URL + 'modern/tags/test/novels', { waitUntil: 'load' });
  await mp.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(350);
  const modernState = id => mp.evaluate(id => {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { display: cs.display, visible: cs.display !== 'none', hidden: el.dataset.phHidden === '1', reason: el.dataset.phReason || '' };
  }, id);
  for (const id of ['modern-keep', 'modern-keep2', 'modern-ja']) {
    const ms = await modernState(id);
    check('改版卡片：无规则命中的卡片 ' + id + ' 保持可见（语言筛选已删除）', ms && ms.visible && !ms.hidden, ms);
  }
  let ms = await modernState('modern-domain');
  check('改版小说卡片：全文/链接含 http(s) 即隐藏', ms && !ms.visible && ms.reason === '购买推销：http', ms);
  let diag = await mp.evaluate(() => window.__pixivHide.diagnose());
  check('诊断接口识别出 5 张通用卡片并统计隐藏原因（小说 http），中文环境报告 zh', diag.version === '4.11.0' && diag.cards === 5 && diag.genericCards === 5 && diag.hiddenCards === 1 && diag.reasons['购买推销：http'] === 1 && Object.keys(diag.reasons).length === 1 && diag.hideStyleReady === true && diag.language === 'zh' && !('languageFilter' in diag), diag);
  check('静态通用卡片内容不误隐藏侧栏标签', (await mp.evaluate(() => getComputedStyle(document.getElementById('modern-sidebar')).display)) !== 'none' && !(await mp.evaluate(() => document.getElementById('modern-sidebar').dataset.phHidden === '1')));

  check('给改版卡片添加关键词「屏蔽」成功', (await mp.evaluate(() => window.__pixivHide.addTag('屏蔽'))) === true);
  await sleep(180);
  ms = await modernState('modern-hide');
  check('改版卡片：关键词包含匹配隐藏标签含「待屏蔽标签」的整张卡片', ms && !ms.visible && ms.reason === '标签：屏蔽', ms);
  await mp.evaluate(() => {
    const el = document.getElementById('modern-hide');
    el.style.setProperty('display', 'flex');
    el.style.setProperty('color', 'red');
  });
  await sleep(80);
  ms = await modernState('modern-hide');
  check('页面框架重写 inline display 后仍被 !important 兜底样式隐藏', ms && !ms.visible && ms.display === 'none', ms);
  await mp.evaluate(() => window.__pixivHide.removeTag('屏蔽'));
  await sleep(180);
  ms = await modernState('modern-hide');
  check('移除关键词后恢复卡片并清除强制隐藏（之前 inline flex 不被残留覆盖）', ms && ms.visible && !ms.hidden, ms);

  await mp.evaluate(() => window.__pixivHide.addTag('动态'));
  await sleep(100);
  await mp.evaluate(() => {
    const wrap = document.createElement('div');
    wrap.innerHTML = '<div class="outer"><div class="b2" id="modern-dynamic">' +
      '<div class="x9"><a href="/novel/show.php?id=5099">后来加载的新卡片</a></div>' +
      '<ul class="r3"><li><a href="/tags/dynamic/novels">#动态卡片标签词</a></li></ul>' +
      '<div class="tx"><span>这是后来加载的中文正文预览，用来验证动态节点自动隐藏。</span></div>' +
      '</div></div>';
    document.getElementById('modern-root').appendChild(wrap);
  });
  await sleep(400);
  ms = await modernState('modern-dynamic');
  check('动态新增的改版卡片无需固定类名也被自动识别并隐藏', ms && !ms.visible && ms.reason === '标签：动态', ms);
  diag = await mp.evaluate(() => window.__pixivHide.diagnose());
  check('动态新增后诊断卡片数为 6、隐藏 2（商店/标签）', diag.cards === 6 && diag.genericCards === 6 && diag.hiddenCards === 2, diag);
  await mp.evaluate(() => window.__pixivHide.removeTag('动态'));
  await sleep(120);
  check('清理动态测试关键词，避免跨页面残留', (await mp.evaluate(() => window.__pixivHide.list().user.length)) === 0);
  check('改版/移动端识别专项无运行时错误', modernErrors.length === 0, modernErrors);
  await mp.close();

  // ---------- 8.8 插画黑名单与内购标签例外 ----------
  section('8.8 插画：普通标签黑名单生效，内购/推广标签不参与插画匹配');
  const artErrors = [];
  const ap = await browser.newPage();
  ap.on('pageerror', err => artErrors.push(String(err && err.message || err)));
  ap.on('console', msg => { if (msg.type() === 'error') artErrors.push('console.error: ' + msg.text()); });
  await ap.evaluateOnNewDocument(script);
  await ap.goto(URL + 'illustration/artworks', { waitUntil: 'load' });
  await ap.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(300);
  const artState = id => ap.evaluate(id => {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { display: cs.display, visible: cs.display !== 'none', hidden: el.dataset.phHidden === '1', reason: el.dataset.phReason || '' };
  }, id);
  for (const id of ['art-keep', 'art-normal-black', 'art-paid-only', 'art-paid-and-black', 'art-keep2', 'novel-booth']) {
    const as = await artState(id);
    check('插画夹具初始无关键词命中时保持可见：' + id, as && as.visible, as);
  }
  let artDiag = await ap.evaluate(() => window.__pixivHide.diagnose());
  check('通用识别同时找到 5 张插画卡片 + 1 张小说卡片', artDiag.cards === 6 && artDiag.genericCards === 6 && artDiag.hiddenCards === 0, artDiag);

  check('添加普通关键词「屏蔽」', (await ap.evaluate(() => window.__pixivHide.addTag('屏蔽'))) === true);
  await sleep(180);
  for (const id of ['art-normal-black', 'art-paid-and-black']) {
    const as = await artState(id);
    check('插画普通标签含关键词「屏蔽」时整张卡片隐藏：' + id, as && !as.visible && as.reason === '标签：屏蔽', as);
  }
  for (const id of ['art-keep', 'art-paid-only', 'art-keep2', 'novel-booth']) {
    const as = await artState(id);
    check('不含普通命中标签的卡片保持可见：' + id, as && as.visible, as);
  }
  await ap.evaluate(() => window.__pixivHide.removeTag('屏蔽'));
  await sleep(180);

  const paidKeywords = ['booth', 'fanbox', '有料', '依頼'];
  const paidAdded = await ap.evaluate(list => window.__pixivHide.addTags(list.join(',')), paidKeywords);
  await sleep(220);
  check('批量添加内购/推广关键词成功', JSON.stringify(paidAdded) === JSON.stringify(paidKeywords), paidAdded);
  for (const id of ['art-keep', 'art-normal-black', 'art-keep2']) {
    const as = await artState(id);
    check('不含用户关键词的插画保持可见：' + id, as && as.visible, as);
  }
  for (const id of ['art-paid-only', 'art-paid-and-black', 'novel-booth']) {
    const as = await artState(id);
    check('自定义黑名单对所有标签一视同仁（含 BOOTH 等内购标签）：' + id, as && !as.visible && as.reason === '标签：booth', as);
  }
  const novelAs = await artState('novel-booth');
  check('小说卡片同样因自定义关键词 #BOOTH 被隐藏', novelAs && !novelAs.visible && novelAs.reason === '标签：booth', novelAs);
  artDiag = await ap.evaluate(() => window.__pixivHide.diagnose());
  check('内购标签无例外后诊断：6 张卡片中 3 张因关键词 booth 隐藏', artDiag.cards === 6 && artDiag.hiddenCards === 3 && artDiag.reasons['标签：booth'] === 3, artDiag);
  for (const kw of paidKeywords) await ap.evaluate(k => window.__pixivHide.removeTag(k), kw);
  await sleep(180);
  const novelBack = await artState('novel-booth');
  const residualTags = await ap.evaluate(() => window.__pixivHide.list().user);
  check('移除内购关键词后小说恢复可见且无残留关键词', novelBack && novelBack.visible && residualTags.length === 0, { novelBack, residualTags });

  // 作品详情页（单张作品 + 标签详情）：同样执行标签过滤，但不发起任何元数据请求
  await ap.evaluate(() => window.__pixivHide.addTag('屏蔽'));
  await sleep(160);
  check('列表页上关键词「屏蔽」会隐藏对应插画', (await artState('art-normal-black')).hidden === true);
  await ap.goto(URL + 'artworks/7002', { waitUntil: 'load' });
  await ap.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(320);
  const detailState = () => ap.evaluate(() => {
    const el = document.getElementById('detail-main');
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      path: location.pathname,
      display: cs.display,
      visible: cs.display !== 'none',
      hidden: el.dataset.phHidden === '1',
      reason: el.dataset.phReason || '',
      tags: window.__pixivHide.list().user,
      hiddenNodes: document.querySelectorAll('[data-ph-hidden]').length
    };
  });
  let detailInfo = await detailState();
  check('插画详情页 /artworks/7002 标签命中「屏蔽」时隐藏作品主体', detailInfo && detailInfo.path === '/artworks/7002' && !detailInfo.visible && detailInfo.hidden && detailInfo.reason === '标签：屏蔽' && detailInfo.hiddenNodes === 1, detailInfo);
  await ap.evaluate(() => window.__pixivHide.removeTag('屏蔽'));
  await sleep(160);
  detailInfo = await detailState();
  check('详情页移除关键词后作品主体恢复显示', detailInfo && detailInfo.visible && !detailInfo.hidden && detailInfo.hiddenNodes === 0, detailInfo);
  await ap.evaluate(() => window.__pixivHide.addTags('booth,有料'));
  await sleep(160);
  detailInfo = await detailState();
  check('详情页同样没有内购标签例外：自定义关键词命中 BOOTH/有料 即隐藏', detailInfo && !detailInfo.visible && detailInfo.reason === '标签：booth', detailInfo);
  await ap.evaluate(() => { window.__pixivHide.removeTag('booth'); window.__pixivHide.removeTag('有料'); });
  await sleep(160);
  detailInfo = await detailState();
  check('移除内购名称关键词后详情页恢复显示', detailInfo && detailInfo.visible, detailInfo);
  await ap.evaluate(() => window.__pixivHide.addTag('原创'));
  await sleep(160);
  detailInfo = await detailState();
  check('详情页普通标签命中「原创」时隐藏作品主体', detailInfo && !detailInfo.visible && detailInfo.reason === '标签：原创', detailInfo);
  for (const kw of ['原创', 'booth', '有料']) await ap.evaluate(k => window.__pixivHide.removeTag(k), kw);
  await sleep(160);
  check('详情页插画过滤未主动发起任何 /ajax/illust 请求', Object.keys(artworkApiHits).length === 0, artworkApiHits);
  check('插画过滤专项无运行时错误', artErrors.length === 0, artErrors);
  await ap.close();

  // ---------- 8.8.1 2026 新插画搜索卡片：DOM 不含标签时从同源元数据补全 ----------
  section('8.8.1 2026 新插画搜索页：卡片无标签 DOM，从页面自身响应提取元数据（不额外请求）');
  const searchErrors = [];
  const spg = await browser.newPage();
  spg.on('pageerror', err => searchErrors.push(String(err && err.message || err)));
  spg.on('console', msg => { if (msg.type() === 'error') searchErrors.push('console.error: ' + msg.text()); });
  await spg.evaluateOnNewDocument(script);
  await spg.goto(URL + 'art-search/artworks', { waitUntil: 'load' });
  await spg.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(320);
  const sState = id => spg.evaluate(id => {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { display: cs.display, visible: cs.display !== 'none', hidden: el.dataset.phHidden === '1', reason: el.dataset.phReason || '', tagLinks: el.querySelectorAll('a[href*="/tags/"]').length };
  }, id);
  for (const id of ['s-7001', 's-7002', 's-7003', 's-7004', 's-7005']) {
    const ss = await sState(id);
    check('搜索卡片 ' + id + ' 初始可见且 DOM 内没有任何标签链接', ss && ss.visible && ss.tagLinks === 0, ss);
  }
  let searchDiag = await spg.evaluate(() => window.__pixivHide.diagnose());
  check('无标签 DOM 时仍识别出 5 张插画搜索卡片', searchDiag.cards === 5 && searchDiag.hiddenCards === 0, searchDiag);
  for (const id of ['7001', '7002', '7003', '7004', '7005']) delete artworkApiHits[id];
  const searchHitsBefore = searchApiHits.count;
  check('页面自身的搜索响应已被加载（用于验证只旁路读取）', searchHitsBefore >= 1 && await spg.evaluate(() => !!(window.__testSearchData && window.__testSearchData.body)), searchHitsBefore);

  check('添加普通关键词「屏蔽」立即用已提取元数据评估', (await spg.evaluate(() => window.__pixivHide.addTag('屏蔽'))) === true);
  await spg.waitForFunction(() => {
    const a = document.getElementById('s-7002');
    const b = document.getElementById('s-7004');
    return a && b && a.dataset.phHidden === '1' && b.dataset.phHidden === '1';
  }, { timeout: 6000 });
  await sleep(120);
  for (const id of ['s-7002', 's-7004']) {
    const ss = await sState(id);
    check('卡片 DOM 没有标签，但元数据标签含「待屏蔽」→ 搜索页整卡隐藏：' + id, ss && !ss.visible && ss.reason === '标签：屏蔽', ss);
  }
  for (const id of ['s-7001', 's-7003', 's-7005']) {
    const ss = await sState(id);
    check('元数据里不含关键词的插画卡片保持可见：' + id, ss && ss.visible, ss);
  }
  const hitsFirst = Object.fromEntries(['7001', '7002', '7003', '7004', '7005'].map(id => [id, artworkApiHits[id] || 0]));
  check('脚本不主动请求任何 /ajax/illust/{id}，只读取搜索页已有响应', Object.values(hitsFirst).every(n => n === 0) && searchApiHits.count === searchHitsBefore, { hitsFirst, searchApiHits });

  await spg.evaluate(() => window.__pixivHide.removeTag('屏蔽'));
  await sleep(180);
  check('移除关键词后无标签卡片恢复可见，且不新增任何请求', (await sState('s-7002')).visible && (await sState('s-7004')).visible && ['7001', '7002', '7003', '7004', '7005'].every(id => !artworkApiHits[id]) && searchApiHits.count === searchHitsBefore);

  const searchPaid = ['booth', 'fanbox', '有料', '依頼'];
  await spg.evaluate(list => window.__pixivHide.addTags(list.join(',')), searchPaid);
  await sleep(240);
  for (const id of ['s-7001', 's-7002', 's-7005']) {
    const ss = await sState(id);
    check('元数据标签不含当前自定义关键词时保持可见：' + id, ss && ss.visible, ss);
  }
  for (const id of ['s-7003', 's-7004']) {
    const ss = await sState(id);
    check('元数据取得的 BOOTH/FANBOX/有料/依頼 等标签按普通关键词正常隐藏：' + id, ss && !ss.visible && ss.reason === '标签：booth', ss);
  }
  check('后续新增关键词时继续复用内存缓存，不产生请求', ['7001', '7002', '7003', '7004', '7005'].every(id => !artworkApiHits[id]) && searchApiHits.count === searchHitsBefore, artworkApiHits);
  for (const kw of searchPaid) await spg.evaluate(k => window.__pixivHide.removeTag(k), kw);
  await sleep(160);
  for (const id of ['7001', '7002', '7003', '7004', '7005']) delete artworkApiHits[id];

  await spg.evaluate(() => window.__pixivHide.addTag('屏蔽'));
  await sleep(180);
  check('复用内存缓存时再次隐藏命中插画，不新增任何请求', (await sState('s-7002')).hidden === true && (await sState('s-7004')).hidden === true && ['7001', '7002', '7003', '7004', '7005'].every(id => !artworkApiHits[id]) && searchApiHits.count === searchHitsBefore);
  await spg.goto(URL + 'artworks/7001', { waitUntil: 'load' });
  await spg.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(320);
  const detailSearchInfo = await spg.evaluate(() => ({
    path: location.pathname,
    tags: window.__pixivHide.list().user,
    targetHidden: document.getElementById('detail-main').dataset.phHidden === '1',
    reason: document.getElementById('detail-main').dataset.phReason || '',
    hidden: document.querySelectorAll('[data-ph-hidden]').length
  }));
  check('从搜索页进入 /artworks/数字 详情页同样屏蔽，且不额外请求元数据', detailSearchInfo.path === '/artworks/7001' && detailSearchInfo.tags.includes('屏蔽') && detailSearchInfo.targetHidden && detailSearchInfo.reason === '标签：屏蔽' && detailSearchInfo.hidden === 1 && ['7001', '7002', '7003', '7004', '7005'].every(id => !artworkApiHits[id]) && searchApiHits.count === searchHitsBefore, { detailSearchInfo, artworkApiHits, searchHitsBefore });
  await spg.evaluate(() => window.__pixivHide.removeTag('屏蔽'));
  await sleep(100);
  check('无标签插画搜索专项无运行时错误', searchErrors.length === 0, searchErrors);
  await spg.close();

  // ---------- 8.8.2 /illustrations/ 路径 + React 已有页面数据提取 ----------
  section('8.8.2 /illustrations/ 新路径与 React 已有数据：无标签 DOM、无 AJAX 也能过滤');
  const reactErrors = [];
  const rpg = await browser.newPage();
  rpg.on('pageerror', err => reactErrors.push(String(err && err.message || err)));
  rpg.on('console', msg => { if (msg.type() === 'error') reactErrors.push('console.error: ' + msg.text()); });
  const searchHitsBeforeReact = searchApiHits.count;
  await rpg.evaluateOnNewDocument(script);
  await rpg.goto(URL + 'art-react/artworks', { waitUntil: 'load' });
  await rpg.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(320);
  const rState = id => rpg.evaluate(id => {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { display: cs.display, visible: cs.display !== 'none', hidden: el.dataset.phHidden === '1', reason: el.dataset.phReason || '', tagLinks: el.querySelectorAll('a[href*="/tags/"]').length };
  }, id);
  check('React 夹具初始两张卡片可见且没有标签链接', (await rState('r-8801')).visible && (await rState('r-8802')).visible && (await rState('r-8801')).tagLinks === 0 && (await rState('r-8802')).tagLinks === 0);
  let reactDiag = await rpg.evaluate(() => window.__pixivHide.diagnose());
  check('从 React fiber memoizedProps 提取到两张作品元数据并识别出卡片', reactDiag.cards === 2 && reactDiag.artworkMetaCount >= 2 && reactDiag.hiddenCards === 0, reactDiag);
  await rpg.evaluate(() => window.__pixivHide.addTag('屏蔽'));
  await sleep(200);
  let rs = await rState('r-8801');
  check('/illustrations/数字 卡片按 React 元数据标签隐藏', rs && !rs.visible && rs.reason === '标签：屏蔽', rs);
  rs = await rState('r-8802');
  check('/artworks/数字 卡片同样从 React 元数据隐藏', rs && !rs.visible && rs.reason === '标签：屏蔽', rs);
  check('React 数据提取路径没有任何额外网络请求', Object.keys(artworkApiHits).length === 0 && searchApiHits.count === searchHitsBeforeReact, { artworkApiHits, searchApiHits, searchHitsBeforeReact });
  await rpg.evaluate(() => window.__pixivHide.removeTag('屏蔽'));
  await sleep(160);
  await rpg.evaluate(() => window.__pixivHide.addTag('booth'));
  await sleep(160);
  rs = await rState('r-8802');
  check('React 元数据里的 BOOTH 作为普通标签，被自定义关键词命中即隐藏', rs && !rs.visible && rs.reason === '标签：booth', rs);
  await rpg.evaluate(() => window.__pixivHide.removeTag('booth'));
  await sleep(100);
  check('React 数据提取专项无运行时错误', reactErrors.length === 0, reactErrors);
  await rpg.close();

  // ---------- 8.8.3 页面完全没有标签数据时的视口低速兜底 ----------
  section('8.8.3 页面数据/React 数据都没有时：只对进入视口的插画串行低速补取标签');
  const fallbackErrors = [];
  const fpg = await browser.newPage();
  fpg.on('pageerror', err => fallbackErrors.push(String(err && err.message || err)));
  fpg.on('console', msg => { if (msg.type() === 'error') fallbackErrors.push('console.error: ' + msg.text()); });
  await fpg.evaluateOnNewDocument(script);
  await fpg.goto(URL + 'art-fallback/artworks', { waitUntil: 'load' });
  await fpg.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(320);
  const fState = id => fpg.evaluate(id => {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { display: cs.display, visible: cs.display !== 'none', hidden: el.dataset.phHidden === '1', reason: el.dataset.phReason || '', tagLinks: el.querySelectorAll('a[href*="/tags/"]').length };
  }, id);
  delete artworkApiHits['9901'];
  delete artworkApiHits['9902'];
  check('兜底夹具初始可见、无标签 DOM，且未添加关键词时不发请求', (await fState('f-9901')).visible && (await fState('f-9902')).visible && (await fState('f-9901')).tagLinks === 0 && !artworkApiHits['9901'] && !artworkApiHits['9902']);
  check('兜底队列实际使用默认 800ms 间隔', (await fpg.evaluate(() => window.__pixivHide.diagnose().artworkIntervalMs)) === 800);
  await fpg.evaluate(() => window.__pixivHide.addTag('屏蔽'));
  await fpg.waitForFunction(() => {
    const a = document.getElementById('f-9901');
    const b = document.getElementById('f-9902');
    return a && b && a.dataset.phHidden === '1' && b.dataset.phHidden === '1';
  }, { timeout: 7000 });
  await sleep(120);
  let fs = await fState('f-9901');
  check('兜底补取元数据后标签含「待屏蔽」的插画一被隐藏', fs && !fs.visible && fs.reason === '标签：屏蔽', fs);
  fs = await fState('f-9902');
  check('兜底补取元数据后标签含「待屏蔽」的插画二被隐藏', fs && !fs.visible && fs.reason === '标签：屏蔽', fs);
  check('仅对两张视口插画各补取一次元数据', artworkApiHits['9901'] === 1 && artworkApiHits['9902'] === 1, artworkApiHits);
  await fpg.evaluate(() => window.__pixivHide.removeTag('屏蔽'));
  await sleep(180);
  await fpg.evaluate(() => window.__pixivHide.addTag('booth'));
  await sleep(180);
  fs = await fState('f-9902');
  check('兜底元数据里的 BOOTH 作为普通标签，被自定义关键词命中即隐藏', fs && !fs.visible && fs.reason === '标签：booth', fs);
  check('后续关键词变化复用缓存，不再新增请求', artworkApiHits['9901'] === 1 && artworkApiHits['9902'] === 1, artworkApiHits);
  await fpg.evaluate(() => window.__pixivHide.removeTag('booth'));
  await sleep(100);
  check('视口兜底专项无运行时错误', fallbackErrors.length === 0, fallbackErrors);
  await fpg.close();

  // ---------- 8.8 屏蔽规则读取范围：只有小说 http 过滤读取简介/正文 ----------
  section('8.8 屏蔽规则读取范围：标签规则只看标签，只有小说 http 看简介/正文/标题文本');
  const scopeErrors = [];
  const scopePage = await browser.newPage();
  scopePage.on('pageerror', err => scopeErrors.push(String(err && err.message || err)));
  scopePage.on('console', msg => { if (msg.type() === 'error') scopeErrors.push('console.error: ' + msg.text()); });
  await scopePage.evaluateOnNewDocument(script);
  await scopePage.goto(URL + 'rules-scope/', { waitUntil: 'load' });
  await scopePage.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(250);
  const scopeState = id => scopePage.evaluate(id => {
    const el = document.getElementById(id);
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { display: cs.display, visible: cs.display !== 'none', hidden: el.dataset.phHidden === '1', reason: el.dataset.phReason || '' };
  }, id);
  const scopeInitial = {};
  for (const id of ['scope-novel-free-text', 'scope-novel-tag-hit', 'scope-novel-http-desc', 'scope-novel-http-body', 'scope-novel-no-hit', 'scope-art-free-text', 'scope-art-tag-hit']) scopeInitial[id] = await scopeState(id);
  check('无关键词时：简介/正文含 http 的小说被 http 规则隐藏', !scopeInitial['scope-novel-http-desc'].visible && scopeInitial['scope-novel-http-desc'].reason === '购买推销：http' && !scopeInitial['scope-novel-http-body'].visible && scopeInitial['scope-novel-http-body'].reason === '购买推销：http', scopeInitial);
  check('无关键词时：其余小说和插画（含标题/说明里的 http）都保持可见', scopeInitial['scope-novel-free-text'].visible && scopeInitial['scope-novel-tag-hit'].visible && scopeInitial['scope-novel-no-hit'].visible && scopeInitial['scope-art-free-text'].visible && scopeInitial['scope-art-tag-hit'].visible, scopeInitial);
  await scopePage.evaluate(() => window.__pixivHide.addTag('仅正文词'));
  await sleep(220);
  const scopeAfter = {};
  for (const id of Object.keys(scopeInitial)) scopeAfter[id] = await scopeState(id);
  check('关键词只写在小说标题/作者/简介/正文：不命中标签黑名单，卡片保持可见', scopeAfter['scope-novel-free-text'].visible && !scopeAfter['scope-novel-free-text'].hidden && scopeAfter['scope-novel-free-text'].reason === '', scopeAfter['scope-novel-free-text']);
  check('只有真实标签含关键词的小说和插画才因标签原因隐藏', !scopeAfter['scope-novel-tag-hit'].visible && scopeAfter['scope-novel-tag-hit'].reason === '标签：仅正文词' && !scopeAfter['scope-art-tag-hit'].visible && scopeAfter['scope-art-tag-hit'].reason === '标签：仅正文词', scopeAfter);
  check('插画即使标题含关键词、说明含关键词或 http 字样，也保持可见', scopeAfter['scope-art-free-text'].visible && !scopeAfter['scope-art-free-text'].hidden && scopeAfter['scope-art-free-text'].reason === '', scopeAfter['scope-art-free-text']);
  check('加入关键词后，小说仍只因自身简介/正文含 http 被 http 规则隐藏', !scopeAfter['scope-novel-http-desc'].visible && scopeAfter['scope-novel-http-desc'].reason === '购买推销：http' && !scopeAfter['scope-novel-http-body'].visible && scopeAfter['scope-novel-http-body'].reason === '购买推销：http' && scopeAfter['scope-novel-no-hit'].visible, scopeAfter);
  const scopeDiag = await scopePage.evaluate(() => window.__pixivHide.diagnose());
  check('诊断原因仅有标签：仅正文词与购买推销：http 两类', scopeDiag.hiddenCards === 4 && scopeDiag.reasons['标签：仅正文词'] === 2 && scopeDiag.reasons['购买推销：http'] === 2 && Object.keys(scopeDiag.reasons).length === 2, scopeDiag);
  await scopePage.evaluate(() => window.__pixivHide.removeTag('仅正文词'));
  await sleep(200);
  check('移除关键词后只有标签命中的卡片恢复，http 命中的小说仍保持隐藏', (await scopeState('scope-novel-free-text')).visible && (await scopeState('scope-novel-tag-hit')).visible && (await scopeState('scope-art-tag-hit')).visible && !(await scopeState('scope-novel-http-desc')).visible && !(await scopeState('scope-novel-http-body')).visible);
  check('规则范围专项无运行时错误', scopeErrors.length === 0, scopeErrors);
  await scopePage.close();

  // ---------- 8.8 手机端运行范围 ----------
  section('8.9 仅手机端运行：PC 桌面 UA 在 www.pixiv.net 直接退出');
  const guardHtml = fixtureModern.toString('utf8');
  const openGuardPage = async (url, userAgent) => {
    const pg = await browser.newPage();
    if (userAgent) await pg.setUserAgent(userAgent);
    await pg.setRequestInterception(true);
    pg.on('request', req => {
      if (req.isNavigationRequest() && req.frame() === pg.mainFrame()) {
        req.respond({ status: 200, contentType: 'text/html; charset=utf-8', body: guardHtml });
      } else req.abort();
    });
    await pg.evaluateOnNewDocument(script);
    await pg.goto(url, { waitUntil: 'load' });
    return pg;
  };
  const pcReal = await openGuardPage('https://www.pixiv.net/novel/');
  await sleep(350);
  const pcInfo = await pcReal.evaluate(() => ({
    host: location.hostname,
    ran: typeof window.__pixivHide !== 'undefined',
    hiddenNodes: document.querySelectorAll('[data-ph-hidden]').length,
    hasHideStyle: !!document.getElementById('pixiv-hide-3-page-style'),
    cards: document.querySelectorAll('.b2').length
  }));
  check('PC 的 www.pixiv.net 页面不初始化脚本、不隐藏卡片、不注入样式', pcInfo.host === 'www.pixiv.net' && pcInfo.ran === false && pcInfo.hiddenNodes === 0 && pcInfo.hasHideStyle === false && pcInfo.cards === 5, pcInfo);
  await pcReal.close();

  const mw = await openGuardPage('https://www.pixiv.net/novel/', 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36');
  await mw.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(300);
  const mwInfo = await mw.evaluate(() => ({
    host: location.hostname,
    version: window.__pixivHide.version,
    hidden: document.querySelectorAll('[data-ph-hidden]').length,
    domainHidden: document.getElementById('modern-domain').dataset.phReason || ''
  }));
  check('手机 UA 访问 www.pixiv.net 仍正常运行并隐藏含 http(s) 的小说卡片', mwInfo.host === 'www.pixiv.net' && mwInfo.version === '4.11.0' && mwInfo.hidden === 1 && mwInfo.domainHidden === '购买推销：http', mwInfo);
  await mw.close();

  const mh = await openGuardPage('https://m.pixiv.net/novel/');
  await mh.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(300);
  const mhInfo = await mh.evaluate(() => ({
    host: location.hostname,
    version: window.__pixivHide.version,
    hidden: document.querySelectorAll('[data-ph-hidden]').length,
    domainHidden: document.getElementById('modern-domain').dataset.phReason || ''
  }));
  check('m.pixiv.net 移动域名直接启用脚本', mhInfo.host === 'm.pixiv.net' && mhInfo.version === '4.11.0' && mhInfo.hidden === 1 && mhInfo.domainHidden === '购买推销：http', mhInfo);
  await mh.close();

  // ---------- 8.8 手机触屏版小说详情页：正文在 .novel-details-view，不在 main/#root ----------
  section('8.8 小说详情页按标签黑名单 / http(s) 两类规则过滤正文主体');
  const ndErrors = [];
  const ndPage = await browser.newPage();
  ndPage.on('pageerror', err => ndErrors.push(String(err && err.message || err)));
  await ndPage.evaluateOnNewDocument(script);
  const ndUrl = URL + 'novel/show.php?id=29918142';
  await ndPage.goto(ndUrl, { waitUntil: 'load' });
  await ndPage.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(220);
  const novelDetailState = () => ndPage.evaluate(() => {
    const d = document.getElementById('novel-detail');
    const cs = getComputedStyle(d);
    const logs = window.__pixivHide.logs();
    const outside = document.getElementById('outside-detail');
    let fabVisible = false;
    try { const fr = document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-fab').getBoundingClientRect(); fabVisible = fr.width > 0 && fr.height > 0; } catch (e) {}
    return {
      hidden: d.dataset.phHidden === '1', reason: d.dataset.phReason || '', display: cs.display,
      text: (d.innerText || '').replace(/\s+/g, ' ').trim(), hasMain: !!document.querySelector('main, [role="main"]'), hasRoot: !!document.getElementById('root') || !!document.getElementById('app'),
      outsideVisible: getComputedStyle(outside).display !== 'none', bodyVisible: getComputedStyle(document.body).display !== 'none', fabVisible,
      logs, diag: window.__pixivHide.diagnose()
    };
  });
  let nd = await novelDetailState();
  check('触屏版小说详情页没有 main/#root 时仍识别 .novel-details-view 为过滤主体', nd.hasMain === false && nd.hasRoot === false && nd.text.includes('https://fk360.xyz/links/demo') && nd.hidden && nd.display === 'none', nd);
  check('小说详情页简介里的 jump.php 外链按显示文本中的 http(s) 命中并整块隐藏，原因记录 http', nd.reason === '购买推销：http' && nd.logs.length === 1 && nd.logs[0].reason === 'http' && nd.logs[0].url === ndUrl, nd.logs);
  check('只隐藏小说详情主体，不隐藏 body、页面其它内容或脚本悬浮球', nd.bodyVisible === true && nd.outsideVisible === true && nd.fabVisible === true, { body: nd.bodyVisible, outside: nd.outsideVisible, fab: nd.fabVisible });
  await ndPage.evaluate(() => {
    document.querySelector('#novel-detail .comment-text').textContent = '正常简介，不含任何外链。';
    window.__pixivHide.rescan();
  });
  await sleep(180);
  nd = await novelDetailState();
  check('移除简介里的 http 文本后重新扫描，小说详情主体恢复可见', nd.hidden === false && nd.reason === '' && nd.display !== 'none', nd);
  await ndPage.evaluate(() => window.__pixivHide.addTag('待屏蔽'));
  await sleep(160);
  nd = await novelDetailState();
  check('小说详情页同样应用自定义标签黑名单：标签命中时隐藏并记录关键词', nd.hidden === true && nd.display === 'none' && nd.reason === '标签：待屏蔽' && nd.logs.length === 2 && nd.logs[1].reason === '待屏蔽' && nd.logs[1].url === ndUrl, nd.logs);
  await ndPage.evaluate(() => window.__pixivHide.removeTag('待屏蔽'));
  await sleep(160);
  nd = await novelDetailState();
  check('移除关键词后无 http 的小说详情恢复可见，仅保留两类规则', nd.hidden === false && nd.display !== 'none' && nd.logs.length === 2, nd);
  check('小说详情页专项无运行时错误', ndErrors.length === 0, ndErrors);
  await ndPage.close();

  // ---------- 9. 过滤日志：并入原悬浮球、三列表格、网址折叠、刷新网页 ----------
  section('9. 过滤日志：并入原悬浮球、三列表格、网址省略展开、刷新网页/清除与初始化');
  const logErrors = [];
  const logsPage = await browser.newPage();
  await logsPage.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  logsPage.on('pageerror', err => logErrors.push(String(err && err.message || err)));
  logsPage.on('console', msg => { if (msg.type() === 'error') logErrors.push('console.error: ' + msg.text()); });
  await logsPage.evaluateOnNewDocument(script);
  await logsPage.goto(URL + 'logs/', { waitUntil: 'load' });
  await logsPage.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(180);
  const logUiState = () => logsPage.evaluate(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const panel = sh.getElementById('ph-panel');
    const entry = sh.getElementById('ph-log-open');
    const view = sh.getElementById('ph-log-view');
    const rows = Array.from(sh.querySelectorAll('#ph-log-lines .log-line')).map(row => {
      const urlBtn = row.querySelector('.log-url');
      const ucs = getComputedStyle(urlBtn);
      return {
        url: urlBtn.textContent, reason: row.querySelector('.log-reason').textContent, time: row.querySelector('.log-time').textContent,
        urlTitle: urlBtn.title, urlExpanded: urlBtn.getAttribute('aria-expanded'), rowExpanded: row.classList.contains('expanded'),
        rowHeight: row.getBoundingClientRect().height, scrollWidth: urlBtn.scrollWidth, clientWidth: urlBtn.clientWidth,
        overflow: ucs.overflow, overflowX: ucs.overflowX, textOverflow: ucs.textOverflow, whiteSpace: ucs.whiteSpace
      };
    });
    const empty = sh.querySelector('#ph-log-lines .log-empty');
    const rect = entry ? entry.getBoundingClientRect() : { width: 0, height: 0 };
    return {
      panelOpen: !panel.hidden, logEntry: { exists: !!entry, insidePanel: !!(entry && entry.closest('#ph-panel')), text: entry ? entry.textContent.trim() : '', title: entry ? entry.title : '', width: rect.width, height: rect.height, top: rect.top, panelTop: panel.getBoundingClientRect().top, panelBottom: panel.getBoundingClientRect().bottom },
      separateFabs: sh.querySelectorAll('.fab').length, separateLogBtn: !!sh.getElementById('ph-log-btn'), legacyLogFabStyle: !!sh.querySelector('.fab-log'), shadowTextHasLegacy: sh.textContent.includes('ph-log-btn'),
      open: !view.hidden, title: sh.querySelector('.log-title').textContent, countText: sh.getElementById('ph-log-count').textContent,
      headers: Array.from(sh.querySelectorAll('#ph-log-columns span')).map(e => e.textContent), rows, empty: empty ? empty.textContent : '',
      refreshText: sh.getElementById('ph-log-refresh').textContent, refreshTitle: sh.getElementById('ph-log-refresh').title, clearText: sh.getElementById('ph-log-clear').textContent,
      hint: sh.querySelector('.log-tip').textContent, debugLogs: window.__pixivHide.logs(), diagLogCount: window.__pixivHide.diagnose().logCount,
      hiddenCards: document.querySelectorAll('[data-ph-hidden="1"]').length
    };
  });
  const tapShadow = async sel => {
    const c = await logsPage.evaluate(sel => {
      const r = document.getElementById('pixiv-hide-ui-3').shadowRoot.querySelector(sel).getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, sel);
    await logsPage.mouse.click(c.x, c.y);
  };
  let lu = await logUiState();
  check('脚本启用时日志初始化为空且日志窗口隐藏，没有独立日志悬浮球，只有原来的一个🚫悬浮球', lu.debugLogs.length === 0 && lu.diagLogCount === 0 && lu.open === false && lu.separateFabs === 1 && lu.separateLogBtn === false && lu.legacyLogFabStyle === false && !lu.shadowTextHasLegacy, lu);
  await logsPage.evaluate(() => {
    const ul = document.getElementById('works');
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 110; i++) {
      const li = document.createElement('li');
      li.className = 'novel-card';
      li.id = 'log-card-' + i;
      const a = document.createElement('a');
      a.className = 'title';
      a.setAttribute('href', '/novel/show.php?id=' + (5000 + i));
      a.textContent = '日志作品 ' + i;
      const tags = document.createElement('div');
      tags.className = 'tag-container';
      const t = document.createElement('a');
      t.setAttribute('href', '/tags/%E8%AE%B0%E5%BD%95%E6%B5%8B%E8%AF%95/novels');
      t.textContent = '#记录测试';
      tags.appendChild(t);
      const desc = document.createElement('div');
      desc.className = 'description';
      desc.textContent = '普通简介 ' + i;
      li.append(a, tags, desc);
      frag.appendChild(li);
    }
    ul.appendChild(frag);
    window.__pixivHide.addTag('记录测试');
  });
  await sleep(260);
  lu = await logUiState();
  const timeRe = /^\d{4}\/(?:[1-9]|1[0-2])\/(?:[1-9]|[12]\d|3[01])\/(?:[0-9]|1\d|2[0-3]):[0-5]\d:[0-5]\d$/;
  const firstUrl = URL + 'novel/show.php?id=5010';
  const lastUrl = URL + 'novel/show.php?id=5109';
  check('一次隐藏110张时只保留最新100条，丢弃最早的10条', lu.debugLogs.length === 100 && lu.hiddenCards === 110 && lu.debugLogs[0].url === firstUrl && lu.debugLogs[99].url === lastUrl && lu.debugLogs.every(e => e.reason === '记录测试'), { count: lu.debugLogs.length, first: lu.debugLogs[0], last: lu.debugLogs[99] });
  check('日志数据时间格式为本地年月日/时分秒，文本行仍为“网址 原因 时间”', lu.debugLogs.every(e => timeRe.test(e.time) && e.line === e.url + ' ' + e.reason + ' ' + e.time) && /^https?:\/\/[^ ]+\/novel\/show\.php\?id=\d+ 记录测试 \d{4}\/\d{1,2}\/\d{1,2}\/\d{1,2}:\d{2}:\d{2}$/.test(lu.debugLogs[99].line), lu.debugLogs.slice(0, 2));
  await tapShadow('#ph-fab');
  await sleep(180);
  lu = await logUiState();
  check('点击原悬浮球打开管理面板，📜 日志按钮位于面板顶部标题栏内且未新增独立悬浮球', lu.panelOpen === true && lu.logEntry.exists && lu.logEntry.insidePanel && lu.logEntry.text.includes('日志') && lu.logEntry.title.includes('100') && lu.logEntry.width > 30 && lu.logEntry.height > 20 && lu.logEntry.top >= lu.logEntry.panelTop && lu.logEntry.top <= lu.logEntry.panelBottom && lu.separateFabs === 1 && lu.open === false, lu.logEntry);
  await tapShadow('#ph-log-open');
  await sleep(180);
  lu = await logUiState();
  check('点击面板内日志按钮打开日志页并收起原面板，顶部表头为 网址 / 过滤原因 / 时间', lu.open === true && lu.panelOpen === false && lu.title === '过滤日志' && lu.countText.includes('100 / 100') && JSON.stringify(lu.headers) === JSON.stringify(['网址', '过滤原因', '时间']) && lu.rows.length === 100, { open: lu.open, panel: lu.panelOpen, headers: lu.headers, count: lu.countText });
  const rowsMatchLogs = (state) => state.rows.length === state.debugLogs.length && state.rows.every((r, i) => {
    const e = state.debugLogs[state.debugLogs.length - 1 - i];
    return r.url === e.url && r.reason === e.reason && r.time === e.time && r.urlTitle === e.url && r.urlExpanded === 'false' && r.rowExpanded === false;
  });
  check('日志表格三列分别对应网址、过滤原因、时间，最新一条排在最上方', rowsMatchLogs(lu) && lu.rows[0].url === lastUrl && lu.rows[0].reason === '记录测试' && lu.rows[99].url === firstUrl, [lu.rows[0], lu.rows[99]]);
  check('长网址默认单行折叠为省略号且保留完整 title，不撑破窄屏表格', lu.rows[0].overflow === 'hidden' && lu.rows[0].textOverflow === 'ellipsis' && lu.rows[0].whiteSpace === 'nowrap' && lu.rows[0].scrollWidth > lu.rows[0].clientWidth && lu.rows[0].urlTitle === lastUrl, { first: lu.rows[0], viewport: await logsPage.evaluate(() => window.innerWidth) });
  const collapsedRowHeight = lu.rows[0].rowHeight;
  await logsPage.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.querySelector('#ph-log-lines .log-line .log-url').click());
  await sleep(140);
  lu = await logUiState();
  check('点击被折叠的网址可展开显示完整地址，再次点击恢复折叠', lu.rows[0].rowExpanded === true && lu.rows[0].urlExpanded === 'true' && lu.rows[0].whiteSpace === 'normal' && lu.rows[0].rowHeight > collapsedRowHeight && lu.rows[0].url === lastUrl, { collapsedRowHeight, first: lu.rows[0] });
  await logsPage.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.querySelector('#ph-log-lines .log-line .log-url').click());
  await sleep(140);
  lu = await logUiState();
  check('再次点击后网址恢复单行省略', lu.rows[0].rowExpanded === false && lu.rows[0].urlExpanded === 'false' && lu.rows[0].whiteSpace === 'nowrap' && Math.abs(lu.rows[0].rowHeight - collapsedRowHeight) <= 1, [collapsedRowHeight, lu.rows[0].rowHeight]);
  await logsPage.evaluate(() => {
    const li = document.createElement('li');
    li.className = 'novel-card';
    li.id = 'log-card-110';
    li.innerHTML = '<a class="title" href="/novel/show.php?id=5110">新日志作品</a><div class="tag-container"><a href="/tags/%E8%AE%B0%E5%BD%95%E6%B5%8B%E8%AF%95/novels">#记录测试</a></div><div class="description">普通简介</div>';
    document.getElementById('works').appendChild(li);
  });
  await sleep(340);
  lu = await logUiState();
  const newestUrl = URL + 'novel/show.php?id=5110';
  check('日志页打开期间新隐藏的作品实时上线，仍只保留最近100条', lu.debugLogs.length === 100 && lu.rows.length === 100 && rowsMatchLogs(lu) && lu.debugLogs[99].url === newestUrl && lu.rows[0].url === newestUrl && lu.debugLogs[0].url === URL + 'novel/show.php?id=5011', { firstRow: lu.rows[0], count: lu.rows.length });
  await logsPage.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-log-clear').click());
  await sleep(120);
  lu = await logUiState();
  check('点击清除后日志归零并显示空态，但已隐藏的作品不受影响', lu.debugLogs.length === 0 && lu.diagLogCount === 0 && lu.rows.length === 0 && lu.empty.includes('暂无') && lu.countText.includes('0 / 100') && lu.hiddenCards === 111, { logs: lu.debugLogs.length, empty: lu.empty, hidden: lu.hiddenCards });
  await logsPage.evaluate(() => {
    const li = document.createElement('li');
    li.className = 'novel-card';
    li.id = 'log-card-111';
    li.innerHTML = '<a class="title" href="/novel/show.php?id=5111">清除后的新日志作品</a><div class="tag-container"><a href="/tags/%E8%AE%B0%E5%BD%95%E6%B5%8B%E8%AF%95/novels">#记录测试</a></div><div class="description">普通简介</div>';
    document.getElementById('works').appendChild(li);
  });
  await sleep(340);
  lu = await logUiState();
  check('清除后新发生的隐藏会继续记录并实时显示为三列表格', lu.debugLogs.length === 1 && lu.rows.length === 1 && rowsMatchLogs(lu) && lu.debugLogs[0].url === URL + 'novel/show.php?id=5111' && lu.rows[0].url === URL + 'novel/show.php?id=5111' && lu.rows[0].reason === '记录测试' && timeRe.test(lu.rows[0].time) && lu.countText.includes('1 / 100'), lu.rows[0]);
  await logsPage.keyboard.press('Escape');
  await sleep(100);
  lu = await logUiState();
  check('Escape 关闭日志窗口', lu.open === false);
  await logsPage.evaluate(() => { window.name = 'ph-refresh-marker'; });
  await tapShadow('#ph-fab');
  await sleep(140);
  await tapShadow('#ph-log-open');
  await sleep(140);
  const beforeRefresh = await logUiState();
  check('刷新按钮及提示明确会刷新当前网页', beforeRefresh.open === true && beforeRefresh.refreshText === '刷新' && beforeRefresh.refreshTitle.includes('刷新当前网页') && beforeRefresh.hint.includes('本次启用') && beforeRefresh.hint.includes('100'), { text: beforeRefresh.refreshText, title: beforeRefresh.refreshTitle, hint: beforeRefresh.hint });
  await Promise.all([
    logsPage.waitForNavigation({ waitUntil: 'load', timeout: 15000 }),
    logsPage.evaluate(() => document.getElementById('pixiv-hide-ui-3').shadowRoot.getElementById('ph-log-refresh').click())
  ]);
  await logsPage.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
  await sleep(240);
  lu = await logUiState();
  check('点击刷新会真实重载当前网页：页面标记保留证明未换页，脚本重新启用后日志清零且窗口关闭', (await logsPage.evaluate(() => window.name)) === 'ph-refresh-marker' && lu.debugLogs.length === 0 && lu.diagLogCount === 0 && lu.open === false && lu.hiddenCards === 0, { name: await logsPage.evaluate(() => window.name), logs: lu.debugLogs.length, open: lu.open });
  await tapShadow('#ph-fab');
  await sleep(140);
  await tapShadow('#ph-log-open');
  await sleep(100);
  lu = await logUiState();
  check('重新启用后从原悬浮球打开日志页，显示表头、空态与0条计数', lu.open === true && JSON.stringify(lu.headers) === JSON.stringify(['网址', '过滤原因', '时间']) && lu.rows.length === 0 && lu.empty.includes('暂无') && lu.countText.includes('0 / 100') && lu.separateFabs === 1 && lu.separateLogBtn === false, { open: lu.open, headers: lu.headers, empty: lu.empty, count: lu.countText });
  check('过滤日志专项无运行时错误', logErrors.length === 0, logErrors);
  await logsPage.evaluate(() => localStorage.removeItem('pixiv-hide-3.userTags'));
  await logsPage.close();

  // ---------- 10. 界面语言：中文系统中文，非中文系统自动英文 ----------
  section('10. 界面语言：跟随系统自动切换中文/英文');
  const openWithLanguage = async lang => {
    const p = await browser.newPage();
    await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await p.evaluateOnNewDocument(lang => {
      Object.defineProperty(navigator, 'language', { get: () => lang, configurable: true });
      Object.defineProperty(navigator, 'languages', { get: () => [lang], configurable: true });
    }, lang);
    await p.evaluateOnNewDocument(script);
    await p.goto(URL + 'logs/', { waitUntil: 'load' });
    await p.waitForFunction(() => window.__pixivHide && window.__pixivHide.version === '4.11.0');
    await sleep(160);
    return p;
  };
  const enPage = await openWithLanguage('en-US');
  const enInfo = await enPage.evaluate(() => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    sh.getElementById('ph-fab').click();
    const txt = id => sh.getElementById(id).textContent.trim();
    return {
      nav: navigator.language, apiLang: window.__pixivHide.language, diagLang: window.__pixivHide.diagnose().language,
      fabTitle: sh.getElementById('ph-fab').title, fabAria: sh.getElementById('ph-fab').getAttribute('aria-label'), panelTitle: sh.querySelector('.panel-title').textContent, closeAria: sh.getElementById('ph-close').getAttribute('aria-label'),
      logOpen: txt('ph-log-open'), logOpenTitle: sh.getElementById('ph-log-open').title, hint: sh.querySelector('.panel-hint').textContent,
      custom: sh.querySelector('.panel-sec-row > span').textContent.trim(), tagsToggle: txt('ph-tags-toggle'), tagsToggleTitle: sh.getElementById('ph-tags-toggle').title,
      intervalLabel: sh.querySelector('.setting-label').textContent, intervalUnit: sh.querySelector('.setting-unit').textContent, save: txt('ph-artwork-interval-save'), intervalHint: sh.querySelector('.setting-hint').textContent,
      inputPlaceholder: sh.getElementById('ph-input').placeholder, add: txt('ph-add-btn'), clearCustom: txt('ph-clear'), rescan: txt('ph-rescan'),
      emptyTags: sh.querySelector('#ph-user-tags .empty').textContent, pill: txt('ph-pill-label'),
      logAria: sh.getElementById('ph-log-view').getAttribute('aria-label'), logTitle: sh.querySelector('.log-title').textContent, logCloseAria: sh.getElementById('ph-log-close').getAttribute('aria-label'),
      refresh: txt('ph-log-refresh'), refreshTitle: sh.getElementById('ph-log-refresh').title, clearLog: txt('ph-log-clear'), tip: sh.querySelector('.log-tip').textContent,
      headers: Array.from(sh.querySelectorAll('#ph-log-columns span')).map(e => e.textContent), emptyLogs: sh.querySelector('#ph-log-lines .log-empty').textContent, undo: txt('ph-undo')
    };
  });
  check('en-US 自动选择英文界面，调试接口报告 en', enInfo.nav === 'en-US' && enInfo.apiLang === 'en' && enInfo.diagLang === 'en' && enInfo.panelTitle === 'Tag Blocklist' && enInfo.logTitle === 'Filter Logs', enInfo);
  check('英文管理面板：悬浮球/标题/日志入口/提示/关闭均为英文', enInfo.fabTitle === 'Tag blocklist (draggable, Alt+B)' && enInfo.fabAria === 'Tag blocklist (draggable)' && enInfo.logOpen === '📜 Logs' && enInfo.logOpenTitle.includes('latest 100') && enInfo.hint.includes('Long-press any tag') && enInfo.closeAria === 'Close' && enInfo.logAria === 'Filter logs' && enInfo.logCloseAria === 'Close logs', enInfo);
  check('英文管理面板：自定义标签、折叠、轮询设置、输入与底部操作均为英文', enInfo.custom === 'Custom' && enInfo.tagsToggle === 'Collapse' && enInfo.tagsToggleTitle === 'Collapse custom tags' && enInfo.intervalLabel === 'Illustration polling interval' && enInfo.intervalUnit === 'ms / work' && enInfo.save === 'Save' && enInfo.intervalHint.includes('Allowed: 0–1500ms') && enInfo.inputPlaceholder === 'Enter a tag manually…' && enInfo.add === 'Add' && enInfo.clearCustom === 'Clear custom' && enInfo.rescan === 'Rescan' && enInfo.emptyTags.includes('No custom tags yet') && enInfo.pill === 'Block', enInfo);
  check('英文日志页：表头为 URL / Reason / Time，刷新、清除、提示、空态、撤销均为英文', JSON.stringify(enInfo.headers) === JSON.stringify(['URL', 'Reason', 'Time']) && enInfo.refresh === 'Refresh' && enInfo.refreshTitle === 'Reload the current page and regenerate logs' && enInfo.clearLog === 'Clear' && enInfo.tip.includes('Current session only') && enInfo.tip.includes('100') && enInfo.emptyLogs === 'No filter log entries yet' && enInfo.undo === 'Undo', enInfo);
  const enDynamics = await enPage.evaluate(async () => {
    const sh = document.getElementById('pixiv-hide-ui-3').shadowRoot;
    const toast = () => ({ text: sh.getElementById('ph-toast-text').textContent, undo: sh.getElementById('ph-undo').textContent, hidden: sh.getElementById('ph-toast').hidden });
    sh.getElementById('ph-artwork-interval').value = '';
    sh.getElementById('ph-artwork-interval-save').click();
    const invalid = toast();
    sh.getElementById('ph-tags-toggle').click();
    const collapsed = { text: sh.getElementById('ph-tags-toggle').textContent, title: sh.getElementById('ph-tags-toggle').title };
    sh.getElementById('ph-tags-toggle').click();
    const expanded = { text: sh.getElementById('ph-tags-toggle').textContent, title: sh.getElementById('ph-tags-toggle').title };
    window.__pixivHide.addTag('猎奇');
    const added = toast();
    window.__pixivHide.addTag('猎奇');
    const duplicate = toast();
    const li = document.createElement('li');
    li.className = 'novel-card';
    li.innerHTML = '<a class="title" href="/novel/show.php?id=29919726">English log fixture</a><div class="tag-container"><a href="/tags/%E7%8C%8E%E5%A5%87/novels">#猎奇</a></div>';
    document.getElementById('works').appendChild(li);
    await new Promise(r => setTimeout(r, 360));
    const logs = window.__pixivHide.logs();
    sh.getElementById('ph-log-open').click();
    const row = sh.querySelector('#ph-log-lines .log-line');
    const logView = {
      title: sh.querySelector('.log-title').textContent,
      url: row.querySelector('.log-url').textContent, reason: row.querySelector('.log-reason').textContent, time: row.querySelector('.log-time').textContent,
      urlAria: row.querySelector('.log-url').getAttribute('aria-label'), open: !sh.getElementById('ph-log-view').hidden
    };
    window.__pixivHide.removeTag('猎奇');
    const removed = toast();
    return { invalid, collapsed, expanded, added, duplicate, logs, logView, removed };
  });
  check('英文交互提示：无效轮询、拉黑、重复拉黑、移除关键词的 Toast/Undo 全部英文', enDynamics.invalid.text === 'Enter a valid polling interval (ms)' && enDynamics.added.text === 'Blocked “猎奇”' && enDynamics.added.undo === 'Undo' && enDynamics.duplicate.text === '“猎奇” is already in the custom blocklist' && enDynamics.removed.text === 'Removed “猎奇” from the blocklist', enDynamics);
  check('英文界面折叠按钮动态显示 Collapse / Expand', enDynamics.collapsed.text === 'Expand' && enDynamics.collapsed.title === 'Expand custom tags' && enDynamics.expanded.text === 'Collapse' && enDynamics.expanded.title === 'Collapse custom tags', { collapsed: enDynamics.collapsed, expanded: enDynamics.expanded });
  check('英文日志保留真实过滤原因且网址展开提示为英文', enDynamics.logs.length === 1 && enDynamics.logs[0].reason === '猎奇' && enDynamics.logs[0].url.endsWith('/novel/show.php?id=29919726') && enDynamics.logView.open === true && enDynamics.logView.title === 'Filter Logs' && enDynamics.logView.reason === '猎奇' && enDynamics.logView.url === enDynamics.logs[0].url && enDynamics.logView.time === enDynamics.logs[0].time && enDynamics.logView.urlAria === 'Expand or collapse URL: ' + enDynamics.logs[0].url, enDynamics.logView);
  await enPage.close();
  const langCases = await (async () => {
    const out = [];
    for (const [lang, expected] of [['zh-CN', 'zh'], ['zh-TW', 'zh'], ['zh-Hans', 'zh'], ['ja-JP', 'en'], ['fr-FR', 'en']]) {
      const p = await openWithLanguage(lang);
      out.push(await p.evaluate(expected => ({ nav: navigator.language, expected, api: window.__pixivHide.language, title: document.getElementById('pixiv-hide-ui-3').shadowRoot.querySelector('.panel-title').textContent }), expected));
      await p.close();
    }
    return out;
  })();
  check('任何 zh 开头语言使用中文，日文/法文等非中文系统自动使用英文', langCases.every(x => x.api === x.expected) && langCases.filter(x => x.expected === 'zh').every(x => x.title === '标签黑名单') && langCases.filter(x => x.expected === 'en').every(x => x.title === 'Tag Blocklist'), langCases);

  // ---------- 11. 错误收集 ----------
  section('11. 运行时错误');
  check('页面无未捕获 error（收集自 console/pageerror）', pageErrors.length === 0, pageErrors);
} catch (e) {
  failed++;
  results.push('\n✗ 测试执行异常: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}

console.log(results.join('\n'));
console.log('\n' + (failed ? 'FAILED: ' + failed + ' 项未通过' : 'ALL PASSED'));
process.exit(failed ? 1 : 0);
