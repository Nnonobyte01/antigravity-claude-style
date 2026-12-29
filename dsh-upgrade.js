const fs = require('fs');
const path = require('path');

const ASSETS_DIR = path.join(__dirname, 'dsh-assets');

function readDataUri(filename, mime) {
  try {
    const buf = fs.readFileSync(path.join(ASSETS_DIR, filename));
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return '';
  }
}

function readText(filename) {
  try {
    return fs.readFileSync(path.join(ASSETS_DIR, filename), 'utf8').trim();
  } catch {
    return '';
  }
}

function buildDshUpgradeScript() {
  const payload = {
    markSvg: readText('claude-mark-clay.svg'),
    wordSvg: readText('claude-word.svg'),
    sprites: {
      idle: readDataUri('crab-idle.png', 'image/png'),
      wave: readDataUri('crab-idle-wave.png', 'image/png'),
      look: readDataUri('crab-idle-look.png', 'image/png'),
      typing: readDataUri('crab-typing.png', 'image/png'),
    },
  };

  return `(${pageDshUpgrade.toString()})(${JSON.stringify(payload)});`;
}

function pageDshUpgrade(ASSETS) {
  const DSH_VER = '20261229-v8';
  if (window.__agDshVersion === DSH_VER) return;
  window.__agDshVersion = DSH_VER;
  if (window.__agDshObs) { try { window.__agDshObs.disconnect(); } catch {} }
  if (window.__agDshTimer) { clearInterval(window.__agDshTimer); }
  window.__agDshUpgraded = true;

  // 1. Mount * Claude brand lockup on the top-left app button
  function mountBrand() {
    if (!ASSETS.markSvg || !ASSETS.wordSvg) return;
    const btns = document.querySelectorAll('button');
    for (const btn of btns) {
      const r = btn.getBoundingClientRect();
      if (r.top >= 0 && r.top < 45 && r.left >= 0 && r.left < 60 && r.width > 20 && r.width < 90) {
        if (btn.querySelector('.dsh-ag-brand')) return;
        const svgs = [...btn.querySelectorAll(':scope > svg, :scope > span > svg')];
        if (svgs.length === 0) continue;
        // Hide the original A logo SVG (first SVG), keep chevron if any
        const firstSvg = svgs[0];
        firstSvg.style.display = 'none';

        const wrap = document.createElement('span');
        wrap.className = 'dsh-ag-brand';
        wrap.setAttribute('data-ag-no-i18n', '');

        const markWrap = document.createElement('span');
        markWrap.innerHTML = ASSETS.markSvg;
        const markEl = markWrap.querySelector('svg');
        if (markEl) {
          markEl.classList.add('dsh-ag-brand-mark');
          wrap.appendChild(markEl);
        }

        const wordWrap = document.createElement('span');
        wordWrap.innerHTML = ASSETS.wordSvg;
        const wordEl = wordWrap.querySelector('svg');
        if (wordEl) {
          wordEl.classList.add('dsh-ag-brand-word');
          wrap.appendChild(wordEl);
        }

        firstSvg.parentNode.insertBefore(wrap, firstSvg);
        btn.style.width = 'auto';
        btn.style.paddingRight = '6px';
        break;
      }
    }
  }

  // 2. Mount Clawd pixel crab above .surface-composer
  const SHEETS = {
    idle: { url: ASSETS.sprites.idle, fw: 24, fh: 16, cols: 8, order: [0, 0, 0, 0, 20, 0, 0, 0], ms: 220 },
    look: { url: ASSETS.sprites.look, fw: 24, fh: 16, cols: 8, order: [0, 4, 4, 0, 17, 17, 0], ms: 260 },
    wave: { url: ASSETS.sprites.wave, fw: 24, fh: 21, cols: 8, order: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], ms: 90 },
    typing: { url: ASSETS.sprites.typing, fw: 28, fh: 14, cols: 8, order: [0, 1, 2, 3, 4, 5], ms: 100 },
  };

  const loadedImages = {};
  for (const [k, s] of Object.entries(SHEETS)) {
    if (!s.url) continue;
    const img = new Image();
    img.src = s.url;
    loadedImages[k] = img;
  }

  let currentMode = 'idle';
  let frameIdx = 0;
  let lastTick = 0;
  let waveUntil = 0;
  let typingUntil = 0;

  function mountCrab() {
    const composer = document.querySelector('.surface-composer');
    if (!composer || composer.querySelector('.dsh-ag-crab-wrap')) return;

    const wrap = document.createElement('div');
    wrap.className = 'dsh-ag-crab-wrap';
    wrap.title = 'Clawd';

    const canvas = document.createElement('canvas');
    canvas.className = 'dsh-ag-crab-canvas';
    canvas.width = 48;
    canvas.height = 36;
    wrap.appendChild(canvas);
    composer.appendChild(wrap);

    wrap.addEventListener('mouseenter', () => {
      waveUntil = Date.now() + 1400;
      frameIdx = 0;
    });
    wrap.addEventListener('click', (e) => {
      e.stopPropagation();
      waveUntil = Date.now() + 2000;
      frameIdx = 0;
    });

    const ta = composer.querySelector('[contenteditable="true"], textarea');
    if (ta) {
      ta.addEventListener('input', () => {
        typingUntil = Date.now() + 1200;
      });
    }

    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    function tick(now) {
      if (!document.contains(canvas)) return;
      const nowMs = Date.now();
      let mode = 'idle';
      if (nowMs < waveUntil) mode = 'wave';
      else if (nowMs < typingUntil) mode = 'typing';
      else if ((Math.floor(nowMs / 8000) % 4) === 3) mode = 'look';

      if (mode !== currentMode) {
        currentMode = mode;
        frameIdx = 0;
      }

      const spec = SHEETS[currentMode];
      const img = loadedImages[currentMode];
      if (img && img.complete && img.naturalWidth > 0 && now - lastTick >= spec.ms) {
        lastTick = now;
        const f = spec.order[frameIdx % spec.order.length];
        frameIdx++;
        const sx = (f % spec.cols) * spec.fw;
        const sy = Math.floor(f / spec.cols) * spec.fh;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const scale = 2;
        const dw = spec.fw * scale;
        const dh = spec.fh * scale;
        const dx = Math.floor((canvas.width - dw) / 2);
        const dy = canvas.height - dh;
        ctx.drawImage(img, sx, sy, spec.fw, spec.fh, dx, dy, dw, dh);
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function scan() {
    mountBrand();
    mountCrab();
    mountQuotaSidebar();
    syncHomeStats();
  }

  // 3. Sidebar 5h / 7d Quota Card (Claude-style)
  let cachedSvc = null;
  let lastQuotaData = null;
  let lastQuotaAt = 0;
  let quotaFetching = false;

  function findCloudCodeSvc() {
    if (cachedSvc && typeof cachedSvc.retrieveUserQuotaSummary === 'function') return cachedSvc;
    try {
      const els = document.querySelectorAll('body *');
      const limit = Math.min(els.length, 320);
      for (let n = 0; n < limit; n++) {
        const el = els[n];
        if (!el) continue;
        const fk = Object.keys(el).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
        if (!fk) continue;
        let f = el[fk];
        for (let i = 0; f && i < 120; i++, f = f.return) {
          const v = f.memoizedProps && f.memoizedProps.value;
          const svc = v && v.core && v.core.cloudCodeService;
          if (svc && typeof svc.retrieveUserQuotaSummary === 'function') {
            cachedSvc = svc;
            return svc;
          }
        }
      }
    } catch {}
    return null;
  }

  function parseResetMs(rt) {
    if (!rt || typeof rt !== 'object') return null;
    const sec = Number(rt.seconds || 0);
    if (!Number.isFinite(sec) || sec <= 0) return null;
    return sec * 1000 + Math.floor(Number(rt.nanos || 0) / 1e6);
  }

  function fmtCountdown(resetMs) {
    if (!resetMs) return '';
    const diff = resetMs - Date.now();
    if (diff <= 0) return '即将重置';
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m 后重置`;
    const hrs = Math.floor(mins / 60);
    const remM = mins % 60;
    if (hrs < 24) return `${hrs}:${String(remM).padStart(2, '0')} 后重置`;
    const dt = new Date(resetMs);
    const w = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][dt.getDay()];
    return `${w} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')} 重置`;
  }

  function parseQuotaGroups(raw) {
    const inner = raw && raw.response && typeof raw.response === 'object' ? raw.response : raw;
    const rawGroups = Array.isArray(inner?.groups) ? inner.groups : [];
    const groups = [];
    for (const g of rawGroups) {
      if (!g || !Array.isArray(g.buckets)) continue;
      let b5 = null, b7 = null;
      for (const b of g.buckets) {
        const w = String(b?.window || '').trim().toLowerCase();
        if (w !== '5h' && w !== 'weekly') continue;
        if (!b.remaining || b.remaining.case !== 'remainingFraction') continue;
        const pct = Math.round(Math.max(0, Math.min(1, Number(b.remaining.value || 0))) * 100);
        const item = { pct, resetMs: parseResetMs(b.resetTime), disabled: b.disabled === true };
        if (w === '5h' && (!b5 || (b5.disabled && !item.disabled))) b5 = item;
        if (w === 'weekly' && (!b7 || (b7.disabled && !item.disabled))) b7 = item;
      }
      if (!b5 && !b7) continue;
      let name = String(g.displayName || '').trim();
      if (/claude/i.test(name)) name = 'Claude';
      else if (/gemini/i.test(name)) name = 'Gemini';
      groups.push({ name, b5, b7 });
    }
    return groups;
  }

  async function refreshQuota(force = false) {
    if (quotaFetching) return;
    const svc = findCloudCodeSvc();
    if (!svc) return;
    quotaFetching = true;
    try {
      const res = await svc.retrieveUserQuotaSummary(force);
      const parsed = parseQuotaGroups(res);
      if (parsed.length > 0) {
        lastQuotaData = parsed;
        lastQuotaAt = Date.now();
        renderQuotaCard();
      }
    } catch {
      cachedSvc = null;
    } finally {
      quotaFetching = false;
    }
  }

  function renderQuotaCard() {
    const el = document.getElementById('dsh-ag-quota');
    if (!el || !lastQuotaData) return;
    el.innerHTML = '';
    lastQuotaData.forEach((g, idx) => {
      const pool = document.createElement('div');
      pool.className = 'dsh-ag-quota-pool';

      const head = document.createElement('div');
      head.className = 'dsh-ag-quota-head';
      const title = document.createElement('span');
      const dot = document.createElement('span');
      dot.className = 'dsh-ag-quota-dot';
      if (idx > 0) dot.style.opacity = '0.45';
      title.appendChild(dot);
      title.appendChild(document.createTextNode(g.name));
      head.appendChild(title);
      if (idx === 0) {
        const tag = document.createElement('span');
        tag.className = 'dsh-ag-quota-tag';
        tag.textContent = '5h / 7d';
        head.appendChild(tag);
      }
      pool.appendChild(head);

      const rows = [];
      if (g.b5) rows.push(['5h', g.b5]);
      if (g.b7) rows.push(['7d', g.b7]);
      for (const [win, b] of rows) {
        const row = document.createElement('div');
        row.className = 'dsh-ag-quota-row';
        row.innerHTML =
          `<span class="dsh-ag-quota-win">${win}</span>` +
          `<div class="dsh-ag-quota-bar"><div class="dsh-ag-quota-fill" style="width:${b.pct}%"></div></div>` +
          `<span class="dsh-ag-quota-pct">${b.pct}%</span>`;
        pool.appendChild(row);
        if (b.resetMs) {
          const rst = document.createElement('div');
          rst.className = 'dsh-ag-quota-reset';
          rst.innerHTML = `<span></span><span>${fmtCountdown(b.resetMs)}</span>`;
          pool.appendChild(rst);
        }
      }
      el.appendChild(pool);
    });
  }

  function mountQuotaSidebar() {
    const sidebar = document.querySelector('.bg-sidebar');
    if (!sidebar) return;
    const setBtn = [...sidebar.querySelectorAll('button, a, div')].find(
      (e) => e.textContent && e.textContent.trim() === '设置' && e.children.length <= 3
    );
    const footer = setBtn ? setBtn.closest('.flex.flex-col.gap-px') || setBtn.parentElement : null;
    if (!footer || !footer.parentElement) return;

    let card = document.getElementById('dsh-ag-quota');
    if (!card) {
      card = document.createElement('div');
      card.id = 'dsh-ag-quota';
      card.className = 'dsh-ag-quota';
      card.setAttribute('data-ag-no-i18n', '');
      card.title = '点击刷新额度';
      card.textContent = '正在获取额度…';
      card.addEventListener('click', () => refreshQuota(true));
      footer.parentElement.insertBefore(card, footer);
      if (lastQuotaData) renderQuotaCard();
    }
    if (!lastQuotaData || Date.now() - lastQuotaAt > 60000) {
      refreshQuota(false);
    }
  }

  // 4. Empty-conversation Home Greeting & Token Usage Card
  let usageStatsData = null;
  let usageTab = 'overview';
  let usageRange = 'all';
  let usageRequested = false;

  window.__agReceiveUsageStats = (data) => {
    if (data && data.ok) {
      usageStatsData = data;
      renderHomeStats();
    }
  };

  function requestUsageStats(range) {
    usageRange = range;
    if (typeof window.__agRequestUsageStats === 'function') {
      window.__agRequestUsageStats(JSON.stringify({ range }));
    }
  }

  function formatCompactTok(n) {
    if (!Number.isFinite(n) || n <= 0) return '0';
    if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
    if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(Math.round(n));
  }

  function isBlankConversation() {
    if (document.querySelector('[role="dialog"]')) return false;
    // If there are rendered message turns or markdown prose inside the chat pane, conversation has started
    const hasTurns = document.querySelector('[data-message-id], [data-testid*="message"], .prose, [class*="markdown-body"]');
    if (hasTurns) return false;
    // Check if the scrollable chat pane above composer has substantial non-home content
    const composer = document.querySelector('.surface-composer');
    if (!composer) return false;
    return true;
  }

  let usageExpanded = false;

  function renderHomeStats() {
    const host = document.getElementById('dsh-ag-home-stats');
    if (!host) return;
    host.innerHTML = '';

    const d = usageStatsData;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'dsh-ag-stats-pill';
    if (ASSETS.markSvg) {
      const m = document.createElement('span');
      m.innerHTML = ASSETS.markSvg;
      const svg = m.querySelector('svg');
      if (svg) {
        svg.style.cssText = 'width:13px;height:13px;flex-shrink:0;display:block;';
        pill.appendChild(svg);
      }
    }
    const label = document.createElement('span');
    if (d) {
      label.textContent = `${d.sessions} 会话 · ${d.messages} 消息 · ${formatCompactTok(d.totalTok)} Token · ${d.activeDays} 活跃天`;
    } else {
      label.textContent = '加载 Token 用量统计…';
    }
    pill.appendChild(label);
    const arrow = document.createElement('span');
    arrow.style.cssText = 'opacity:0.55;font-size:10px;';
    arrow.textContent = usageExpanded ? '▼' : '▲';
    pill.appendChild(arrow);
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      usageExpanded = !usageExpanded;
      renderHomeStats();
    });
    host.appendChild(pill);

    if (!usageExpanded) return;

    // Expandable Popover Card
    const pop = document.createElement('div');
    pop.className = 'dsh-ag-stats-popover';
    pop.addEventListener('click', (e) => e.stopPropagation());
    const card = document.createElement('div');
    card.className = 'dsh-ag-stats-card';

    const hdr = document.createElement('div');
    hdr.className = 'dsh-ag-stats-header';
    const titleWrap = document.createElement('div');
    titleWrap.className = 'dsh-ag-stats-title';
    if (ASSETS.markSvg) {
      const m = document.createElement('span');
      m.innerHTML = ASSETS.markSvg;
      const svg = m.querySelector('svg');
      if (svg) {
        svg.style.cssText = 'width:16px;height:16px;flex-shrink:0;display:block;';
        titleWrap.appendChild(svg);
      }
    }
    const titleTxt = document.createElement('span');
    titleTxt.textContent = '用量概览';
    titleWrap.appendChild(titleTxt);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dsh-ag-stats-close';
    closeBtn.title = '收起 (Esc)';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', () => {
      usageExpanded = false;
      renderHomeStats();
    });
    hdr.appendChild(titleWrap);
    hdr.appendChild(closeBtn);
    card.appendChild(hdr);

    const top = document.createElement('div');
    top.className = 'dsh-ag-stats-top';

    const leftTabs = document.createElement('div');
    leftTabs.className = 'dsh-ag-tabs';
    for (const [id, label] of [['overview', '概览'], ['models', '模型']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dsh-ag-tab' + (usageTab === id ? ' is-active' : '');
      b.textContent = label;
      b.addEventListener('click', () => { usageTab = id; renderHomeStats(); });
      leftTabs.appendChild(b);
    }

    const rightTabs = document.createElement('div');
    rightTabs.className = 'dsh-ag-tabs';
    for (const [id, label] of [['all', '全部'], ['30d', '30 天'], ['7d', '7 天']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dsh-ag-tab' + (usageRange === id ? ' is-active' : '');
      b.textContent = label;
      b.addEventListener('click', () => requestUsageStats(id));
      rightTabs.appendChild(b);
    }

    top.appendChild(leftTabs);
    top.appendChild(rightTabs);
    card.appendChild(top);

    if (!d) {
      const loading = document.createElement('div');
      loading.style.cssText = 'padding:18px 0;text-align:center;opacity:0.6;font-size:12px;';
      loading.textContent = '正在加载 Token 用量统计…';
      card.appendChild(loading);
      pop.appendChild(card);
      host.appendChild(pop);
      return;
    }

    if (usageTab === 'overview') {
      const grid = document.createElement('div');
      grid.className = 'dsh-ag-kpi-grid';
      const items = [
        ['会话数', String(d.sessions)],
        ['消息数', String(d.messages)],
        ['Token 总量', formatCompactTok(d.totalTok)],
        ['活跃天数', String(d.activeDays)],
        ['高峰时段', d.peakHour],
        ['最常用模型', d.topModel],
      ];
      for (const [lbl, val] of items) {
        const box = document.createElement('div');
        box.className = 'dsh-ag-kpi';
        box.innerHTML = `<div class="dsh-ag-kpi-label">${lbl}</div><div class="dsh-ag-kpi-val" title="${val}">${val}</div>`;
        grid.appendChild(box);
      }
      card.appendChild(grid);

      const hm = document.createElement('div');
      hm.className = 'dsh-ag-heatmap';
      const maxT = Math.max(1, d.maxDayTok || 1);
      for (const c of d.cells || []) {
        const cell = document.createElement('div');
        cell.className = 'dsh-ag-hm-cell';
        let lv = 0;
        if (c.tok > 0) {
          const ratio = c.tok / maxT;
          lv = ratio > 0.72 ? 4 : ratio > 0.45 ? 3 : ratio > 0.18 ? 2 : 1;
        }
        cell.setAttribute('data-lv', String(lv));
        cell.title = `${c.label} — ${formatCompactTok(c.tok)} Token`;
        hm.appendChild(cell);
      }
      card.appendChild(hm);

      const books = Math.max(1, Math.round(d.totalTok / 54000));
      const foot = document.createElement('div');
      foot.className = 'dsh-ag-stats-foot';
      foot.innerHTML = `<span>你的 Token 用量相当于 ${books.toLocaleString()} 本《浮士德》。</span><span>过去 26 周</span>`;
      card.appendChild(foot);
    } else {
      const list = document.createElement('div');
      list.className = 'dsh-ag-model-list';
      for (const m of d.models || []) {
        const row = document.createElement('div');
        row.className = 'dsh-ag-model-row';
        const pct = Math.max(0, Math.min(100, Math.round(m.shareTok)));
        row.innerHTML =
          `<div class="dsh-ag-model-head"><span>${m.label}</span><span>${formatCompactTok(m.totalTok)} (${pct}%) · ${m.calls} 次</span></div>` +
          `<div class="dsh-ag-quota-bar"><div class="dsh-ag-quota-fill" style="width:${pct}%"></div></div>`;
        list.appendChild(row);
      }
      if ((d.models || []).length === 0) {
        list.innerHTML = '<div style="opacity:0.6;font-size:12px;padding:12px 0;">暂无模型用量记录</div>';
      }
      card.appendChild(list);
    }

    pop.appendChild(card);
    host.appendChild(pop);
  }

  function syncHomeStats() {
    const composer = document.querySelector('.surface-composer');
    const existing = document.getElementById('dsh-ag-home-stats');
    // Clean up any leftover hidden attributes from earlier versions
    document.querySelectorAll('[data-dsh-hidden-welcome="1"]').forEach((el) => el.removeAttribute('data-dsh-hidden-welcome'));
    if (!composer || !isBlankConversation()) {
      usageExpanded = false;
      if (existing) existing.remove();
      return;
    }
    const anchor = composer.closest('.flex.flex-col.w-full.shrink-0') || composer.parentElement;
    if (!anchor || !anchor.parentElement) return;

    if (!existing) {
      const host = document.createElement('div');
      host.id = 'dsh-ag-home-stats';
      host.className = 'dsh-ag-home-stats';
      host.setAttribute('data-ag-no-i18n', '');
      anchor.parentElement.insertBefore(host, anchor);
      renderHomeStats();
    }
    if (!usageRequested) {
      usageRequested = true;
      requestUsageStats(usageRange);
    }

    // Safely swap the large native welcome 'A' SVG (>=40px) with Claude's clay starburst
    if (ASSETS.markSvg && !document.querySelector('.dsh-ag-welcome-mark')) {
      const svgs = document.querySelectorAll('svg');
      for (const svg of svgs) {
        if (svg.closest('.bg-sidebar') || svg.closest('.surface-composer') || svg.closest('#dsh-ag-home-stats')) continue;
        if (svg.closest('button, a, [role="dialog"]')) continue;
        const r = svg.getBoundingClientRect();
        if (r.width >= 40 && r.width <= 120 && r.height >= 40 && r.height <= 120 && r.top > 40 && r.top < 360) {
          svg.style.display = 'none';
          const wrap = document.createElement('span');
          wrap.innerHTML = ASSETS.markSvg;
          const mark = wrap.querySelector('svg');
          if (mark) {
            mark.classList.add('dsh-ag-welcome-mark');
            svg.parentNode.insertBefore(mark, svg);
          }
          break;
        }
      }
    }
  }

  if (!window.__agDshDocListeners) {
    window.__agDshDocListeners = true;
    document.addEventListener('click', () => {
      if (usageExpanded) {
        usageExpanded = false;
        renderHomeStats();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && usageExpanded) {
        usageExpanded = false;
        renderHomeStats();
      }
    });
  }

  scan();
  window.__agDshTimer = setInterval(() => refreshQuota(false), 60000);
  const obs = new MutationObserver(() => scan());
  obs.observe(document.body || document.documentElement, { childList: true, subtree: true });
  window.__agDshObs = obs;
}

module.exports = { buildDshUpgradeScript };
