const express = require('express');

const { AppError } = require('../errors');
const { authenticate } = require('../middleware/auth');
const { getArticle, requestNews } = require('../services/news');
const { asyncHandler } = require('../utils/async-handler');

const newsRouter = express.Router();
newsRouter.use(authenticate);

newsRouter.get('/', asyncHandler(async (request, response) => {
  const result = await requestNews('personalized', request.user.preferences.join(' OR '));
  response.json({ news: result.articles, cached: result.cached, providerConfigured: result.providerConfigured });
}));

newsRouter.get('/search/:keyword', asyncHandler(async (request, response) => {
  const keyword = request.params.keyword.trim();
  if (!keyword || keyword.length > 100) throw new AppError(400, 'A valid search keyword is required', 'INVALID_KEYWORD');
  const result = await requestNews('search', keyword);
  response.json({ news: result.articles, cached: result.cached, providerConfigured: result.providerConfigured });
}));

newsRouter.get('/read', (request, response) => response.json({ news: [...request.user.readArticles.values()] }));
newsRouter.get('/favorites', (request, response) => response.json({ news: [...request.user.favouriteArticles.values()] }));

function articleFromRequest(request) {
  const article = getArticle(request.params.id);
  if (!article) throw new AppError(404, 'Article not found; fetch it from news or search first', 'ARTICLE_NOT_FOUND');
  return article;
}

newsRouter.post('/:id/read', (request, response, next) => {
  try {
    const article = articleFromRequest(request);
    const duplicate = request.user.readArticles.has(article.id);
    request.user.readArticles.set(article.id, article);
    response.json({ message: duplicate ? 'Article was already marked as read' : 'Article marked as read', article });
  } catch (error) {
    next(error);
  }
});

newsRouter.post('/:id/favorite', (request, response, next) => {
  try {
    const article = articleFromRequest(request);
    const duplicate = request.user.favouriteArticles.has(article.id);
    request.user.favouriteArticles.set(article.id, article);
    response.json({ message: duplicate ? 'Article was already a favorite' : 'Article added to favorites', article });
  } catch (error) {
    next(error);
  }
});

module.exports = { newsRouter };
