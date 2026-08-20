const tap = require('tap');
const supertest = require('supertest');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'integration-test-secret-that-is-not-for-production';
process.env.NEWS_API_KEY = 'integration-test-provider-key';
process.env.NEWS_REQUEST_TIMEOUT_MS = '25';
process.env.CACHE_TTL_MS = '1000';

let fetchCalls = 0;
global.fetch = async (url, options) => {
  fetchCalls += 1;
  const keyword = new URL(url).searchParams.get('q');
  if (keyword === 'rate-limit') return { ok: false, status: 429, json: async () => ({}) };
  if (keyword === 'provider-error') return { ok: false, status: 500, json: async () => ({}) };
  if (keyword === 'invalid-json') return { ok: true, status: 200, json: async () => { throw new Error('bad json'); } };
  if (keyword === 'timeout') {
    return new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    });
  }
  return {
    ok: true,
    status: 200,
    json: async () => ({
      articles: [{
        source: { id: 'daily-planet', name: 'Daily Planet' },
        author: 'Lois Lane',
        title: `News about ${keyword}`,
        description: 'Test provider article',
        url: `https://example.test/${encodeURIComponent(keyword)}`,
        publishedAt: '2026-01-01T00:00:00Z',
      }],
    }),
  };
};

const app = require('../app');
const server = supertest(app);

tap.test('complete API integration and edge cases', async (test) => {
  const user = { name: 'Bruce Wayne', email: 'bruce@example.com', password: 'B@tman123', preferences: ['business'] };
  const signup = await server.post('/users/signup').send(user);
  test.equal(signup.status, 200);
  test.notOk(signup.body.user.passwordHash, 'password hash is never exposed');
  test.equal((await server.post('/users/signup').send(user)).status, 409, 'duplicate signup');
  test.equal((await server.post('/users/signup').send({ ...user, email: 'bad' })).status, 400, 'invalid email');
  test.equal((await server.post('/users/signup').send({ ...user, email: 'weak@example.com', password: 'weak' })).status, 400, 'weak password');
  test.equal((await server.post('/users/login').send({ email: user.email, password: 'wrong' })).status, 401);

  const login = await server.post('/users/login').send({ email: user.email, password: user.password });
  const token = login.body.token;
  const auth = { Authorization: `Bearer ${token}` };
  test.equal(login.status, 200);
  test.equal((await server.get('/users/preferences').set('Authorization', 'Token invalid')).status, 401);
  test.equal((await server.get('/users/preferences').set('Authorization', 'Bearer invalid')).status, 401);

  const expired = jwt.sign({}, process.env.JWT_SECRET, { subject: signup.body.user.id, expiresIn: -1 });
  const unknown = jwt.sign({}, process.env.JWT_SECRET, { subject: 'missing-user', expiresIn: '1h' });
  test.equal((await server.get('/users/preferences').set('Authorization', `Bearer ${expired}`)).status, 401);
  test.equal((await server.get('/users/preferences').set('Authorization', `Bearer ${unknown}`)).status, 401);
  test.equal((await server.put('/users/preferences').set(auth).send({ preferences: [] })).status, 400);

  const firstFeed = await server.get('/news').set(auth);
  const callsAfterFirstFeed = fetchCalls;
  const secondFeed = await server.get('/news').set(auth);
  test.equal(firstFeed.status, 200);
  test.equal(firstFeed.body.news.length, 1);
  test.equal(secondFeed.body.cached, true);
  test.equal(fetchCalls, callsAfterFirstFeed, 'cache prevents duplicate upstream request');

  const search = await server.get('/news/search/technology').set(auth);
  const articleId = search.body.news[0].id;
  test.equal(search.status, 200);
  test.equal((await server.post(`/news/${articleId}/read`).set(auth)).status, 200);
  test.equal((await server.post(`/news/${articleId}/read`).set(auth)).status, 200, 'duplicate read is idempotent');
  test.equal((await server.post(`/news/${articleId}/favorite`).set(auth)).status, 200);
  test.equal((await server.get('/news/read').set(auth)).body.news.length, 1);
  test.equal((await server.get('/news/favorites').set(auth)).body.news.length, 1);
  test.equal((await server.post('/news/not-found/read').set(auth)).status, 404);

  test.equal((await server.get('/news/search/rate-limit').set(auth)).status, 429);
  test.equal((await server.get('/news/search/provider-error').set(auth)).status, 503);
  test.equal((await server.get('/news/search/invalid-json').set(auth)).status, 502);
  test.equal((await server.get('/news/search/timeout').set(auth)).status, 504);
  test.equal((await server.get('/unknown')).status, 404);
  test.equal((await server.post('/users/login').set('Content-Type', 'application/json').send('{')).status, 400);
});
