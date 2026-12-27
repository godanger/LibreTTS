// Cloudflare Pages Functions：自动统计节点并生成 Clash 订阅链接
import { fetchAndMerge, saveGeoCache, CACHE_TTL_SECONDS, SOURCES } from './_lib/merge.js';

const CACHE_KEY = 'merged:config:v5'; // v5: 归属地缓存 + ipwho.is HTTPS 兜底
const CACHE_URL = 'https://subscription.internal/__merged_v5__';
const REFRESH_COOLDOWN_MS = 60 * 1000;

const SUB_PATHS = new Set(['/config.yaml', '/sub', '/clash', '/clash.yaml', '/subscription']);

let memoryCache = null; // isolate 内兜底缓存（未绑定 KV 时使用）
let lastForceRefresh = 0;

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
      ...extra,
    },
  });

function background(ctx, promise) {
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(promise);
  else promise.catch(() => {});
}

async function readCache(env) {
  // 1. KV（跨节点共享，推荐绑定 SUB_CACHE）
  if (env && env.SUB_CACHE) {
    try {
      const v = await env.SUB_CACHE.get(CACHE_KEY, 'json');
      if (v && v.yaml && v.stats) return { ...v, cacheSource: 'kv', cached: true };
    } catch (_) {}
  }
  // 2. Cache API
  if (globalThis.caches && globalThis.caches.default) {
    try {
      const r = await globalThis.caches.default.match(CACHE_URL);
      if (r && r.ok) {
        const v = await r.json();
        if (v && v.yaml && v.stats) return { ...v, cacheSource: 'cache-api', cached: true };
      }
    } catch (_) {}
  }
  // 3. 内存兜底
  if (memoryCache && Date.now() - memoryCache.ts < CACHE_TTL_SECONDS * 1000) {
    return { ...memoryCache.data, cacheSource: 'memory', cached: true };
  }
  return null;
}

async function writeCache(env, ctx, data) {
  memoryCache = { ts: Date.now(), data };
  const payload = JSON.stringify(data);
  const tasks = [];
  if (env && env.SUB_CACHE) {
    tasks.push(env.SUB_CACHE.put(CACHE_KEY, payload, { expirationTtl: CACHE_TTL_SECONDS }).catch(() => {}));
  }
  if (globalThis.caches && globalThis.caches.default) {
    tasks.push(
      globalThis.caches.default
        .put(
          CACHE_URL,
          new Response(payload, {
            headers: {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
            },
          })
        )
        .catch(() => {})
    );
  }
  if (tasks.length) background(ctx, Promise.all(tasks));
}

async function getData(env, ctx, force = false) {
  const cached = await readCache(env);
  if (!force && cached) return cached;

  const fresh = await fetchAndMerge({ env: env || {} });
  // 上游大面积 429 / 故障时，回退到上一版缓存，避免订阅节点骤减
  if (cached && fresh.stats.okSources < Math.ceil(cached.stats.okSources * 0.5)) {
    return { ...cached, cacheSource: `${cached.cacheSource}-stale`, cached: true, stale: true };
  }
  saveGeoCache(env, ctx, fresh.geoToCache);
  delete fresh.geoToCache;
  fresh.generatedAt = fresh.stats.generatedAt;
  await writeCache(env, ctx, fresh);
  return { ...fresh, cacheSource: 'origin', cached: false };
}

async function readHits(env) {
  if (!env || !env.STATS_KV) return null;
  try {
    const raw = await env.STATS_KV.get('hits:summary', 'json');
    return raw || { total: 0, today: 0, date: '', lastHitAt: null };
  } catch (_) {
    return null;
  }
}

async function trackHit(env, ctx) {
  if (!env || !env.STATS_KV) return;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const raw = await env.STATS_KV.get('hits:summary', 'json');
    const cur = raw && raw.date === today
      ? { ...raw }
      : { date: today, today: 0, total: Number(raw?.total) || 0, lastHitAt: null };
    cur.total += 1;
    cur.today += 1;
    cur.lastHitAt = new Date().toISOString();
    background(ctx, env.STATS_KV.put('hits:summary', JSON.stringify(cur)).catch(() => {}));
  } catch (_) {}
}

function decorateStats(data, env, hits) {
  return {
    ...data.stats,
    cached: !!data.cached,
    cacheSource: data.cacheSource || 'none',
    ttlSeconds: CACHE_TTL_SECONDS,
    nextRefreshAt: new Date(Date.parse(data.generatedAt) + CACHE_TTL_SECONDS * 1000).toISOString(),
    hits,
    kvEnabled: {
      subCache: !!(env && env.SUB_CACHE),
      statsKv: !!(env && env.STATS_KV),
    },
    endpoints: {
      subscription: '/config.yaml',
      stats: '/api/stats',
      sources: '/api/sources',
    },
    sourceCount: SOURCES.length,
  };
}

export async function onRequestGet(context) {
  const { request, env, ctx, next } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  if (SUB_PATHS.has(path)) {
    const data = await getData(env, ctx, false);
    background(ctx, trackHit(env, ctx));
    return new Response(data.yaml, {
      status: 200,
      headers: {
        'Content-Type': 'text/yaml; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': `public, max-age=600, stale-while-revalidate=300`,
        'Subscription-Userinfo': 'upload=0; download=0; total=0; expire=0',
        'X-Generated-At': data.generatedAt,
        'X-Node-Count': String(data.stats.total),
        'X-Cache': data.cacheSource,
      },
    });
  }

  if (path === '/api/stats') {
    const data = await getData(env, ctx, false);
    const hits = await readHits(env);
    return json(decorateStats(data, env, hits));
  }

  if (path === '/api/sources') {
    const data = await getData(env, ctx, false);
    return json({
      generatedAt: data.generatedAt,
      cached: !!data.cached,
      cacheSource: data.cacheSource,
      sources: data.stats.sources,
      byGroup: data.stats.byGroup,
    });
  }

  if (path === '/api/refresh') {
    const token = url.searchParams.get('token');
    const now = Date.now();
    const hasToken = env && env.REFRESH_TOKEN && token === env.REFRESH_TOKEN;
    if (!hasToken && now - lastForceRefresh < REFRESH_COOLDOWN_MS) {
      const wait = Math.ceil((REFRESH_COOLDOWN_MS - (now - lastForceRefresh)) / 1000);
      const cached = await getData(env, ctx, false);
      const hits = await readHits(env);
      return json({ refreshed: false, cooldown: true, waitSeconds: wait, ...decorateStats(cached, env, hits) });
    }
    lastForceRefresh = now;
    const data = await getData(env, ctx, true);
    const hits = await readHits(env);
    return json({ refreshed: true, ...decorateStats(data, env, hits) });
  }

  if (typeof next === 'function') return next();
  return json({ error: 'Not Found' }, 404);
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}
