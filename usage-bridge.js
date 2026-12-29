const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const USAGE_BINDING = '__agRequestUsageStats';
let readerPromise = null;

async function getReader() {
  if (!readerPromise) {
    readerPromise = (async () => {
      const { DatabaseSync } = require('node:sqlite');
      const modPath = path.join(os.homedir(), '.gemini', 'antigravity', 'codex-theme', 'core', 'daemon', 'usage-analytics.mjs');
      const { createUsageAnalyticsReader } = await import(pathToFileURL(modPath).href);
      return createUsageAnalyticsReader({
        getDatabaseSync: () => DatabaseSync,
        cacheFile: path.join(os.homedir(), '.gemini', 'antigravity', 'cache', 'codex-theme', 'usage-analytics.json'),
      });
    })();
  }
  return readerPromise;
}

function summarizeSnapshot(snap, rangeKey) {
  const kpis = snap.kpis || {};
  const cal = snap.heatmap?.calendar || {};
  const rawDays = Array.isArray(cal.days) ? cal.days : [];

  // Map date -> tok
  const dayMap = new Map();
  for (const d of rawDays) {
    const key = d && (d.date || d.day);
    if (key) dayMap.set(key, Number(d.tok ?? d.totalTok ?? 0));
  }

  // Build 26 weeks x 7 days grid ending today (Sunday..Saturday or Mon..Sun)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const endDayOfWeek = today.getDay(); // 0=Sun..6=Sat
  const totalCols = 26;
  const totalCells = (totalCols - 1) * 7 + (endDayOfWeek + 1);
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - (totalCells - 1));

  const cells = [];
  let maxDayTok = 0;
  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(startDate);
    dt.setDate(startDate.getDate() + i);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    const key = `${yyyy}-${mm}-${dd}`;
    const tok = dayMap.get(key) || 0;
    if (tok > maxDayTok) maxDayTok = tok;
    cells.push({
      day: key,
      label: `${dt.getMonth() + 1}月${dt.getDate()}日`,
      tok,
    });
  }

  // Peak hour across all days of week
  let peakHour = null;
  let peakVal = -1;
  const hourly = snap.heatmap?.hourly || {};
  const hourTotals = new Array(24).fill(0);
  for (let w = 0; w < 7; w++) {
    const arr = hourly[String(w)];
    if (!Array.isArray(arr)) continue;
    for (let h = 0; h < 24; h++) {
      const cell = arr[h];
      const v = typeof cell === 'number' ? cell : Number(cell?.calls || cell?.totalTok || 0);
      hourTotals[h] += v;
    }
  }
  for (let h = 0; h < 24; h++) {
    if (hourTotals[h] > peakVal && hourTotals[h] > 0) {
      peakVal = hourTotals[h];
      peakHour = h;
    }
  }
  const peakHourStr =
    peakHour === null
      ? '—'
      : peakHour < 12
        ? `上午 ${peakHour === 0 ? 12 : peakHour} 点`
        : `下午 ${peakHour === 12 ? 12 : peakHour - 12} 点`;

  const models = Array.isArray(snap.distributions?.model) ? snap.distributions.model : [];
  const topModel = models[0]?.label || '—';
  const sessions = Array.isArray(snap.topChats) ? snap.topChats.length : Number(kpis.activeChats || 0);
  const messages = Number(kpis.userTurns || kpis.calls || 0);
  const totalTok = Number(kpis.totalTok || 0);
  const activeDays = Number(cal.activeDays || 0);

  return {
    ok: true,
    range: rangeKey,
    sessions,
    messages,
    totalTok,
    activeDays,
    peakHour: peakHourStr,
    topModel,
    maxDayTok,
    cells,
    models: models.slice(0, 6).map((m) => ({
      label: m.label,
      totalTok: Number(m.totalTok || 0),
      calls: Number(m.calls || 0),
      shareTok: Number(m.shareTok || 0),
    })),
  };
}

async function handleUsageRequest(rangeKey = 'all') {
  try {
    const reader = await getReader();
    const dir = path.join(os.homedir(), '.gemini', 'antigravity', 'conversations');
    const range = rangeKey === '7d' ? '7d' : rangeKey === '30d' ? '30d' : 'all';
    const snap = await reader.getUsageAnalytics(dir, { range });
    return summarizeSnapshot(snap, range);
  } catch (err) {
    return { ok: false, error: err && err.message ? err.message : String(err) };
  }
}

module.exports = { USAGE_BINDING, handleUsageRequest };
