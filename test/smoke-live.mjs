// 可选：真实 pixiv.net 冒烟测试（无需登录，公开标签页）。网络不稳定时可能超时。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = fs.readFileSync(path.resolve(here, '..', 'pixiv-hide.user.js'), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: 'C:/Users/王/AppData/Local/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox', '--disable-gpu', '--lang=zh-CN'], defaultViewport: { width: 1280, height: 1000 } });
let code = 0;
try {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(script);
  let loaded = false;
  for (let attempt = 1; attempt <= 2 && !loaded; attempt++) {
    try {
      await page.goto('https://www.pixiv.net/tags/%E7%99%BE%E5%90%88/novels', { waitUntil: 'domcontentloaded', timeout: 40000 });
      loaded = true;
      // 不再有内置黑名单：在内存里临时拉黑「百合」，仅用于验证在线标签匹配与隐藏链路
      await sleep(1200);
      await page.evaluate(() => window.__pixivHide && window.__pixivHide.addTag('百合'));
    } catch (e) { console.log('attempt ' + attempt + ' failed: ' + e.message); await sleep(1500); }
  }
  if (!loaded) { console.log('LIVE SMOKE SKIPPED: 网络超时'); process.exitCode = 2; }
  else {
    await sleep(9000);
    const info = await page.evaluate(() => {
      const hidden = Array.from(document.querySelectorAll('[data-ph-hidden]'));
      const tagAnchors = Array.from(document.querySelectorAll('a[href*="/tags/"]'));
      return {
        title: document.title,
        bodyLen: document.body.innerText.length,
        tagAnchors: tagAnchors.length,
        scriptVersion: window.__pixivHide ? window.__pixivHide.version : null,
        userTags: window.__pixivHide ? window.__pixivHide.list().user : [],
        hiddenCount: hidden.length,
        hidden: hidden.slice(0, 8).map(c => ({ reason: c.dataset.phReason, text: (c.innerText || c.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70) })),
        visibleBaiheAnchorsInVisibleCards: (() => {
          // 可见卡片（未被隐藏）里是否还残留含「百合」标签的卡片
          let leak = 0;
          const seen = new Set();
          tagAnchors.forEach(a => {
            if (!a.closest('.sc-83b38151-6')) return;
            const card = a.closest('.sc-83b38151-6');
            if (seen.has(card)) return; seen.add(card);
            if (card.style.display === 'none') return;
            const hit = Array.from(card.querySelectorAll('a[href*="/tags/"]')).some(x => /%E7%99%BE%E5%90%88|\u767e\u5408/.test(x.getAttribute('href') + x.textContent));
            if (hit) leak++;
          });
          return leak;
        })()
      };
    });
    console.log(JSON.stringify(info, null, 1));
    const ok = info.scriptVersion === '4.11.0' && info.userTags.includes('百合') && info.hiddenCount > 0 && info.hidden.every(h => String(h.reason).length > 0) && info.visibleBaiheAnchorsInVisibleCards === 0;
    console.log(ok ? 'LIVE SMOKE PASSED' : 'LIVE SMOKE FAILED');
    if (!ok) process.exitCode = 1;
  }
} catch (e) { console.log('LIVE SMOKE ERROR', e); process.exitCode = 1; }
await browser.close();
