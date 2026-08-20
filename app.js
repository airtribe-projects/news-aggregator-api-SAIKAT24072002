const express = require('express');

const { usersRouter } = require('./src/routes/users');
const { newsRouter } = require('./src/routes/news');
const { errorHandler, notFoundHandler } = require('./src/middleware/errors');

const app = express();

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));

app.get('/health', (_request, response) => response.json({ status: 'ok' }));
app.use('/users', usersRouter);
app.use('/news', newsRouter);
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
