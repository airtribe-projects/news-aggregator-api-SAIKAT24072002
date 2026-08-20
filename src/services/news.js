const crypto = require('crypto');

const { config } = require('../config');
const { AppError } = require('../errors');
const { TtlCache } = require('./cache');

const cache = new TtlCache();
const articleCatalog = new Map();

function normalizeArticle(article) {
  if (!article || typeof article !== 'object' || typeof article.url !== 'string' || !article.url) return null;
  return {
    id: crypto.createHash('sha256').update(article.url).digest('hex').slice(0, 24),
    source: article.source && typeof article.source === 'object' ? article.source : null,
    author: article.author || null,
    title: article.title || '',
    description: article.description || null,
    url: article.url,
    urlToImage: article.urlToImage || null,
    publishedAt: article.publishedAt || null,
    content: article.content || null,
  };
}

function cacheKey(kind, query) {
  return `${kind}:${query.trim().toLowerCase()}`;
}

async function requestNews(kind, query) {
  const key = cacheKey(kind, query);
  const cached = cache.get(key);
  if (cached) return { articles: cached, cached: true, providerConfigured: Boolean(config.newsApiKey) };
  if (!config.newsApiKey) return { articles: [], cached: false, providerConfigured: false };

  const endpoint = new URL(`${config.newsApiBaseUrl}/everything`);
  endpoint.searchParams.set('q', query);
  endpoint.searchParams.set('sortBy', 'publishedAt');
  endpoint.searchParams.set('pageSize', '50');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.newsRequestTimeoutMs);
  let upstream;
  try {
    upstream = await fetch(endpoint, {
      headers: { 'X-Api-Key': config.newsApiKey, Accept: 'application/json' },
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw new AppError(504, 'News provider request timed out', 'UPSTREAM_TIMEOUT');
    throw new AppError(503, 'News provider is unavailable', 'UPSTREAM_UNAVAILABLE');
  } finally {
    clearTimeout(timeout);
  }

  let body;
  try {
    body = await upstream.json();
  } catch (_error) {
    throw new AppError(502, 'News provider returned an invalid response', 'INVALID_UPSTREAM_RESPONSE');
  }
  if (!upstream.ok) {
    if (upstream.status === 429) throw new AppError(429, 'News provider rate limit exceeded', 'UPSTREAM_RATE_LIMIT');
    if (upstream.status >= 500) throw new AppError(503, 'News provider is unavailable', 'UPSTREAM_ERROR');
    throw new AppError(502, 'News provider rejected the request', 'UPSTREAM_REJECTED');
  }
  if (!Array.isArray(body.articles)) {
    throw new AppError(502, 'News provider returned an invalid response', 'INVALID_UPSTREAM_RESPONSE');
  }

  const articles = body.articles.map(normalizeArticle).filter(Boolean);
  for (const article of articles) articleCatalog.set(article.id, article);
  cache.set(key, articles, config.cacheTtlMs);
  return { articles, cached: false, providerConfigured: true };
}

module.exports = { getArticle: (id) => articleCatalog.get(id), requestNews };
