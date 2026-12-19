// ==UserScript==
// @name         Pixiv 标签屏蔽
// @namespace    https://github.com/woeful001/pixiv-hide
// @version      4.12.0
// @description  仅手机端运行（PC 桌面浏览器不启用）：隐藏含自定义关键词的小说/插画标签、含 http 链接的小说；悬浮球可拖动并可查看最近100条过滤日志，长按或选中长串自动拆词批量拉黑。系统非中文自动切换英文界面 / Mobile only; automatically uses English UI on non-Chinese systems.
// @author       woeful001 (modified from elpsycongroo)
// @license      MIT
// @homepageURL  https://github.com/woeful001/pixiv-hide
// @supportURL   https://github.com/woeful001/pixiv-hide/issues
// @downloadURL  https://raw.githubusercontent.com/woeful001/pixiv-hide/main/pixiv-hide.user.js
// @updateURL    https://raw.githubusercontent.com/woeful001/pixiv-hide/main/pixiv-hide.user.js
// @run-at       document-start
// @match        https://www.pixiv.net/*
// @match        https://pixiv.net/*
// @match        https://m.pixiv.net/*
// @match        https://touch.pixiv.net/*
// @grant        none
// ==/UserScript==
(function () {
  'use strict';

  const VERSION = '4.12.0';

  // 界面语言跟随手机系统主语言：zh / zh-CN / zh-Hans / zh-TW 等用中文，其他语言自动用英文。
  const SYSTEM_LANGUAGE = String(navigator.language || (navigator.languages && navigator.languages[0]) || 'zh-CN').trim();
  const UI_ENGLISH = !/^zh(?:[-_]|$)/i.test(SYSTEM_LANGUAGE);
  const I18N = {
    zh: {
      fabTitle: '标签黑名单（可拖动，Alt+B）', fabAria: '标签黑名单（可拖动）', panelTitle: '标签黑名单', closeAria: '关闭',
      logOpenTitle: '查看最近100条过滤日志', logOpen: '📜 日志',
      panelHint: '长按任意标签，或选中标签文字后点「拉黑」。标签包含关键词即隐藏；点 × 可移除。',
      linkFilterLabel: '小说链接过滤', linkFilterOn: '已开启', linkFilterOff: '已关闭',
      linkFilterTitleOn: '当前已开启，点击关闭链接过滤', linkFilterTitleOff: '当前已关闭，点击开启链接过滤',
      linkFilterEnabledToast: '已开启小说链接过滤', linkFilterDisabledToast: '已关闭小说链接过滤',
      customLabel: '自定义', tagsCollapse: '收起', tagsExpand: '展开', tagsCollapseAria: '收起自定义标签', tagsExpandAria: '展开自定义标签',
      intervalLabel: '插画轮询间隔', intervalUnit: '毫秒 / 张', save: '保存',
      intervalHint: '允许 0–1500ms，默认 800ms，推荐 500–1200ms。仅在插画标签缺失时串行补取；间隔越大越不容易触发访问限制。',
      inputPlaceholder: '手动输入标签…', add: '添加', clearCustom: '清空自定义', rescan: '重新扫描',
      logDialogAria: '过滤日志', logTitle: '过滤日志', logCloseAria: '关闭日志', refreshTitle: '刷新当前网页并重新生成日志', refresh: '刷新', clear: '清除',
      logTip: '仅本次启用 · 最多 100 条', colUrl: '网址', colReason: '过滤原因', colTime: '时间',
      pillBlock: '拉黑', undo: '撤销', emptyLogs: '暂无过滤日志', expandUrlAria: '展开或折叠网址：{0}',
      removeTitle: '移除「{0}」', removeAria: '移除 {0}', emptyTags: '还没有自定义标签。长按标签或选中文字试试。',
      rescanDone: '已重新扫描页面', invalidInterval: '请输入有效的轮询间隔（毫秒）',
      intervalAdjusted: '轮询间隔已调整为 {0}ms（允许 {1}–{2}ms）', intervalSetRecommended: '插画轮询间隔已设为 {0}ms；推荐 500–1200ms', intervalSet: '插画轮询间隔已设为 {0}ms',
      dupOne: '「{0}」已在自定义黑名单', dupMany: '这 {0} 个关键词均已在自定义黑名单',
      blockedOne: '已拉黑「{0}」', blockedMany: '已拉黑 {0} 个关键词：{1}', skipped: '（跳过 {0} 个重复项）',
      unblockedOne: '已取消拉黑「{0}」', undoneMany: '已撤销本次拉黑的 {0} 个关键词', clearNoTags: '没有自定义标签', cleared: '已清空自定义黑名单', restored: '已恢复自定义黑名单',
      pillBlockOne: '拉黑「{0}」', pillBlockMany: '拉黑 {0} 个关键词', listSep: '、', listMore: ' 等'
    },
    en: {
      fabTitle: 'Tag blocklist (draggable, Alt+B)', fabAria: 'Tag blocklist (draggable)', panelTitle: 'Tag Blocklist', closeAria: 'Close',
      logOpenTitle: 'View the latest 100 filter log entries', logOpen: '📜 Logs',
      panelHint: 'Long-press any tag, or select tag text and tap “Block”. A tag containing a keyword is hidden; tap × to remove it.',
      linkFilterLabel: 'Novel link filtering', linkFilterOn: 'On', linkFilterOff: 'Off',
      linkFilterTitleOn: 'Currently on. Tap to turn off link filtering', linkFilterTitleOff: 'Currently off. Tap to turn on link filtering',
      linkFilterEnabledToast: 'Novel link filtering enabled', linkFilterDisabledToast: 'Novel link filtering disabled',
      customLabel: 'Custom', tagsCollapse: 'Collapse', tagsExpand: 'Expand', tagsCollapseAria: 'Collapse custom tags', tagsExpandAria: 'Expand custom tags',
      intervalLabel: 'Illustration polling interval', intervalUnit: 'ms / work', save: 'Save',
      intervalHint: 'Allowed: 0–1500ms; default: 800ms; recommended: 500–1200ms. Only used when illustration tags are missing. Larger intervals reduce the chance of rate limiting.',
      inputPlaceholder: 'Enter a tag manually…', add: 'Add', clearCustom: 'Clear custom', rescan: 'Rescan',
      logDialogAria: 'Filter logs', logTitle: 'Filter Logs', logCloseAria: 'Close logs', refreshTitle: 'Reload the current page and regenerate logs', refresh: 'Refresh', clear: 'Clear',
      logTip: 'Current session only · up to 100 entries', colUrl: 'URL', colReason: 'Reason', colTime: 'Time',
      pillBlock: 'Block', undo: 'Undo', emptyLogs: 'No filter log entries yet', expandUrlAria: 'Expand or collapse URL: {0}',
      removeTitle: 'Remove “{0}”', removeAria: 'Remove {0}', emptyTags: 'No custom tags yet. Long-press a tag or select text to try it.',
      rescanDone: 'Page rescanned', invalidInterval: 'Enter a valid polling interval (ms)',
      intervalAdjusted: 'Polling interval adjusted to {0}ms (allowed {1}–{2}ms)', intervalSetRecommended: 'Illustration polling interval set to {0}ms; recommended 500–1200ms', intervalSet: 'Illustration polling interval set to {0}ms',
      dupOne: '“{0}” is already in the custom blocklist', dupMany: 'These {0} keywords are already in the custom blocklist',
      blockedOne: 'Blocked “{0}”', blockedMany: 'Blocked {0} keywords: {1}', skipped: ' (skipped {0} duplicates)',
      unblockedOne: 'Removed “{0}” from the blocklist', undoneMany: 'Restored {0} keywords from this batch', clearNoTags: 'No custom keywords to clear', cleared: 'Cleared the custom blocklist', restored: 'Restored the custom blocklist',
      pillBlockOne: 'Block “{0}”', pillBlockMany: 'Block {0} keywords', listSep: ', ', listMore: ', etc.'
    }
  };

  function tr(key, values) {
    let text = I18N[UI_ENGLISH ? 'en' : 'zh'][key];
    if (text == null) return key;
    if (values && values.length) text = text.replace(/\{(\d+)\}/g, function (m, i) { return values[Number(i)] == null ? m : String(values[Number(i)]); });
    return text;
  }
  const UI_HOST_ID = 'pixiv-hide-ui-3';
  const HIDE_STYLE_ID = 'pixiv-hide-3-page-style';
  const USER_TAGS_KEY = 'pixiv-hide-3.userTags';
  const FAB_POS_KEY = 'pixiv-hide-3.fabPos';
  const ARTWORK_INTERVAL_KEY = 'pixiv-hide-3.metaIntervalMs';
  const TAGS_COLLAPSED_KEY = 'pixiv-hide-3.tagsCollapsed';
  const LINK_FILTER_KEY = 'pixiv-hide-3.linkFilter';
  const FILTER_LOG_LIMIT = 100;

  // 小说 http(s) 链接过滤开关：没有保存过时默认开启；只保存 '1' / '0'。
  function loadLinkFilterEnabled() {
    try {
      const raw = localStorage.getItem(LINK_FILTER_KEY);
      return raw !== '0' && raw !== 'false';
    } catch (e) { return true; }
  }
  let linkFilterEnabled = loadLinkFilterEnabled();

  // 仅手机端运行：m/touch 域名直接启用；www/pixiv 上只有手机 UA 才启用，其余直接退出。
  const pageHost = String(location.hostname || '').toLowerCase();
  const isPixivHost = pageHost === 'pixiv.net' || /\.pixiv\.net$/.test(pageHost);
  const isMobilePixivHost = /^(?:m|touch)\.pixiv\.net$/.test(pageHost);
  const ua = String(navigator.userAgent || '');
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile|Windows Phone|HarmonyOS|OpenHarmony/i.test(ua) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/i.test(ua));
  if (isPixivHost && !isMobilePixivHost && !isMobileUA) return;

  // —— 可调参数 —— //
  const LONG_PRESS_MS = 550;      // 长按多久触发拉黑
  const MOVE_TOLERANCE = 12;      // 手指移动超过多少像素就取消长按（px）
  const MAX_SELECTION_CHARS = 300; // 选中的文字超过这个长度就不弹“拉黑”按钮
  const MAX_KEYWORD_CHARS = 40;   // 单个关键词的最大长度；长串会先拆分
  const ARTWORK_INTERVAL_DEFAULT = 800;  // 插画元数据串行请求间隔默认值（ms）
  const ARTWORK_INTERVAL_MIN = 0;        // 允许的最小间隔（0 = 请求完成后不额外等待，但仍串行）
  const ARTWORK_INTERVAL_MAX = 1500;     // 允许的最大间隔


  // ===== 选择器 ===== //
  const TAG_LINK_SEL = 'a[href*="/tags/"]';
  const NOVEL_LINK_SEL = 'a[href*="/novel/show.php?id="], a[href*="/novel/series/"]';
  const ARTWORK_LINK_SEL = 'a[href*="/artworks/"], a[href*="/illustrations/"], a[href*="/artwork/"], a[href*="/artwork.php?"]';
  const WORK_LINK_SEL = NOVEL_LINK_SEL + ', ' + ARTWORK_LINK_SEL;
  const CARD_SEL = [
    'div.works-item-novel', 'div[class*="works-item-novel"]',
    'div.list-item', 'div[class*="list-item"]',
    'div[class*="works-item"]',
    '[data-testid*="novel-card"]', '[data-testid*="novel-item"]',
    'article[class*="novel"]', 'li[class*="novel"]'
  ].join(',');

  // =========================================================================
  // 标签规范化与匹配
  // =========================================================================

  function cleanRaw(s) {
    return String(s == null ? '' : s).normalize('NFKC')
      .replace(/^[\s#＃]+/, '').replace(/\s+/g, ' ').trim();
  }

  function normalizeTag(s) {
    return String(s == null ? '' : s).normalize('NFKC').toLowerCase()
      .replace(/^#+/, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function dedupeTags(list) {
    const seen = new Set();
    const out = [];
    for (const raw of list) {
      const t = cleanRaw(raw);
      const n = normalizeTag(t);
      if (!n || seen.has(n)) continue;
      seen.add(n);
      out.push(t);
    }
    return out;
  }

  // 插画/漫画作品卡片：有 artwork 链接且没有 novel 链接
  function isIllustrationCard(card) {
    if (!card || !card.querySelector) return false;
    return !card.querySelector(NOVEL_LINK_SEL) && !!card.querySelector(ARTWORK_LINK_SEL);
  }

  // 插画/漫画作品详情页（单张作品+标签详情）：走单独的主体过滤逻辑。
  // 搜索、标签列表、排行、用户作品列表等“多张作品”的页面按卡片过滤。
  function isArtworkDetailPage() {
    const path = String(location.pathname || '');
    const search = String(location.search || '');
    if (/^\/(?:[a-z]{2,3}(?:-[a-zA-Z]{2,4})?\/)?(?:artworks|illustrations)\/\d+\/?$/i.test(path)) return true;
    if (/^\/(?:[a-z]{2,3}(?:-[a-zA-Z]{2,4})?\/)?artwork\.php\/?$/i.test(path) && /[?&](?:illust_id|id)=\d+/i.test(search)) return true;
    if (/^\/member_illust\.php\/?$/i.test(path) && /[?&]illust_id=\d+/i.test(search)) return true;
    return false;
  }

  // 小说详情页（单篇小说正文）：同样应用标签黑名单与小说 http(s) 规则。
  function isNovelDetailPage() {
    const path = String(location.pathname || '');
    const search = String(location.search || '');
    if (/^\/(?:[a-z]{2,3}(?:-[a-zA-Z]{2,4})?\/)?novel\/show\.php\/?$/i.test(path) && /[?&]id=\d+(?:&|$)/i.test(search)) return true;
    if (/^\/(?:[a-z]{2,3}(?:-[a-zA-Z]{2,4})?\/)?novels?\/\d+\/?$/i.test(path)) return true;
    return false;
  }

  // 插画标签元数据：优先只读复用页面已加载/已返回的数据；缺失时才走下方视口低速兜底。
  // 结果按作品 ID 缓存在内存中。
  const ARTWORK_META_CACHE = new Map();
  // 小说列表卡片通常不渲染简介正文，但页面内嵌/接口数据里有 description；单独缓存是否含 http(s)。
  const NOVEL_META_CACHE = new Map();

  function artworkIdFromLink(a) {
    const href = String((a && a.getAttribute && a.getAttribute('href')) || '');
    let m = /\/(?:artworks?|illustrations?)\/(\d+)(?:[/?#]|$)/i.exec(href);
    if (m) return m[1];
    if (/artwork\.php/i.test(href)) {
      m = /[?&](?:illust_id|id)=(\d+)/i.exec(href);
      if (m) return m[1];
    }
    return '';
  }

  function artworkIdFromCard(card) {
    if (!card || !card.querySelectorAll) return '';
    for (const a of card.querySelectorAll(ARTWORK_LINK_SEL)) {
      const id = artworkIdFromLink(a);
      if (id) return id;
    }
    return '';
  }

  function currentDetailArtworkId() {
    const m = /\/(?:artworks|illustrations)\/(\d+)(?:\/|$)/i.exec(String(location.pathname || ''));
    if (m) return m[1];
    if (/artwork\.php|member_illust\.php/i.test(String(location.pathname || ''))) {
      const q = /[?&]illust_id=(\d+)/i.exec(String(location.search || ''));
      if (q) return q[1];
    }
    return '';
  }

  function normalizeTagListField(field) {
    let arr = null;
    if (Array.isArray(field)) arr = field;
    else if (field && Array.isArray(field.tags)) arr = field.tags;
    if (!arr) return null;
    return arr.map(function (t) {
      return cleanRaw(typeof t === 'string' ? t : (t && typeof t.tag === 'string' ? t.tag : ''));
    }).filter(Boolean);
  }

  function storeArtworkMeta(id, tags, changed) {
    const sid = String(id);
    const prev = ARTWORK_META_CACHE.get(sid);
    const merged = prev && prev.state === 'done' ? dedupeTags(prev.tags.concat(tags)) : dedupeTags(tags);
    if (!merged.length) return;
    if (prev && prev.state === 'done' && prev.tags.join('\u0001') === merged.join('\u0001')) return;
    ARTWORK_META_CACHE.set(sid, { state: 'done', tags: merged, at: Date.now() });
    changed.add(sid);
  }

  function descriptionHasHttp(raw) {
    if (raw == null || raw === '') return false;
    const html = String(raw);
    if (containsHttpLike(html)) return true;
    // description 是 HTML 片段：再检查解码后的纯文本和链接，兼容实体编码/跳转链接。
    try {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      if (doc && doc.body) {
        if (containsHttpLike(doc.body.textContent || '')) return true;
        for (const a of doc.body.querySelectorAll('a[href]')) {
          const href = String(a.getAttribute('href') || '');
          if (containsHttpLike(href)) return true;
          try { if (containsHttpLike(decodeURIComponent(href))) return true; } catch (e) { /* ignore */ }
        }
      }
    } catch (e) { /* ignore */ }
    return false;
  }

  function storeNovelMeta(id, description, changed) {
    const sid = String(id);
    if (!sid || description == null) return;
    const hasHttp = descriptionHasHttp(description);
    const prev = NOVEL_META_CACHE.get(sid);
    const mergedHasHttp = !!(prev && prev.state === 'done' && prev.hasHttp) || hasHttp;
    if (prev && prev.state === 'done' && prev.hasHttp === mergedHasHttp) return;
    NOVEL_META_CACHE.set(sid, { state: 'done', hasHttp: mergedHasHttp, at: Date.now() });
    changed.add(sid);
  }

  function harvestArtworkValue(value, depth, seen, changed, changedNovels) {
    if (!value || typeof value !== 'object' || depth > 9 || seen.has(value)) return;
    if (typeof Node !== 'undefined' && value instanceof Node) return;
    if (value === window || value === document) return;
    seen.add(value);
    if (Array.isArray(value)) {
      const n = Math.min(value.length, 2000);
      for (let i = 0; i < n; i++) harvestArtworkValue(value[i], depth + 1, seen, changed);
      return;
    }
    try {
      const rawId = value.illustId !== undefined ? value.illustId : (value.illust_id !== undefined ? value.illust_id : value.id);
      if ((typeof rawId === 'string' || typeof rawId === 'number') && /^\d{1,12}$/.test(String(rawId))) {
        const tags = normalizeTagListField(value.tags);
        if (tags && tags.length) storeArtworkMeta(rawId, tags, changed);
        // 小说列表/详情对象：含 description，并有阅读时长、字数或 useWordCount 等小说独有字段。
        if (typeof value.description === 'string' &&
            (value.readingTime !== undefined || value.useWordCount !== undefined || value.wordCount !== undefined || value.textCount !== undefined)) {
          storeNovelMeta(rawId, value.description, changedNovels);
        }
      }
    } catch (e) { /* ignore */ }
    let keys;
    try { keys = Object.keys(value); } catch (e) { return; }
    for (const k of keys) {
      if (k === 'parentNode' || k === 'ownerDocument' || k === 'defaultView' || k === 'window' || k === 'self' || k === 'document') continue;
      let child;
      try { child = value[k]; } catch (e) { continue; }
      if (child && typeof child === 'object') harvestArtworkValue(child, depth + 1, seen, changed, changedNovels);
    }
  }

  function observeArtworkJson(data) {
    if (!data || typeof data !== 'object') return;
    const changed = new Set();
    const changedNovels = new Set();
    try { harvestArtworkValue(data, 0, new WeakSet(), changed, changedNovels); } catch (e) { return; }
    reevaluateArtworks(changed);
    reevaluateNovels(changedNovels);
  }

  // 读取页面内嵌的 JSON 数据（SSR/初始状态），不额外请求
  function harvestEmbeddedArtworkData() {
    const globals = ['__NEXT_DATA__', '__INITIAL_STATE__', '__PRELOADED_STATE__', '__PIXIV_DATA__', '__APOLLO_STATE__', '__NUXT__', '__INITIAL_DATA__'];
    for (const name of globals) {
      try { if (window[name] && typeof window[name] === 'object') observeArtworkJson(window[name]); } catch (e) { /* ignore */ }
    }
    if (!document.querySelectorAll) return;
    for (const script of document.querySelectorAll('script')) {
      let text = script.textContent || '';
      if (!text || text.length < 20 || text.length > 8000000 || !/"tags"/.test(text)) continue;
      const type = String(script.type || '').toLowerCase();
      const id = String(script.id || '');
      let payload = text.trim();
      if (!type.includes('json') && !/__NEXT_DATA__|__PIXIV|__INITIAL|__PRELOADED/i.test(id)) {
        const m = /^\s*window\.[A-Za-z0-9_$]+\s*=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(payload);
        if (text.length > 2000000 || !m) continue;
        payload = m[1];
      }
      try { payload = payload.replace(/;\s*$/, ''); observeArtworkJson(JSON.parse(payload)); } catch (e) { /* ignore non-JSON script */ }
    }
  }

  // 页面已经完成 SSR/React 水合时，作品标签往往保存在 React props / fiber 的 memoizedProps 中；
  // 从插画卡片附近的 React 内部属性只读提取，不依赖请求拦截时机。
  function harvestReactArtworkData(root) {
    if (!root) return;
    const nodes = new Set();
    if (root.nodeType === 1) {
      if (root.matches && (root.matches(ARTWORK_LINK_SEL) || root.matches(NOVEL_LINK_SEL))) nodes.add(root);
      if (root.querySelectorAll) {
        root.querySelectorAll(ARTWORK_LINK_SEL).forEach(function (a) { nodes.add(a); });
        root.querySelectorAll(NOVEL_LINK_SEL).forEach(function (a) { nodes.add(a); });
      }
    }
    const expanded = new Set();
    nodes.forEach(function (a) {
      let el = a;
      for (let i = 0; i < 6 && el && el.nodeType === 1; i++, el = el.parentElement) expanded.add(el);
    });
    if (!expanded.size) return;
    const changed = new Set();
    const changedNovels = new Set();
    const seen = new WeakSet();
    expanded.forEach(function (node) {
      let keys;
      try { keys = Object.keys(node); } catch (e) { return; }
      for (const key of keys) {
        if (key.indexOf('__reactProps$') !== 0 && key.indexOf('__reactFiber$') !== 0 && key.indexOf('__reactInternalInstance$') !== 0) continue;
        let value;
        try { value = node[key]; } catch (e) { continue; }
        if (!value || typeof value !== 'object') continue;
        if (key.indexOf('__reactProps$') === 0) {
          try { harvestArtworkValue(value, 0, seen, changed, changedNovels); } catch (e) { /* ignore */ }
        } else {
          let fiber = value;
          let steps = 0;
          while (fiber && steps < 24) {
            try { if (fiber.memoizedProps) harvestArtworkValue(fiber.memoizedProps, 0, seen, changed, changedNovels); } catch (e) { /* ignore */ }
            fiber = fiber.return;
            steps++;
          }
        }
      }
    });
    reevaluateArtworks(changed);
    reevaluateNovels(changedNovels);
  }

  // 只旁路复制页面自身的 fetch / XHR JSON 响应，不修改请求和响应，也不发起额外请求。
  function installResponseObserver() {
    if (window.__pixivHideResponseObserver) return;
    try { Object.defineProperty(window, '__pixivHideResponseObserver', { value: true, configurable: true }); }
    catch (e) { window.__pixivHideResponseObserver = true; }
    const origFetch = window.fetch;
    if (typeof origFetch === 'function') {
      window.fetch = function () {
        const args = arguments;
        const reqUrl = String(args[0] && typeof args[0] === 'object' && args[0].url ? args[0].url : (args[0] || ''));
        const promise = origFetch.apply(window, args);
        try {
          if (/\/ajax\//.test(reqUrl)) {
            promise.then(function (res) {
              try {
                const finalUrl = String((res && res.url) || reqUrl);
                if (/\/ajax\//.test(finalUrl)) {
                  res.clone().json().then(observeArtworkJson).catch(function () { /* ignore */ });
                }
              } catch (e) { /* ignore */ }
            }).catch(function () { /* ignore */ });
          }
        } catch (e) { /* ignore */ }
        return promise;
      };
    }
    const XHR = window.XMLHttpRequest;
    if (XHR && XHR.prototype && XHR.prototype.open && XHR.prototype.send) {
      const origOpen = XHR.prototype.open;
      const origSend = XHR.prototype.send;
      XHR.prototype.open = function (method, url) {
        try { this.__pixivHideObservedUrl = String(url || ''); } catch (e) { /* ignore */ }
        return origOpen.apply(this, arguments);
      };
      XHR.prototype.send = function () {
        const xhr = this;
        xhr.addEventListener('load', function () {
          try {
            if (!/\/ajax\//.test(xhr.__pixivHideObservedUrl || '')) return;
            let data = null;
            if (xhr.responseType === 'json') data = xhr.response;
            else if (!xhr.responseType || xhr.responseType === 'text') data = JSON.parse(xhr.responseText);
            if (data) observeArtworkJson(data);
          } catch (e) { /* ignore */ }
        });
        return origSend.apply(this, arguments);
      };
    }
  }

  // 一次元数据响应可能同时更新多张作品；只扫描一次 DOM，避免按作品数量重复 querySelectorAll。
  function reevaluateArtworks(ids) {
    if (!ids || !ids.size) return;
    if (isArtworkDetailPage()) {
      if (ids.has(currentDetailArtworkId())) evaluateDetailPage();
      return;
    }
    const cards = new Set();
    document.querySelectorAll(ARTWORK_LINK_SEL).forEach(function (a) {
      const id = artworkIdFromLink(a);
      if (!id || !ids.has(id)) return;
      const card = findCard(a) || findArtworkCard(a);
      if (card) cards.add(card);
    });
    cards.forEach(evaluateCard);
  }

  function reevaluateArtwork(id) {
    reevaluateArtworks(new Set([String(id)]));
  }

  function novelIdFromLink(a) {
    const href = typeof a === 'string' ? a : String((a && a.getAttribute && a.getAttribute('href')) || '');
    let m = href.match(/\/novel\/show\.php\?(?:[^#]*&)?id=(\d+)/i);
    if (!m) m = href.match(/\/novels?\/(\d+)(?:[/?#]|$)/i);
    return m ? m[1] : '';
  }

  function novelIdFromCard(card) {
    if (!card || !card.querySelectorAll) return '';
    for (const a of card.querySelectorAll('a[href]')) {
      const id = novelIdFromLink(a);
      if (id) return id;
    }
    return '';
  }

  function reevaluateNovels(ids) {
    if (!ids || !ids.size) return;
    if (isArtworkDetailPage() || isNovelDetailPage()) return;
    const cards = new Set();
    document.querySelectorAll(NOVEL_LINK_SEL).forEach(function (a) {
      const id = novelIdFromLink(a);
      if (!id || !ids.has(id)) return;
      const card = findCard(a);
      if (card && !isIllustrationCard(card)) cards.add(card);
    });
    cards.forEach(evaluateCard);
  }

  function reevaluateNovel(id) {
    reevaluateNovels(new Set([String(id)]));
  }

  // 最后的兜底：只有当页面数据/React 数据都拿不到某个插画的标签时，才对进入视口附近的卡片
  // 极低速补取单个作品元数据。全局串行（同时最多 1 个请求），每次完成后再等待面板设置的间隔
  // （默认 800ms，推荐 500–1200ms，允许 0–1500ms），避免并发或过快请求触发限流报错。
  const ARTWORK_META_PENDING = new Set();
  const artworkFetchQueue = [];
  let artworkFetchActive = false;
  let artworkFetchTimer = 0;
  let artworkViewObserver = null;
  const NOVEL_META_PENDING = new Set();
  const novelFetchQueue = [];
  let novelViewObserver = null;

  function normalizeArtworkInterval(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    return Math.min(ARTWORK_INTERVAL_MAX, Math.max(ARTWORK_INTERVAL_MIN, Math.round(n)));
  }

  function loadArtworkInterval() {
    try {
      const raw = localStorage.getItem(ARTWORK_INTERVAL_KEY);
      if (raw !== null) {
        const n = normalizeArtworkInterval(raw);
        if (n !== null) return n;
      }
    } catch (e) { /* ignore */ }
    return ARTWORK_INTERVAL_DEFAULT;
  }

  let artworkFetchIntervalMs = loadArtworkInterval();

  function enqueueArtworkFetch(id) {
    const sid = String(id);
    if (!sid || ARTWORK_META_PENDING.has(sid)) return;
    const old = ARTWORK_META_CACHE.get(sid);
    if (old) {
      if (old.state === 'done') return;
      if (old.state === 'error' && Date.now() - old.at < 60000) return;
      if (old.state === 'pending' && old.manual) return;
    }
    ARTWORK_META_PENDING.add(sid);
    ARTWORK_META_CACHE.set(sid, { state: 'pending', tags: [], at: Date.now(), manual: true });
    artworkFetchQueue.push(sid);
    pumpArtworkFetchQueue();
  }

  function scheduleArtworkFetch(id, card) {
    const sid = String(id);
    if (!sid || ARTWORK_META_PENDING.has(sid)) return;
    const old = ARTWORK_META_CACHE.get(sid);
    if (old && (old.state === 'done' || old.manual === true || (old.state === 'error' && Date.now() - old.at < 60000))) return;
    if (old && old.state === 'error') { enqueueArtworkFetch(sid); return; }
    if (typeof IntersectionObserver === 'function' && card && card.nodeType === 1) {
      if (!artworkViewObserver) {
        artworkViewObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            artworkViewObserver.unobserve(entry.target);
            const cid = entry.target.__phArtworkId;
            if (cid) enqueueArtworkFetch(cid);
          });
        }, { root: null, rootMargin: '200px 0px' });
      }
      card.__phArtworkId = sid;
      if (!card.__phArtworkObserved) {
        card.__phArtworkObserved = true;
        artworkViewObserver.observe(card);
      }
    } else {
      enqueueArtworkFetch(sid);
    }
  }

  function pumpArtworkFetchQueue() {
    if (artworkFetchActive) return;
    if (!artworkFetchQueue.length) { pumpNovelFetchQueue(); return; }
    if (typeof document.hidden !== 'undefined' && document.hidden) {
      clearTimeout(artworkFetchTimer);
      artworkFetchTimer = setTimeout(pumpArtworkFetchQueue, 500);
      return;
    }
    const id = artworkFetchQueue.shift();
    const cached = ARTWORK_META_CACHE.get(id);
    if (cached && cached.state === 'done') {
      ARTWORK_META_PENDING.delete(id);
      pumpArtworkFetchQueue();
      return;
    }
    if (typeof fetch !== 'function') {
      ARTWORK_META_PENDING.delete(id);
      ARTWORK_META_CACHE.set(id, { state: 'error', tags: [], at: Date.now() });
      return;
    }
    artworkFetchActive = true;
    fetch('/ajax/illust/' + encodeURIComponent(id), {
      method: 'GET',
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || data.error || !data.body) throw new Error('bad illust response');
      const tags = normalizeTagListField(data.body.tags);
      if (!tags) throw new Error('no tags');
      ARTWORK_META_CACHE.set(id, { state: 'done', tags: dedupeTags(tags), at: Date.now() });
    }).catch(function () {
      ARTWORK_META_CACHE.set(id, { state: 'error', tags: [], at: Date.now() });
    }).then(function () {
      ARTWORK_META_PENDING.delete(id);
      artworkFetchActive = false;
      reevaluateArtwork(id);
      clearTimeout(artworkFetchTimer);
      artworkFetchTimer = setTimeout(pumpArtworkFetchQueue, artworkFetchIntervalMs);
    });
  }

  // 小说卡片的简介缺失兜底：与插画共用同一把串行锁和轮询间隔，绝不并发请求。
  function enqueueNovelFetch(id) {
    const sid = String(id);
    if (!sid || NOVEL_META_PENDING.has(sid)) return;
    const old = NOVEL_META_CACHE.get(sid);
    if (old) {
      if (old.state === 'done') return;
      if (old.state === 'error' && Date.now() - old.at < 60000) return;
      if (old.state === 'pending' && old.manual) return;
    }
    NOVEL_META_PENDING.add(sid);
    NOVEL_META_CACHE.set(sid, { state: 'pending', hasHttp: false, at: Date.now(), manual: true });
    novelFetchQueue.push(sid);
    pumpArtworkFetchQueue();
  }

  function scheduleNovelFetch(id, card) {
    const sid = String(id);
    if (!sid || NOVEL_META_PENDING.has(sid)) return;
    const old = NOVEL_META_CACHE.get(sid);
    if (old && (old.state === 'done' || old.manual === true || (old.state === 'error' && Date.now() - old.at < 60000))) return;
    if (old && old.state === 'error') { enqueueNovelFetch(sid); return; }
    if (typeof IntersectionObserver === 'function' && card && card.nodeType === 1) {
      if (!novelViewObserver) {
        novelViewObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            novelViewObserver.unobserve(entry.target);
            const cid = entry.target.__phNovelId;
            if (cid) enqueueNovelFetch(cid);
          });
        }, { root: null, rootMargin: '200px 0px' });
      }
      card.__phNovelId = sid;
      if (!card.__phNovelObserved) {
        card.__phNovelObserved = true;
        novelViewObserver.observe(card);
      }
    } else {
      enqueueNovelFetch(sid);
    }
  }

  function pumpNovelFetchQueue() {
    if (artworkFetchActive || !novelFetchQueue.length) return;
    if (typeof document.hidden !== 'undefined' && document.hidden) {
      clearTimeout(artworkFetchTimer);
      artworkFetchTimer = setTimeout(pumpArtworkFetchQueue, 500);
      return;
    }
    const id = novelFetchQueue.shift();
    const cached = NOVEL_META_CACHE.get(id);
    if (cached && cached.state === 'done') {
      NOVEL_META_PENDING.delete(id);
      pumpArtworkFetchQueue();
      return;
    }
    if (typeof fetch !== 'function') {
      NOVEL_META_PENDING.delete(id);
      NOVEL_META_CACHE.set(id, { state: 'error', hasHttp: false, at: Date.now() });
      return;
    }
    artworkFetchActive = true;
    fetch('/ajax/novel/' + encodeURIComponent(id), {
      method: 'GET',
      credentials: 'same-origin',
      headers: { 'Accept': 'application/json' }
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || data.error || !data.body || typeof data.body.description !== 'string') throw new Error('bad novel response');
      NOVEL_META_CACHE.set(id, { state: 'done', hasHttp: descriptionHasHttp(data.body.description), at: Date.now() });
    }).catch(function () {
      NOVEL_META_CACHE.set(id, { state: 'error', hasHttp: false, at: Date.now() });
    }).then(function () {
      NOVEL_META_PENDING.delete(id);
      artworkFetchActive = false;
      reevaluateNovel(id);
      clearTimeout(artworkFetchTimer);
      artworkFetchTimer = setTimeout(pumpArtworkFetchQueue, artworkFetchIntervalMs);
    });
  }

  // 把长按/拖选得到的文本拆成关键词：
  // 1) 先按空白、逗号、顿号、分号、斜杠、井号等常见分隔符拆开；
  // 2) 再拆开中日韩文字与拉丁字母/数字的连写（如「百合NTR」「オリジナルBL」）；
  // 3) 仍超过 40 字的无分隔长串用词边界分词兜底，避免整段被当成一个关键词。
  function splitKeywords(raw) {
    const source = String(raw == null ? '' : raw).normalize('NFKC');
    const out = [];
    const seen = new Set();

    function pushKeyword(text) {
      const t = cleanRaw(text);
      const n = normalizeTag(t);
      if (!n || seen.has(n)) return;
      seen.add(n);
      out.push(t);
    }

    function pushChunk(chunk) {
      const c = cleanRaw(chunk);
      if (!c) return;
      if (c.length <= MAX_KEYWORD_CHARS) { pushKeyword(c); return; }

      const words = [];
      try {
        if (typeof Intl !== 'undefined' && Intl.Segmenter) {
          const seg = new Intl.Segmenter('zh-Hans', { granularity: 'word' });
          for (const part of seg.segment(c)) {
            const w = cleanRaw(part.segment);
            if (!part.isWordLike || !w) continue;
            if (w.length < 2 && !/^[a-z0-9]+$/i.test(w)) continue;
            words.push(w);
          }
        }
      } catch (e) { /* 老浏览器没有 Intl.Segmenter，退回按长度切块 */ }

      if (words.length) {
        for (const w of words) {
          for (let i = 0; i < w.length; i += MAX_KEYWORD_CHARS) pushKeyword(w.slice(i, i + MAX_KEYWORD_CHARS));
        }
      } else {
        for (let i = 0; i < c.length; i += MAX_KEYWORD_CHARS) pushKeyword(c.slice(i, i + MAX_KEYWORD_CHARS));
      }
    }

    const pieces = source.split(/[\s,，、;；:：|｜/／\\#＃]+/);
    for (const piece of pieces) {
      const cleaned = cleanRaw(piece);
      if (!cleaned) continue;
      const broken = cleaned
        .replace(/([\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af])([A-Za-z0-9])/g, '$1\u0001$2')
        .replace(/([A-Za-z0-9])([\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af])/g, '$1\u0001$2');
      for (const chunk of broken.split('\u0001')) pushChunk(chunk);
    }
    return out;
  }

  // 任意关键词都按“包含”匹配：标签规范化后只要含有该关键词就命中。
  // 不再对短 ASCII 词做整词匹配，例如关键词 bl 也能命中 black / オリジナルBL。
  function tokenMatchesBanned(token, banned) {
    const t = normalizeTag(token);
    const b = normalizeTag(banned);
    if (!t || !b) return false;
    return t.includes(b);
  }

  function loadUserTags() {
    try {
      const raw = localStorage.getItem(USER_TAGS_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? dedupeTags(arr.filter(function (t) { return typeof t === 'string'; })) : [];
    } catch (e) {
      return [];
    }
  }

  let userTags = loadUserTags();

  function saveUserTags() {
    try { localStorage.setItem(USER_TAGS_KEY, JSON.stringify(userTags)); } catch (e) { /* 隐私模式等，忽略 */ }
  }

  // tokens 里可以同时有“显示文本”和“链接里的原始标签”
  function findBannedTag(tokens) {
    const normTokens = [];
    for (const tok of tokens) {
      const t = normalizeTag(tok);
      if (t) normTokens.push(t);
    }
    if (!normTokens.length) return null;
    for (const banned of userTags) {
      const b = normalizeTag(banned);
      if (!b) continue;
      for (const t of normTokens) if (t.includes(b)) return banned;
    }
    return null;
  }

  // =========================================================================
  // 卡片与标签提取
  // =========================================================================

  // 新版 Pixiv（Tailwind/Charcoal 重构后）卡片里的标题/标签链接带稳定的 gtm-* 类名
  const NEW_TITLE_SEL = 'a.gtm-novel-searchpage-result-title, a.gtm-novel-searchpage-result-series-title';
  const NEW_TAG_SEL = 'a.gtm-novel-searchpage-result-tag';

  function isNewNovelCard(node) {
    if (!node || node.nodeType !== 1 || !node.querySelector) return false;
    const titleCount = node.querySelectorAll(NEW_TITLE_SEL).length;
    if (titleCount < 1 || titleCount > 4) return false;
    const tags = node.querySelectorAll(NEW_TAG_SEL);
    if (tags.length < 1 || tags.length > 40) return false;
    // 如果内部已经有更小的“标题 + 标签”容器，说明当前节点是外层包裹或页面容器，不是卡片
    let p = tags[0].parentElement;
    while (p && p !== node) {
      if (p.querySelector(NEW_TITLE_SEL)) {
        const it = p.querySelectorAll(NEW_TITLE_SEL).length;
        const ic = p.querySelectorAll(NEW_TAG_SEL).length;
        if (it >= 1 && it <= 4 && ic >= 1 && ic <= 40) return false;
      }
      p = p.parentElement;
    }
    return true;
  }

  // 不依赖 Pixiv 生成的 class：只要一个不太大的容器同时包含小说标题链接和标签链接，
  // 且内部没有更小的同类容器，就把它当作作品卡片。用于应对页面改版后 gtm/sc-* 类名失效。
  function isGenericNovelCard(node) {
    if (!node || node.nodeType !== 1 || !node.querySelectorAll) return false;
    if (!/^(DIV|ARTICLE|SECTION|LI)$/.test(node.tagName)) return false;
    if (node.closest && node.closest('#' + UI_HOST_ID)) return false;
    if (node.closest && node.closest('nav, aside, header, footer')) return false;
    const tagCount = node.querySelectorAll(TAG_LINK_SEL).length;
    if (tagCount < 1 || tagCount > 40) return false;
    const workCount = node.querySelectorAll(WORK_LINK_SEL).length;
    if (workCount < 1 || workCount > 8) return false;
    for (const child of node.children) {
      if (!child.querySelector) continue;
      const ct = child.querySelectorAll(TAG_LINK_SEL).length;
      if (ct < 1 || ct > 40) continue;
      const cw = child.querySelectorAll(WORK_LINK_SEL).length;
      if (cw >= 1 && cw <= 8) return false;
    }
    return true;
  }

  function isCardLike(node) {
    if (!node || node.nodeType !== 1) return false;
    if (node.matches(CARD_SEL)) return true;
    if (isNewNovelCard(node)) return true;
    if (isGenericNovelCard(node)) return true;
    if (node.tagName === 'LI') {
      // 兼容旧版 DOM 的 li 卡片。排除导航/菜单类 li
      return !node.querySelector('ul, ol') &&
        !!node.querySelector('a[href*="/novel/"], a[href*="/artworks/"], a[href*="/artwork/"]');
    }
    return false;
  }

  // 从 start 向上找“作品卡片”容器；找不到（如导航栏标签）返回 null
  function findCard(start) {
    let el = start && start.nodeType === 1 ? start : (start && start.parentElement);
    if (!el) return null;
    let depth = 0;
    while (el && el !== document.body && el !== document.documentElement && depth < 16) {
      if (isCardLike(el)) return el;
      el = el.parentElement;
      depth++;
    }
    return null;
  }

  function distinctArtworkIds(node) {
    const ids = new Set();
    if (!node || !node.querySelectorAll) return ids;
    for (const a of node.querySelectorAll(ARTWORK_LINK_SEL)) {
      const id = artworkIdFromLink(a);
      if (id) ids.add(id);
    }
    return ids;
  }

  // 新版插画搜索卡片即使没有标签链接，也能从“作品链接 + 缩略图”向上找到只含该作品 ID 的卡片容器。
  function findArtworkCard(start) {
    if (isArtworkDetailPage()) return null;
    const id = artworkIdFromLink(start);
    if (!id) return null;
    let el = start && start.nodeType === 1 ? start : (start && start.parentElement);
    let best = null;
    let depth = 0;
    while (el && el !== document.body && el !== document.documentElement && depth < 14) {
      if (el.id === UI_HOST_ID || (el.closest && el.closest('#' + UI_HOST_ID))) break;
      if (/^(NAV|ASIDE|HEADER|FOOTER)$/.test(el.tagName)) break;
      const ids = distinctArtworkIds(el);
      if (ids.size > 1) break;
      if (ids.size === 1 && ids.has(id)) {
        const hasVisual = el.querySelector('img, canvas, picture, video, [style*="background-image"]');
        const links = el.querySelectorAll(ARTWORK_LINK_SEL).length;
        if (hasVisual || links >= 2) best = el;
      }
      el = el.parentElement;
      depth++;
    }
    return best;
  }

  function collectCards(root) {
    const cards = new Set();
    if (!root || root.nodeType !== 1) return cards;
    if (isCardLike(root)) cards.add(root);
    root.querySelectorAll(CARD_SEL + ', li').forEach(function (n) {
      if (isCardLike(n)) cards.add(n);
    });
    // 新版/改版页面：从作品链接向上找卡片；没有标签链接的插画卡片再按 artwork ID + 缩略图定位
    const detailPage = isArtworkDetailPage();
    root.querySelectorAll(WORK_LINK_SEL).forEach(function (a) {
      let card = findCard(a);
      if (!card && !detailPage) card = findArtworkCard(a);
      if (card) cards.add(card);
    });
    return cards;
  }

  function tagInfoFromAnchor(a) {
    const href = a.getAttribute('href') || '';
    let hrefTag = '';
    const m = /\/tags\/([^/?#]+)/.exec(href);
    if (m) {
      try { hrefTag = cleanRaw(decodeURIComponent(m[1])); } catch (e) { hrefTag = cleanRaw(m[1]); }
    }
    const text = cleanRaw(a.textContent || '');
    return { display: text || hrefTag, hrefTag: hrefTag };
  }

  // 返回 { display: [显示用标签...], lookup: [规范化后的所有可匹配形态] }
  function getCardTags(card) {
    const display = new Set();
    const lookup = new Set();
    const scope = card.querySelector('.tag-container, [class*="display-tags"], [class*="tag-container"]') || card;
    const anchors = scope.querySelectorAll(TAG_LINK_SEL + ', a[class*="tag"]');
    anchors.forEach(function (a) {
      const info = tagInfoFromAnchor(a);
      if (info.display) { display.add(info.display); lookup.add(normalizeTag(info.display)); }
      if (info.hrefTag) lookup.add(normalizeTag(info.hrefTag));
    });
    if (!anchors.length) {
      // 兼容标签不是链接的旧版 DOM
      scope.querySelectorAll('[class*="tag"] span, span[class*="tag"]').forEach(function (s) {
        const t = cleanRaw(s.textContent || '');
        if (t && t.length <= 60) { display.add(t); lookup.add(normalizeTag(t)); }
      });
    }
    return { display: Array.from(display), lookup: Array.from(lookup) };
  }

  // 运行时唯一读取卡片正文/简介/标题等整卡文字的屏蔽规则：
  // 小说卡片全文出现 http 或任意 http(s) 链接即隐藏；插画不做内购/域名过滤。
  // 先按原文字找 http；再压缩掉混入的中文、空白、零宽字符和非 URL 符号，还原被拆散的 https://...。
  function containsHttpLike(raw) {
    const s = String(raw == null ? '' : raw).normalize('NFKC');
    if (/http/i.test(s)) return true;
    const compact = s.replace(/[^A-Za-z0-9:/.?&=%#_~+\-]/g, '');
    return /https?:\/\//i.test(compact);
  }

  // 判断一个 <a> 是否真的是正文/卡片里的 http(s) 外链：
  // 同源站内链接、站内登录/注册/返回地址等相对链接不算；jump.php 外链跳转算。
  function isPurchaseLinkAnchor(a, novelDetailMode) {
    const raw = String((a && a.getAttribute && a.getAttribute('href')) || '').trim();
    if (!raw) return false;
    if (novelDetailMode) {
      // 详情主体包含整页框架：排除导航/分享/社交/登录注册组件，避免把页面按钮误当正文链接。
      if (a.closest && a.closest('header, footer, nav, aside, [role="navigation"], [role="banner"], [role="contentinfo"]')) return false;
      let node = a;
      while (node && node.nodeType === 1) {
        const cls = String(node.className || '');
        const id = String(node.id || '');
        if (/share|social|login|signup/i.test(cls + ' ' + id)) return false;
        if (node.matches && node.matches('.novel-details-view, main, article, [role="main"]')) break;
        node = node.parentElement;
      }
      // 兜底识别没有 share 类名的常见社交分享 intent 链接。
      if (/^https?:\/\/(?:www\.)?(?:twitter\.com|x\.com|pawoo\.net)\/(?:intent|share)(?:\/|\?|$)/i.test(raw)) return false;
    }
    // 绝对 http(s) 链接或协议相对 //host/...：同源站内链接不算，jump.php 外链跳转除外。
    if (/^(?:https?:)?\/\//i.test(raw)) {
      try {
        const u = new URL(raw, location.href);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
        const isJump = /\/jump\.php$/i.test(u.pathname);
        const isPixivHost = /(?:^|\.)pixiv\.net$/i.test(u.hostname);
        if (!isJump && (isPixivHost || u.origin === location.origin)) return false;
        return true;
      } catch (e) {
        return /^https?:\/\//i.test(raw);
      }
    }
    // 站内相对跳转只认 Pixiv 的 jump.php。其它相对链接即使查询参数里带编码后的 https（如登录 return_to）也不算。
    if (/^\/jump\.php(?:\?|$)/i.test(raw)) return true;
    return false;
  }

  function findPurchaseHit(card, illustrationOverride, options) {
    if (!linkFilterEnabled) return '';
    const illustration = typeof illustrationOverride === 'boolean'
      ? illustrationOverride
      : !!(card && card.nodeType === 1 && isIllustrationCard(card));
    if (illustration) return '';
    const cardText = card ? String(card.innerText || card.textContent || '') : '';
    if (containsHttpLike(cardText.normalize('NFKC'))) return 'http';
    const anchors = card && card.querySelectorAll ? card.querySelectorAll('a[href]') : [];
    const novelDetailMode = !!(options && options.novelDetail);
    for (const a of anchors) {
      if (isPurchaseLinkAnchor(a, novelDetailMode)) return 'http';
    }
    return '';
  }

  // =========================================================================
  // 隐藏 / 评估
  // =========================================================================

  const hiddenDisplayPrev = new WeakMap();
  // 仅保存在当前页面内存：每次启用脚本自动清空，最多保留最近 100 条隐藏记录。
  let filterLogs = [];

  function formatFilterLogTime(date) {
    const d = date || new Date();
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + '/' +
      d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
  }

  function normalizeFilterLogUrl(raw) {
    try {
      const u = new URL(String(raw || location.href), location.href);
      if (/^https?:$/i.test(u.protocol)) { u.hash = ''; return u.href; }
    } catch (e) { /* ignore */ }
    return String(location.href || '').split('#')[0];
  }

  function filterLogUrlFor(card, explicitUrl) {
    if (explicitUrl) return normalizeFilterLogUrl(explicitUrl);
    let href = '';
    if (card && card.querySelector) {
      const workLink = card.querySelector(NOVEL_LINK_SEL + ', ' + ARTWORK_LINK_SEL);
      if (workLink) href = workLink.getAttribute('href') || '';
    }
    return normalizeFilterLogUrl(href);
  }

  function shortFilterReason(reason) {
    const s = String(reason || '未知');
    if (s.indexOf('标签：') === 0) return s.slice(3);
    if (s === '购买推销：http') return 'http';
    return s;
  }

  function recordFilterLog(card, reason, context) {
    const url = filterLogUrlFor(card, context && context.url);
    const shortReason = shortFilterReason(reason);
    if (filterLogs.some(function (e) { return e.url === url && e.reason === shortReason; })) return false;
    const time = formatFilterLogTime(new Date());
    filterLogs.push({ url: url, reason: shortReason, time: time, line: url + ' ' + shortReason + ' ' + time });
    if (filterLogs.length > FILTER_LOG_LIMIT) filterLogs.splice(0, filterLogs.length - FILTER_LOG_LIMIT);
    if (ui && !ui.logView.hidden) renderFilterLogs();
    return true;
  }

  // 单独的页面级兜底样式：即使 Pixiv/React 之后重写卡片 inline style，data-ph-hidden 仍强制隐藏。
  function ensureHideStyle() {
    if (document.getElementById(HIDE_STYLE_ID)) return;
    const parent = document.head || document.documentElement;
    if (!parent) return;
    const style = document.createElement('style');
    style.id = HIDE_STYLE_ID;
    style.textContent = '[data-ph-hidden="1"]{display:none!important}';
    parent.appendChild(style);
  }

  function hideCard(card, reason, logContext) {
    if (!card || card.nodeType !== 1) return;
    if (card === document.body || card === document.documentElement) return;
    if (card.dataset.phHidden === '1') return;
    const prev = {
      value: card.style.getPropertyValue('display'),
      priority: card.style.getPropertyPriority('display')
    };
    hiddenDisplayPrev.set(card, prev);
    card.style.setProperty('display', 'none', 'important');
    card.dataset.phHidden = '1';
    card.dataset.phReason = reason || '';
    recordFilterLog(card, reason, logContext);
    ensureHideStyle();
  }

  function evaluateCard(card) {
    if (!card || card.nodeType !== 1 || card.dataset.phHidden === '1') return;

    // 1) 自定义标签黑名单（标签包含任一关键词即隐藏）
    const info = getCardTags(card);
    const illustration = isIllustrationCard(card);
    // 小说与插画都按全部标签正常匹配自定义关键词，没有内购标签例外
    let tagLookup = info.lookup.slice();
    const artworkId = illustration ? artworkIdFromCard(card) : '';
    if (illustration && artworkId) {
      const meta = ARTWORK_META_CACHE.get(artworkId);
      if (meta && meta.state === 'done' && meta.tags.length) {
        tagLookup = tagLookup.concat(meta.tags);
      }
    }
    const byTag = findBannedTag(tagLookup);
    if (byTag) { hideCard(card, '标签：' + byTag); return; }

    // 2) 小说购买链接一刀切 http；可在面板中关闭。插画不做内购/域名过滤（扫描整张卡片全文和全部 href）
    if (linkFilterEnabled) {
      const buyHit = findPurchaseHit(card, illustration);
      if (buyHit) { hideCard(card, '购买推销：' + buyHit); return; }

      // 2.5) 小说卡片 DOM 常不渲染简介正文：用页面内嵌/响应元数据或缺失时的低速兜底判断 description 是否含 http(s)。
      if (!illustration) {
        const novelId = novelIdFromCard(card);
        if (novelId) {
          const novelMeta = NOVEL_META_CACHE.get(novelId);
          if (novelMeta && novelMeta.state === 'done' && novelMeta.hasHttp) {
            hideCard(card, '购买推销：http');
            return;
          }
          if (!novelMeta || novelMeta.state !== 'done') scheduleNovelFetch(novelId, card);
        }
      }
    }

    // 3) 列表插画缺少标签时：仅对进入视口附近的卡片低速兜底补取，页面已有数据或 React 数据时不触发
    if (illustration && artworkId && info.lookup.length === 0 && userTags.length > 0) {
      const meta = ARTWORK_META_CACHE.get(artworkId);
      if (!meta || meta.state !== 'done') scheduleArtworkFetch(artworkId, card);
    }
  }

  function findDetailHideTarget() {
    return document.querySelector('main, [role="main"]') ||
      document.getElementById('root') || document.getElementById('app') || null;
  }

  // 插画详情页同样按标签过滤；优先使用页面自身 API 返回的完整标签，否则用详情页 DOM 标签。
  function evaluateDetailPage() {
    if (!isArtworkDetailPage()) return;
    const target = findDetailHideTarget();
    if (!target || target.dataset.phHidden === '1') return;
    const id = currentDetailArtworkId();
    const meta = id ? ARTWORK_META_CACHE.get(id) : null;
    let lookup;
    if (meta && meta.state === 'done' && meta.tags.length) {
      lookup = meta.tags;
    } else {
      const info = getCardTags(target);
      lookup = info.lookup;
    }
    const byTag = findBannedTag(lookup);
    if (byTag) hideCard(target, '标签：' + byTag, { url: location.href });
  }

  function findNovelDetailHideTarget() {
    // 手机触屏版经典结构；新版/桌面结构回退 main、root 或 app。
    return document.querySelector('.novel-details-view') ||
      document.querySelector('main, [role="main"]') ||
      document.querySelector('[class*="novel-detail"]') ||
      document.getElementById('root') || document.getElementById('app') || null;
  }

  function evaluateNovelDetailPage() {
    if (!isNovelDetailPage()) return;
    const target = findNovelDetailHideTarget();
    if (!target || target.dataset.phHidden === '1') return;
    const info = getCardTags(target);
    const byTag = findBannedTag(info.lookup);
    if (byTag) { hideCard(target, '标签：' + byTag, { url: location.href }); return; }
    if (!linkFilterEnabled) return;
    const buyHit = findPurchaseHit(target, false, { novelDetail: true });
    if (buyHit) hideCard(target, '购买推销：' + buyHit, { url: location.href });
  }

  function processRoot(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.closest && root.closest('#' + UI_HOST_ID)) return;
    harvestReactArtworkData(root);
    if (isArtworkDetailPage()) { evaluateDetailPage(); return; }
    if (isNovelDetailPage()) { evaluateNovelDetailPage(); return; }
    try {
      const cards = collectCards(root);
      root.querySelectorAll(TAG_LINK_SEL).forEach(function (a) {
        // 让标签链接可被拖选文字（默认拖拽会拖走链接、选不中文字）；仍需配合 dragstart 拦截
        if (a.getAttribute('draggable') !== 'false') a.setAttribute('draggable', 'false');
      });
      // 新增节点位于卡片内部（例如简介延迟渲染）时，也重新评估外层卡片
      const outer = findCard(root);
      if (outer) cards.add(outer);
      cards.forEach(evaluateCard);
    } catch (e) {
      console.error('[pixiv-hide] processRoot error:', e);
    }
  }

  function unhideAll() {
    document.querySelectorAll('[data-ph-hidden]').forEach(function (c) {
      const prev = hiddenDisplayPrev.get(c);
      if (prev && prev.value) c.style.setProperty('display', prev.value, prev.priority || '');
      else c.style.removeProperty('display');
      hiddenDisplayPrev.delete(c);
      delete c.dataset.phHidden;
      delete c.dataset.phReason;
    });
  }

  function rescan() {
    if (document.body) processRoot(document.body);
  }

  function renderLinkFilterState() {
    if (!ui || !ui.linkToggle) return;
    const on = linkFilterEnabled;
    ui.linkToggle.textContent = on ? tr('linkFilterOn') : tr('linkFilterOff');
    ui.linkToggle.title = on ? tr('linkFilterTitleOn') : tr('linkFilterTitleOff');
    ui.linkToggle.setAttribute('aria-checked', on ? 'true' : 'false');
    ui.linkToggle.classList.toggle('on', on);
  }

  function setLinkFilterEnabled(next) {
    const enabled = !!next;
    if (enabled === linkFilterEnabled) return;
    linkFilterEnabled = enabled;
    try { localStorage.setItem(LINK_FILTER_KEY, enabled ? '1' : '0'); } catch (e) { /* ignore */ }
    renderLinkFilterState();
    // 关闭后立即恢复仅因 http 隐藏的卡片/详情，随后只按仍生效的标签黑名单重新扫描；开启则相反。
    unhideAll();
    rescan();
    showToast(enabled ? tr('linkFilterEnabledToast') : tr('linkFilterDisabledToast'));
  }

  // =========================================================================
  // 拉黑 / 移除
  // =========================================================================

  function previewKeywords(list) {
    const shown = list.slice(0, 3).map(function (t) {
      return t.length > 12 ? t.slice(0, 11) + '…' : t;
    });
    return shown.join(tr('listSep')) + (list.length > 3 ? tr('listMore') : '');
  }

  // 批量写入已经拆好的关键词：只保存/重扫一次，撤销时只移除本次新增项
  function insertKeywords(list) {
    const added = [];
    const duplicates = [];
    for (const raw of list) {
      const tag = cleanRaw(raw);
      const n = normalizeTag(tag);
      if (!n || tag.length > MAX_KEYWORD_CHARS) continue;
      if (userTags.some(function (t) { return normalizeTag(t) === n; })) {
        duplicates.push(tag);
        continue;
      }
      userTags.push(tag);
      added.push(tag);
    }
    if (!added.length) {
      if (duplicates.length === 1) showToast(tr('dupOne', [duplicates[0]]));
      else if (duplicates.length > 1) showToast(tr('dupMany', [duplicates.length]));
      return added;
    }

    saveUserTags();
    rescan();
    renderPanel();
    let message = added.length === 1
      ? tr('blockedOne', [added[0]])
      : tr('blockedMany', [added.length, previewKeywords(added)]);
    if (duplicates.length) message += tr('skipped', [duplicates.length]);
    showToast(message, {
      label: tr('undo'),
      fn: function () {
        const addedSet = new Set(added.map(normalizeTag));
        userTags = userTags.filter(function (t) { return !addedSet.has(normalizeTag(t)); });
        saveUserTags();
        unhideAll();
        rescan();
        renderPanel();
        showToast(added.length === 1
          ? tr('unblockedOne', [added[0]])
          : tr('undoneMany', [added.length]));
      }
    });
    return added;
  }

  // 单个关键词添加：供调试接口/兼容调用，不做拆分
  function addTag(raw) {
    const tag = cleanRaw(raw);
    if (!tag || tag.length > MAX_KEYWORD_CHARS) return false;
    return insertKeywords([tag]).length > 0;
  }

  // 长按、拖选、手动输入统一走这里：自动拆分长串并批量拉黑其中的关键词
  function addKeywords(raw) {
    return insertKeywords(splitKeywords(raw));
  }

  function removeTag(raw, silent) {
    const n = normalizeTag(raw);
    const before = userTags.length;
    userTags = userTags.filter(function (t) { return normalizeTag(t) !== n; });
    if (userTags.length === before) return false;
    saveUserTags();
    unhideAll();
    rescan();
    renderPanel();
    if (!silent) showToast(tr('unblockedOne', [cleanRaw(raw)]));
    return true;
  }

  function clearUserTags() {
    if (!userTags.length) { showToast(tr('clearNoTags')); return; }
    const prev = userTags.slice();
    userTags = [];
    saveUserTags();
    unhideAll();
    rescan();
    renderPanel();
    showToast(tr('cleared'), {
      label: tr('undo'),
      fn: function () {
        userTags = dedupeTags(prev);
        saveUserTags();
        rescan();
        renderPanel();
        showToast(tr('restored'));
      }
    });
  }

  // =========================================================================
  // 界面（Shadow DOM 隔离，不污染 Pixiv 样式）
  // =========================================================================

  let ui = null;

  const CSS = `
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    .fab{position:fixed;right:14px;bottom:88px;width:36px;height:36px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(28,28,36,.78);color:#fff;font:16px/34px system-ui,sans-serif;text-align:center;cursor:grab;opacity:.5;transition:opacity .15s;pointer-events:auto;backdrop-filter:blur(6px);z-index:2;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
    .fab:hover{opacity:1}
    .fab.dragging{cursor:grabbing;opacity:1;transition:none}
    .panel{position:fixed;right:14px;bottom:132px;width:min(304px,calc(100vw - 28px));max-height:min(64vh,540px);overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;background:#17171c;color:#e9e9ee;border:1px solid #35353f;border-radius:14px;box-shadow:0 14px 44px rgba(0,0,0,.5);padding:0 12px 10px;font:13px/1.5 system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;pointer-events:auto;z-index:3}
    .panel-head{position:sticky;top:0;z-index:3;display:flex;align-items:center;gap:6px;margin:0 -12px 4px;padding:12px 12px 8px;background:#17171c;border-bottom:1px solid #2c2c37;border-radius:14px 14px 0 0}
    .panel-title{font-weight:700;font-size:14px;color:#fff}
    .panel-ver{font-size:11px;color:#8b8b98;margin-right:auto}
    .panel-log-btn{border:1px solid #3c3c4b;background:#24242e;color:#d7e2fa;border-radius:7px;padding:2px 8px;font:11px/1.5 inherit;font-weight:600;cursor:pointer;white-space:nowrap}
    .panel-log-btn:hover{color:#fff;background:#30303d;border-color:#555568}
    .icon-btn{background:transparent;border:0;color:#9a9aa8;font-size:14px;line-height:1;padding:2px 4px;cursor:pointer;border-radius:6px}
    .icon-btn:hover{color:#fff;background:#2a2a33}
    .panel-hint{color:#9a9aa8;font-size:12px;line-height:1.55;margin-bottom:10px}
    .panel-rule{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 9px;padding:8px 10px;border:1px solid #30303d;border-radius:9px;background:#1d1d25}
    .rule-label{font-size:12px;color:#d7d7e2;font-weight:600}
    .rule-toggle{min-width:68px;border:1px solid #444455;background:#282833;color:#b9b9c6;border-radius:999px;padding:3px 11px;font:12px/1.45 inherit;font-weight:700;cursor:pointer;white-space:nowrap;touch-action:manipulation}
    .rule-toggle.on{border-color:#2f8f65;background:#173f31;color:#c9ffe2}
    .rule-toggle:active{transform:scale(.97)}
    .panel-sec{font-size:12px;color:#b9b9c6;font-weight:600;margin:10px 0 6px}
    .panel-sec-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .tags-toggle{border:1px solid #3c3c4b;background:#24242e;color:#c9c9d6;border-radius:6px;padding:1px 7px;font:11px/1.5 inherit;font-weight:500;cursor:pointer;white-space:nowrap}
    .tags-toggle:hover{color:#fff;border-color:#555568;background:#2c2c38}
    .count{color:#7d7d8c;font-weight:400}
    .chips{display:flex;flex-wrap:wrap;gap:6px}
    .chip{display:inline-flex;align-items:center;gap:3px;max-width:100%;padding:2px 4px 2px 9px;border-radius:999px;background:#2a2a35;border:1px solid #3c3c4b;color:#ededf2;font-size:12px;line-height:1.5}
    .chip-t{overflow-wrap:anywhere}
    .chip-x{border:0;background:transparent;color:#9a9aa8;cursor:pointer;font-size:14px;line-height:1;padding:0 4px;border-radius:50%}
    .chip-x:hover{color:#fff;background:#e0485a}
    .empty{color:#777785;font-size:12px;padding:2px 0}
    .panel-setting{margin-top:12px;padding:9px 10px;border:1px solid #30303d;border-radius:9px;background:#1d1d25}
    .setting-label{display:block;font-size:12px;color:#d7d7e2;font-weight:600;margin-bottom:5px}
    .setting-row{display:flex;align-items:center;gap:6px}
    .setting-row input{width:88px;min-width:0;background:#0e0e13;border:1px solid #3a3a47;border-radius:7px;color:#f0f0f4;padding:5px 7px;font:12px/1.4 inherit;outline:none}
    .setting-row input:focus{border-color:#4b7fe8}
    .setting-unit{color:#9a9aa8;font-size:11px;white-space:nowrap}
    .setting-row button{margin-left:auto;border:0;border-radius:7px;background:#3467d6;color:#fff;padding:5px 10px;font:12px/1.4 inherit;font-weight:600;cursor:pointer}
    .setting-row button:hover{background:#4277e6}
    .setting-hint{color:#8f8f9f;font-size:11px;line-height:1.5;margin-top:5px}
    .panel-add{display:flex;gap:6px;margin-top:12px}
    .panel-add input{flex:1;min-width:0;background:#0e0e13;border:1px solid #3a3a47;border-radius:8px;color:#f0f0f4;padding:6px 9px;font:13px/1.4 inherit;outline:none}
    .panel-add input:focus{border-color:#4b7fe8}
    .panel-add button{border:0;border-radius:8px;background:#3467d6;color:#fff;padding:6px 12px;font:inherit;font-weight:600;cursor:pointer}
    .panel-add button:hover{background:#4277e6}
    .panel-foot{display:flex;justify-content:space-between;margin-top:10px}
    .link-btn{background:transparent;border:0;color:#8fa8d8;font:12px/1.4 inherit;cursor:pointer;padding:2px 4px;border-radius:6px}
    .link-btn:hover{color:#c6d6f5;background:#24242e}
    .pill{position:fixed;display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:#1f6feb;border:1px solid rgba(255,255,255,.22);color:#fff;font:600 13px/1 system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.4);cursor:pointer;user-select:none;white-space:nowrap;z-index:4;pointer-events:auto}
    .pill:active{background:#155cd0}
    .toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;max-width:calc(100vw - 32px);background:#17171c;color:#f2f2f5;border:1px solid #3a3a47;border-radius:12px;padding:10px 14px;font:13px/1.45 system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.5);pointer-events:auto;z-index:5}
    .toast button{border:0;border-radius:8px;background:#2d6cdf;color:#fff;padding:5px 12px;font:inherit;font-weight:600;cursor:pointer;white-space:nowrap}
    .toast button:hover{background:#3d7cec}
    .log-view{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(680px,calc(100vw - 20px));height:min(80vh,620px);max-height:calc(100vh - 32px);display:flex;flex-direction:column;overflow:hidden;background:#141419;color:#e9e9ee;border:1px solid #3a3a47;border-radius:14px;box-shadow:0 18px 60px rgba(0,0,0,.65);pointer-events:auto;z-index:6;font:13px/1.5 system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
    .log-head{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:12px 14px;background:#1b1b23;border-bottom:1px solid #30303d}
    .log-title{font-weight:700;font-size:15px;color:#fff;margin-right:auto}
    .log-count{font-size:11px;color:#8f8f9f;white-space:nowrap}
    .log-tools{flex:0 0 auto;display:flex;align-items:center;gap:8px;padding:8px 12px;background:#17171d;border-bottom:1px solid #2b2b35}
    .log-btn{border:1px solid #3c3c4b;background:#24242e;color:#dfe3ef;border-radius:8px;padding:5px 12px;font:12px/1.5 inherit;font-weight:600;cursor:pointer}
    .log-btn:hover{background:#30303d;color:#fff}
    .log-btn.danger{color:#ffb4be;border-color:#5a3540}
    .log-tip{font-size:11px;color:#8b8b98;margin-left:auto;white-space:nowrap}
    .log-columns{flex:0 0 auto;display:grid;grid-template-columns:minmax(0,1fr) 78px 128px;column-gap:8px;align-items:center;padding:7px 12px;background:#1e1e27;border-bottom:1px solid #343442;color:#b9bfd0;font-size:11px;font-weight:700;line-height:1.5}
    .log-columns span:nth-child(2),.log-columns span:nth-child(3){padding-left:8px;border-left:1px solid #3a3a47}
    .log-columns span:last-child{text-align:right}
    .log-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:0 12px 6px;background:#101015;user-select:text;-webkit-user-select:text}
    .log-lines{display:flex;flex-direction:column}
    .log-line{display:grid;grid-template-columns:minmax(0,1fr) 78px 128px;column-gap:8px;align-items:start;font:12px/1.6 ui-monospace,SFMono-Regular,Consolas,"Liberation Mono",monospace;color:#d7dce8;padding:6px 0;border-bottom:1px solid #22222c}
    .log-url{display:block;min-width:0;width:100%;padding:0;border:0;background:transparent;color:#9fc3ff;font:inherit;text-align:left;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .log-url:hover{color:#c9dfff;text-decoration:underline}
    .log-line.expanded .log-url{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere;word-break:break-all}
    .log-reason{padding-left:8px;border-left:1px solid #262633;color:#ffd28a;overflow-wrap:anywhere}
    .log-time{padding-left:8px;border-left:1px solid #262633;text-align:right;white-space:nowrap;color:#9da3b3;font-size:11px;line-height:1.75}
    .log-empty{color:#777785;font-size:12px;padding:22px 4px;text-align:center}
  `;

  const SKELETON = [
    '<style>' + CSS + '</style>',
    '<button id="ph-fab" class="fab" type="button" title="' + tr('fabTitle') + '" aria-label="' + tr('fabAria') + '">🚫</button>',
    '<div id="ph-panel" class="panel" hidden>',
    '  <div class="panel-head"><span class="panel-title">' + tr('panelTitle') + '</span><span class="panel-ver">v' + VERSION + '</span><button id="ph-log-open" class="panel-log-btn" type="button" title="' + tr('logOpenTitle') + '">' + tr('logOpen') + '</button><button id="ph-close" class="icon-btn" type="button" aria-label="' + tr('closeAria') + '">✕</button></div>',
    '  <div class="panel-hint">' + tr('panelHint') + '</div>',
    '  <div class="panel-rule"><span class="rule-label">' + tr('linkFilterLabel') + '</span><button id="ph-link-filter-toggle" class="rule-toggle" type="button" role="switch" aria-checked="true">' + tr('linkFilterOn') + '</button></div>',
    '  <div class="panel-sec panel-sec-row"><span>' + tr('customLabel') + ' <span id="ph-user-count" class="count"></span></span><button id="ph-tags-toggle" class="tags-toggle" type="button" aria-controls="ph-user-tags" aria-expanded="true">' + tr('tagsCollapse') + '</button></div>',
    '  <div id="ph-user-tags" class="chips"></div>',
    '  <div class="panel-setting">',
    '    <label class="setting-label" for="ph-artwork-interval">' + tr('intervalLabel') + '</label>',
    '    <div class="setting-row"><input id="ph-artwork-interval" type="number" min="' + ARTWORK_INTERVAL_MIN + '" max="' + ARTWORK_INTERVAL_MAX + '" step="100" inputmode="numeric"><span class="setting-unit">' + tr('intervalUnit') + '</span><button id="ph-artwork-interval-save" type="button">' + tr('save') + '</button></div>',
    '    <div class="setting-hint">' + tr('intervalHint') + '</div>',
    '  </div>',
    '  <div class="panel-add"><input id="ph-input" type="text" maxlength="40" placeholder="' + tr('inputPlaceholder') + '" autocomplete="off"><button id="ph-add-btn" type="button">' + tr('add') + '</button></div>',
    '  <div class="panel-foot"><button id="ph-clear" type="button" class="link-btn">' + tr('clearCustom') + '</button><button id="ph-rescan" type="button" class="link-btn">' + tr('rescan') + '</button></div>',
    '</div>',
    '<div id="ph-log-view" class="log-view" role="dialog" aria-modal="true" aria-label="' + tr('logDialogAria') + '" hidden>',
    '  <div class="log-head"><span class="log-title">' + tr('logTitle') + '</span><span id="ph-log-count" class="log-count"></span><button id="ph-log-close" class="icon-btn" type="button" aria-label="' + tr('logCloseAria') + '">✕</button></div>',
    '  <div class="log-tools"><button id="ph-log-refresh" class="log-btn" type="button" title="' + tr('refreshTitle') + '">' + tr('refresh') + '</button><button id="ph-log-clear" class="log-btn danger" type="button">' + tr('clear') + '</button><span class="log-tip">' + tr('logTip') + '</span></div>',
    '  <div id="ph-log-columns" class="log-columns"><span>' + tr('colUrl') + '</span><span>' + tr('colReason') + '</span><span>' + tr('colTime') + '</span></div>',
    '  <div id="ph-log-body" class="log-body"><div id="ph-log-lines" class="log-lines"></div></div>',
    '</div>',
    '<button id="ph-pill" class="pill" type="button" hidden><span>🚫</span><span id="ph-pill-label">' + tr('pillBlock') + '</span></button>',
    '<div id="ph-toast" class="toast" hidden><span id="ph-toast-text"></span><button id="ph-undo" type="button" hidden>' + tr('undo') + '</button></div>'
  ].join('\n');

  let pillTag = '';
  let toastTimer = 0;
  let undoAction = null;
  let fabDrag = null;
  let suppressFabClick = false;
  let suppressFabClickTimer = 0;
  let tagsCollapsed = false;
  try { tagsCollapsed = localStorage.getItem(TAGS_COLLAPSED_KEY) === '1'; } catch (e) { /* ignore */ }

  function applyTagsCollapsedState() {
    if (!ui) return;
    ui.userTagsEl.hidden = tagsCollapsed;
    ui.tagsToggle.textContent = tagsCollapsed ? tr('tagsExpand') : tr('tagsCollapse');
    ui.tagsToggle.setAttribute('aria-expanded', tagsCollapsed ? 'false' : 'true');
    ui.tagsToggle.setAttribute('aria-label', tagsCollapsed ? tr('tagsExpandAria') : tr('tagsCollapseAria'));
    ui.tagsToggle.title = tagsCollapsed ? tr('tagsExpandAria') : tr('tagsCollapseAria');
  }

  function setTagsCollapsed(collapsed) {
    tagsCollapsed = !!collapsed;
    try { localStorage.setItem(TAGS_COLLAPSED_KEY, tagsCollapsed ? '1' : '0'); } catch (e) { /* ignore */ }
    applyTagsCollapsedState();
  }

  function clampFabPosition(left, top) {
    const rect = ui.fab.getBoundingClientRect();
    const w = rect.width || 36;
    const h = rect.height || 36;
    const vw = window.innerWidth || document.documentElement.clientWidth || 360;
    const vh = window.innerHeight || document.documentElement.clientHeight || 640;
    const margin = 4;
    const maxX = Math.max(margin, vw - w - margin);
    const maxY = Math.max(margin, vh - h - margin);
    return { x: Math.max(margin, Math.min(left, maxX)), y: Math.max(margin, Math.min(top, maxY)) };
  }

  function applyFabPosition(left, top) {
    const p = clampFabPosition(left, top);
    ui.fab.style.left = p.x + 'px';
    ui.fab.style.top = p.y + 'px';
    ui.fab.style.right = 'auto';
    ui.fab.style.bottom = 'auto';
    return p;
  }

  function loadFabPosition() {
    try {
      const p = JSON.parse(localStorage.getItem(FAB_POS_KEY) || 'null');
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) return p;
    } catch (e) { /* ignore */ }
    return null;
  }

  function saveFabPosition() {
    if (!ui || !ui.fab.style.left) return;
    const r = ui.fab.getBoundingClientRect();
    try { localStorage.setItem(FAB_POS_KEY, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) })); } catch (e) { /* ignore */ }
  }

  function keepFabInViewport() {
    if (!ui || !ui.fab.style.left) return;
    const r = ui.fab.getBoundingClientRect();
    applyFabPosition(r.left, r.top);
  }

  function onFabPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (fabDrag) return;
    const r = ui.fab.getBoundingClientRect();
    fabDrag = { pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, left: r.left, top: r.top, moved: false };
    try { if (ui.fab.setPointerCapture && e.pointerId !== undefined) ui.fab.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  }

  function onFabPointerMove(e) {
    if (!fabDrag) return;
    if (fabDrag.pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== fabDrag.pointerId) return;
    const dx = e.clientX - fabDrag.startX;
    const dy = e.clientY - fabDrag.startY;
    if (!fabDrag.moved && dx * dx + dy * dy < 25) return;
    if (!fabDrag.moved) {
      fabDrag.moved = true;
      ui.fab.classList.add('dragging');
    }
    e.preventDefault();
    applyFabPosition(fabDrag.left + dx, fabDrag.top + dy);
  }

  function onFabPointerUp(e) {
    if (!fabDrag) return;
    if (fabDrag.pointerId !== undefined && e.pointerId !== undefined && e.pointerId !== fabDrag.pointerId) return;
    const moved = fabDrag.moved;
    fabDrag = null;
    ui.fab.classList.remove('dragging');
    try { if (ui.fab.releasePointerCapture && e.pointerId !== undefined) ui.fab.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (!moved) return;
    e.preventDefault();
    saveFabPosition();
    suppressFabClick = true;
    clearTimeout(suppressFabClickTimer);
    suppressFabClickTimer = setTimeout(function () { suppressFabClick = false; }, 0);
  }

  function onFabPointerCancel() {
    if (!fabDrag) return;
    const moved = fabDrag.moved;
    fabDrag = null;
    ui.fab.classList.remove('dragging');
    if (moved) saveFabPosition();
  }

  function ensureUI() {
    if (ui) return ui;
    const host = document.createElement('div');
    host.id = UI_HOST_ID;
    host.setAttribute('data-ph-ui', '1');
    host.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;pointer-events:none;';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = SKELETON;
    const q = function (id) { return root.getElementById(id); };
    ui = {
      host: host, root: root,
      fab: q('ph-fab'), panel: q('ph-panel'), close: q('ph-close'),
      linkToggle: q('ph-link-filter-toggle'),
      logOpen: q('ph-log-open'), logView: q('ph-log-view'), logCount: q('ph-log-count'),
      logLines: q('ph-log-lines'), logBody: q('ph-log-body'),
      logRefresh: q('ph-log-refresh'), logClear: q('ph-log-clear'), logClose: q('ph-log-close'),
      userTagsEl: q('ph-user-tags'), userCount: q('ph-user-count'), tagsToggle: q('ph-tags-toggle'),
      metaInterval: q('ph-artwork-interval'), metaSave: q('ph-artwork-interval-save'),
      input: q('ph-input'), addBtn: q('ph-add-btn'), clearBtn: q('ph-clear'), rescanBtn: q('ph-rescan'),
      pill: q('ph-pill'), pillLabel: q('ph-pill-label'),
      toast: q('ph-toast'), toastText: q('ph-toast-text'), undo: q('ph-undo')
    };

    ui.fab.addEventListener('pointerdown', onFabPointerDown);
    ui.fab.addEventListener('click', function (e) {
      e.stopPropagation();
      if (suppressFabClick) {
        suppressFabClick = false;
        clearTimeout(suppressFabClickTimer);
        e.preventDefault();
        return;
      }
      togglePanel();
    });
    window.addEventListener('pointermove', onFabPointerMove, { passive: false });
    window.addEventListener('pointerup', onFabPointerUp);
    window.addEventListener('pointercancel', onFabPointerCancel);
    window.addEventListener('resize', keepFabInViewport);
    ui.close.addEventListener('click', function () { togglePanel(false); });
    ui.linkToggle.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      setLinkFilterEnabled(!linkFilterEnabled);
    });
    ui.logOpen.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      toggleLogView(true);
    });
    ui.logClose.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      toggleLogView(false);
    });
    ui.logRefresh.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      renderFilterLogs();
      // “刷新”重载当前网页：脚本重新启用、内存日志重新初始化，再由在线过滤生成新日志。
      try { location.reload(); } catch (err) { /* ignore */ }
    });
    ui.logClear.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      filterLogs = [];
      renderFilterLogs();
    });
    ui.tagsToggle.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      setTagsCollapsed(!tagsCollapsed);
    });
    ui.rescanBtn.addEventListener('click', function () { unhideAll(); rescan(); showToast(tr('rescanDone')); });
    ui.clearBtn.addEventListener('click', function () { clearUserTags(); });
    ui.metaSave.addEventListener('click', function () { saveArtworkIntervalFromInput(); });
    ui.metaInterval.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); saveArtworkIntervalFromInput(); }
    });
    ui.addBtn.addEventListener('click', function () { submitManualTag(); });
    ui.input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); submitManualTag(); }
    });
    // 点击面板时不要冒泡到页面
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(function (type) {
      ui.panel.addEventListener(type, function (e) { e.stopPropagation(); });
      ui.logView.addEventListener(type, function (e) { e.stopPropagation(); });
    });

    // 选中文字后的“拉黑”浮钮：mousedown preventDefault 保住选区
    ui.pill.addEventListener('mousedown', function (e) { e.preventDefault(); });
    ui.pill.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    ui.pill.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      const t = pillTag;
      hidePill();
      try { const sel = window.getSelection(); if (sel) sel.removeAllRanges(); } catch (err) { /* ignore */ }
      if (t) addKeywords(t);
    });

    ui.undo.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      clearTimeout(toastTimer);
      ui.toast.hidden = true;
      const fn = undoAction; undoAction = null;
      if (fn) { try { fn(); } catch (err) { console.error('[pixiv-hide] undo error:', err); } }
    });

    document.documentElement.appendChild(host);
    ui.metaInterval.value = String(artworkFetchIntervalMs);
    renderLinkFilterState();
    const savedFabPos = loadFabPosition();
    if (savedFabPos) applyFabPosition(savedFabPos.x, savedFabPos.y);
    renderFilterLogs();
    return ui;
  }

  function submitManualTag() {
    if (!ui) return;
    const v = ui.input.value;
    if (addKeywords(v).length) ui.input.value = '';
  }

  function saveArtworkIntervalFromInput() {
    if (!ui) return;
    const raw = String(ui.metaInterval.value || '').trim();
    const n = Number(raw);
    if (raw === '' || !Number.isFinite(n)) {
      ui.metaInterval.value = String(artworkFetchIntervalMs);
      showToast(tr('invalidInterval'));
      return;
    }
    const rounded = Math.round(n);
    const next = normalizeArtworkInterval(rounded);
    artworkFetchIntervalMs = next;
    try { localStorage.setItem(ARTWORK_INTERVAL_KEY, String(next)); } catch (e) { /* ignore */ }
    ui.metaInterval.value = String(next);
    if (artworkFetchQueue.length && !artworkFetchActive) {
      clearTimeout(artworkFetchTimer);
      artworkFetchTimer = setTimeout(pumpArtworkFetchQueue, artworkFetchIntervalMs);
    }
    if (next !== rounded) {
      showToast(tr('intervalAdjusted', [next, ARTWORK_INTERVAL_MIN, ARTWORK_INTERVAL_MAX]));
    } else if (next < 500 || next > 1200) {
      showToast(tr('intervalSetRecommended', [next]));
    } else {
      showToast(tr('intervalSet', [next]));
    }
  }

  function togglePanel(force) {
    if (!ui) return;
    const show = force !== undefined ? !!force : ui.panel.hidden;
    if (show) ui.logView.hidden = true;
    ui.panel.hidden = !show;
    if (show) renderPanel();
  }

  function renderFilterLogs() {
    if (!ui) return;
    ui.logLines.textContent = '';
    const count = filterLogs.length;
    ui.logCount.textContent = '· ' + count + ' / ' + FILTER_LOG_LIMIT;
    if (!count) {
      const em = document.createElement('div');
      em.className = 'log-empty';
      em.textContent = tr('emptyLogs');
      ui.logLines.appendChild(em);
      return;
    }
    // 最新日志排在最上面；界面用三列表格展示，长网址默认省略并可点击展开/折叠。
    for (let i = filterLogs.length - 1; i >= 0; i--) {
      const entry = filterLogs[i];
      const row = document.createElement('div');
      row.className = 'log-line';
      const urlCell = document.createElement('button');
      urlCell.type = 'button';
      urlCell.className = 'log-url';
      urlCell.textContent = entry.url;
      urlCell.title = entry.url;
      urlCell.setAttribute('aria-label', tr('expandUrlAria', [entry.url]));
      urlCell.setAttribute('aria-expanded', 'false');
      urlCell.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        const expanded = row.classList.toggle('expanded');
        urlCell.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      });
      const reasonCell = document.createElement('span');
      reasonCell.className = 'log-reason';
      reasonCell.textContent = entry.reason;
      const timeCell = document.createElement('span');
      timeCell.className = 'log-time';
      timeCell.textContent = entry.time;
      row.append(urlCell, reasonCell, timeCell);
      ui.logLines.appendChild(row);
    }
    ui.logBody.scrollTop = 0;
  }

  function toggleLogView(force) {
    if (!ui) return;
    const show = force !== undefined ? !!force : ui.logView.hidden;
    if (show) {
      ui.panel.hidden = true;
      renderFilterLogs();
    }
    ui.logView.hidden = !show;
  }

  function makeChip(tag) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    const txt = document.createElement('span');
    txt.className = 'chip-t';
    txt.textContent = tag;
    chip.appendChild(txt);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-x';
    b.textContent = '×';
    b.title = tr('removeTitle', [tag]);
    b.setAttribute('aria-label', tr('removeAria', [tag]));
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation(); removeTag(tag);
    });
    chip.appendChild(b);
    return chip;
  }

  function renderPanel() {
    if (!ui) return;
    ui.userTagsEl.textContent = '';
    if (!userTags.length) {
      const em = document.createElement('div');
      em.className = 'empty';
      em.textContent = tr('emptyTags');
      ui.userTagsEl.appendChild(em);
    } else {
      userTags.forEach(function (t) { ui.userTagsEl.appendChild(makeChip(t)); });
    }
    ui.userCount.textContent = userTags.length ? '· ' + userTags.length : '';
    applyTagsCollapsedState();
  }

  function showToast(text, action) {
    ensureUI();
    ui.toastText.textContent = text;
    undoAction = action && typeof action.fn === 'function' ? action.fn : null;
    if (undoAction) {
      ui.undo.hidden = false;
      ui.undo.textContent = action.label || tr('undo');
    } else {
      ui.undo.hidden = true;
    }
    ui.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      if (ui) { ui.toast.hidden = true; undoAction = null; }
    }, undoAction ? 6500 : 3000);
  }

  // =========================================================================
  // 长按标签拉黑
  // =========================================================================

  let press = null;
  let selectDrag = null;
  let suppressClickUntil = 0;
  let suppressAnchor = null;

  // 标签链接默认拖动会变成拖链接，不会产生文字选区；需要手动框选时由脚本根据指针坐标建立选区。
  function caretRangeAt(x, y) {
    if (document.caretRangeFromPoint) return document.caretRangeFromPoint(x, y);
    if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      if (!p) return null;
      const r = document.createRange();
      r.setStart(p.offsetNode, p.offset);
      r.collapse(true);
      return r;
    }
    return null;
  }

  function applyDragSelection(d) {
    const r1 = caretRangeAt(d.startX, d.startY);
    const r2 = caretRangeAt(d.x, d.y);
    if (!r1 || !r2) return;
    const range = document.createRange();
    try {
      if (r1.compareBoundaryPoints(Range.START_TO_START, r2) <= 0) {
        range.setStart(r1.startContainer, r1.startOffset);
        range.setEnd(r2.startContainer, r2.startOffset);
      } else {
        range.setStart(r2.startContainer, r2.startOffset);
        range.setEnd(r1.startContainer, r1.startOffset);
      }
    } catch (e) { return; }
    const sel = window.getSelection ? window.getSelection() : null;
    if (!sel) return;
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function firePress(p) {
    if (!p || p.fired) return;
    p.fired = true;
    clearTimeout(p.timer);
    selectDrag = null;
    suppressClickUntil = Date.now() + 900;
    suppressAnchor = p.a;
    try { if (navigator.vibrate) navigator.vibrate(10); } catch (e) { /* ignore */ }
    hidePill();
    addKeywords(p.tag);
  }

  function cancelPress() {
    if (press && !press.fired) clearTimeout(press.timer);
    press = null;
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return; // 只响应主键/单指
    const target = e.target;
    if (!target || !target.closest) return;
    const a = target.closest(TAG_LINK_SEL);
    if (!a) return;
    const info = tagInfoFromAnchor(a);
    if (!info.display) return;
    if (a.getAttribute('draggable') !== 'false') a.setAttribute('draggable', 'false');
    // 新的按下手势说明上一次长按已经结束，清掉上次残留的点击抑制
    suppressClickUntil = 0;
    suppressAnchor = null;
    hidePill();
    cancelPress();
    const p = {
      a: a, tag: info.display, x: e.clientX, y: e.clientY,
      pointerId: e.pointerId, fired: false, timer: 0
    };
    p.timer = setTimeout(function () { firePress(p); }, LONG_PRESS_MS);
    press = p;
    // 触屏拖动留给页面滚动；其它指针拖动用于手动建立文字选区
    const pt = e.pointerType || 'mouse';
    selectDrag = (pt === 'mouse' || pt === 'pen')
      ? { a: a, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, pointerId: e.pointerId, active: false }
      : null;
  }

  function onPointerMove(e) {
    if (selectDrag && (selectDrag.pointerId === undefined || e.pointerId === undefined || selectDrag.pointerId === e.pointerId)) {
      const s = selectDrag;
      s.x = e.clientX; s.y = e.clientY;
      const sdx = s.x - s.startX, sdy = s.y - s.startY;
      if (!s.active && sdx * sdx + sdy * sdy > MOVE_TOLERANCE * MOVE_TOLERANCE) {
        s.active = true;
        // 拖拽期间及松手后的 click 都不应触发标签跳转
        suppressClickUntil = Date.now() + 1500;
        suppressAnchor = s.a;
      }
      if (s.active) applyDragSelection(s);
    }
    if (!press || press.fired) return;
    if (e.pointerId !== undefined && press.pointerId !== undefined && e.pointerId !== press.pointerId) return;
    const dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (dx * dx + dy * dy > MOVE_TOLERANCE * MOVE_TOLERANCE) cancelPress();
  }

  function onPointerUp(e) {
    if (selectDrag && (selectDrag.pointerId === undefined || e.pointerId === undefined || selectDrag.pointerId === e.pointerId)) {
      const s = selectDrag;
      selectDrag = null;
      if (s.active) {
        suppressClickUntil = Date.now() + 900;
        suppressAnchor = s.a;
        scheduleSelectionCheck();
      }
    }
    if (!press) return;
    if (press.fired) { press = null; return; }
    cancelPress();
  }

  function onPointerCancel() {
    selectDrag = null;
    cancelPress();
  }

  function onContextMenu(e) {
    const target = e.target;
    const a = target && target.closest && target.closest(TAG_LINK_SEL);
    if (!a) return;
    // 触屏长按会触发 contextmenu：拦截并立即拉黑；刚触发过长按的也拦掉
    if ((press && press.a === a) || (Date.now() < suppressClickUntil && suppressAnchor === a)) {
      e.preventDefault();
      e.stopPropagation();
      if (press && !press.fired) firePress(press);
    }
  }

  // 允许在标签链接上拖动选中文字（阻止浏览器直接拖走链接）
  function onDragStart(e) {
    const target = e.target;
    const a = target && target.closest && target.closest(TAG_LINK_SEL);
    if (a) e.preventDefault();
  }

  function onClickCapture(e) {
    if (Date.now() > suppressClickUntil) return;
    const target = e.target;
    const a = target && target.closest && target.closest(TAG_LINK_SEL);
    if (a && a === suppressAnchor) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      suppressClickUntil = 0;
      suppressAnchor = null;
    }
  }

  // =========================================================================
  // 选中标签文字 → 弹出拉黑按钮
  // =========================================================================

  let selTimer = 0;

  function scheduleSelectionCheck() {
    clearTimeout(selTimer);
    selTimer = setTimeout(checkSelection, 120);
  }

  function checkSelection() {
    const sel = window.getSelection ? window.getSelection() : null;
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) { hidePill(); return; }
    const rawText = String(sel.toString() || '');
    const text = rawText.replace(/\s+/g, ' ').trim();
    if (!text || rawText.length > MAX_SELECTION_CHARS) { hidePill(); return; }
    if (Date.now() < suppressClickUntil) { hidePill(); return; }

    const range = sel.getRangeAt(0);
    let node = range.commonAncestorContainer;
    if (!node) { hidePill(); return; }
    let el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || (el.closest && el.closest('#' + UI_HOST_ID))) { hidePill(); return; }

    const a = el.closest ? el.closest(TAG_LINK_SEL) : null;
    let sourceText;
    if (a) {
      // 选中单个标签的一部分也取完整标签名；后续再按分隔符/连写边界拆词
      sourceText = tagInfoFromAnchor(a).display;
    } else {
      const anchors = [];
      if (el.querySelectorAll) {
        el.querySelectorAll(TAG_LINK_SEL).forEach(function (anchor) {
          try { if (range.intersectsNode(anchor)) anchors.push(anchor); } catch (e) { /* ignore */ }
        });
      }
      if (anchors.length > 1) {
        // 拖选多个标签时按标签节点逐个取出，避免相邻标签的显示文字粘成一个词
        sourceText = anchors.map(function (anchor) { return tagInfoFromAnchor(anchor).display; }).join('\n');
      } else {
        sourceText = cleanRaw(text);
      }
    }
    sourceText = cleanRaw(sourceText);
    if (!sourceText || !splitKeywords(sourceText).length) { hidePill(); return; }

    let rect = null;
    try { rect = range.getBoundingClientRect(); } catch (e) { rect = null; }
    if (!rect || (!rect.width && !rect.height)) rect = el.getBoundingClientRect();
    showPill(sourceText, rect);
  }

  function showPill(sourceText, rect) {
    ensureUI();
    const keywords = splitKeywords(sourceText);
    if (!keywords.length) { hidePill(); return; }
    pillTag = sourceText;
    if (keywords.length === 1) {
      const tag = keywords[0];
      ui.pillLabel.textContent = tr('pillBlockOne', [tag.length > 16 ? tag.slice(0, 15) + '…' : tag]);
      ui.pill.title = tag;
    } else {
      ui.pillLabel.textContent = tr('pillBlockMany', [keywords.length]);
      ui.pill.title = keywords.join(tr('listSep'));
    }
    ui.pill.hidden = false;
    const pw = ui.pill.offsetWidth || 180;
    const ph = ui.pill.offsetHeight || 32;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1024;
    const vh = window.innerHeight || document.documentElement.clientHeight || 768;
    let left = (rect.left || 0) + (rect.width || 0) / 2 - pw / 2;
    left = Math.max(8, Math.min(left, vw - pw - 8));
    let top = (rect.bottom || 0) + 10;
    if (top + ph + 8 > vh) top = (rect.top || 0) - ph - 10;
    top = Math.max(8, Math.min(top, vh - ph - 8));
    ui.pill.style.left = Math.round(left) + 'px';
    ui.pill.style.top = Math.round(top) + 'px';
  }

  function hidePill() {
    pillTag = '';
    if (ui) { ui.pill.hidden = true; ui.pill.style.left = ''; ui.pill.style.top = ''; ui.pill.title = ''; }
  }

  // =========================================================================
  // 监听页面变化（节流，SPA 友好）
  // =========================================================================

  const pendingRoots = new Set();
  let flushScheduled = false;

  function flushRoots() {
    flushScheduled = false;
    const roots = Array.from(pendingRoots);
    pendingRoots.clear();
    if (!roots.length) return;
    if (roots.length > 40) { processRoot(document.body); return; }
    for (const r of roots) {
      if (r.isConnected) processRoot(r);
    }
  }

  const observer = new MutationObserver(function (records) {
    for (const r of records) {
      for (const n of r.addedNodes) {
        if (n.nodeType === 1 && n.id !== UI_HOST_ID && n.id !== HIDE_STYLE_ID) pendingRoots.add(n);
      }
    }
    if (pendingRoots.size && !flushScheduled) {
      flushScheduled = true;
      if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(flushRoots);
      else setTimeout(flushRoots, 30);
    }
  });

  function onkeydown(e) {
    if (!ui) return;
    const tag = (e.target && e.target.tagName) || '';
    const typing = tag === 'INPUT' || tag === 'TEXTAREA';
    if (e.key === 'Escape' && !ui.logView.hidden) { toggleLogView(false); return; }
    if (e.key === 'Escape' && !ui.panel.hidden) { togglePanel(false); return; }
    if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'b' || e.key === 'B') && !typing) {
      e.preventDefault();
      togglePanel();
    }
  }

  function init() {
    ensureHideStyle();
    ensureUI();
    renderPanel();

    // 页面监听
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('pointermove', onPointerMove, true);
    document.addEventListener('pointerup', onPointerUp, true);
    document.addEventListener('pointercancel', onPointerCancel, true);
    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('click', onClickCapture, true);
    document.addEventListener('mouseup', scheduleSelectionCheck, true);
    document.addEventListener('keyup', scheduleSelectionCheck, true);
    document.addEventListener('selectionchange', scheduleSelectionCheck);
    document.addEventListener('touchend', function () { setTimeout(scheduleSelectionCheck, 150); }, { capture: true, passive: true });
    window.addEventListener('scroll', hidePill, { capture: true, passive: true });
    window.addEventListener('resize', hidePill, { passive: true });
    document.addEventListener('keydown', onkeydown, true);

    // 其它标签页改了黑名单时同步
    window.addEventListener('storage', function (e) {
      if (e.key === ARTWORK_INTERVAL_KEY || e.key === null) {
        artworkFetchIntervalMs = loadArtworkInterval();
        if (ui) ui.metaInterval.value = String(artworkFetchIntervalMs);
        if (artworkFetchQueue.length && !artworkFetchActive) {
          clearTimeout(artworkFetchTimer);
          artworkFetchTimer = setTimeout(pumpArtworkFetchQueue, artworkFetchIntervalMs);
        }
      }
      if (e.key === LINK_FILTER_KEY || e.key === null) {
        const next = loadLinkFilterEnabled();
        if (next !== linkFilterEnabled) {
          linkFilterEnabled = next;
          renderLinkFilterState();
          unhideAll();
          rescan();
        }
      }
      if (e.key !== USER_TAGS_KEY && e.key !== null) return;
      userTags = loadUserTags();
      unhideAll();
      rescan();
      renderPanel();
    });

    harvestEmbeddedArtworkData();
    processRoot(document.body);
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function diagnose() {
    const cards = collectCards(document.body);
    const reasons = {};
    let genericCards = 0;
    let hiddenCards = 0;
    cards.forEach(function (c) {
      if (isGenericNovelCard(c) && !isNewNovelCard(c) && !c.matches(CARD_SEL)) genericCards++;
      if (c.dataset.phHidden === '1') {
        hiddenCards++;
        const r = c.dataset.phReason || '未知';
        reasons[r] = (reasons[r] || 0) + 1;
      }
    });
    return {
      version: VERSION,
      url: location.href,
      userTags: userTags.slice(),
      cards: cards.size,
      genericCards: genericCards,
      hiddenCards: hiddenCards,
      reasons: reasons,
      artworkMetaCount: ARTWORK_META_CACHE.size,
      novelMetaCount: NOVEL_META_CACHE.size,
      linkFilterEnabled: linkFilterEnabled,
      artworkIntervalMs: artworkFetchIntervalMs,
      logCount: filterLogs.length,
      language: UI_ENGLISH ? 'en' : 'zh',
      hideStyleReady: !!document.getElementById(HIDE_STYLE_ID)
    };
  }

  // 控制台调试 / 自动化测试接口（DOM 初始化完成后暴露，避免测试误判就绪）
  function exposeDebugApi() {
    window.__pixivHide = {
      version: VERSION,
      language: UI_ENGLISH ? 'en' : 'zh',
      addTag: function (t) { return addTag(t); },
      addTags: function (t) { return addKeywords(t); },
      removeTag: function (t) { return removeTag(t); },
      list: function () { return { user: userTags.slice() }; },
      rescan: function () { unhideAll(); rescan(); },
      diagnose: diagnose,
      logs: function () { return filterLogs.map(function (e) { return { url: e.url, reason: e.reason, time: e.time, line: e.line }; }); },
      matches: tokenMatchesBanned,
      splitKeywords: splitKeywords,
      purchaseHit: function (text, hrefs, illustration) {
        const probe = document.createElement('div');
        probe.textContent = String(text == null ? '' : text);
        if (Array.isArray(hrefs)) {
          hrefs.forEach(function (h) {
            const a = document.createElement('a');
            a.setAttribute('href', String(h == null ? '' : h));
            probe.appendChild(a);
          });
        }
        return findPurchaseHit(probe, !!illustration);
      }
    };
  }

  function boot() {
    init();
    exposeDebugApi();
  }

  // 在 document-start 立即旁路监听页面自身请求，确保 SPA 首次请求的响应也能被读取
  installResponseObserver();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
