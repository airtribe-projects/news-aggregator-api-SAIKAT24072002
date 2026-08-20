const { AppError } = require('../errors');

function notFoundHandler(request, _response, next) {
  next(new AppError(404, `Route ${request.method} ${request.path} not found`, 'ROUTE_NOT_FOUND'));
}

function errorHandler(error, _request, response, _next) {
  if (error instanceof SyntaxError && error.type === 'entity.parse.failed') {
    return response.status(400).json({ error: { code: 'INVALID_JSON', message: 'Malformed JSON body' } });
  }
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  const message = statusCode === 500 ? 'Internal server error' : error.message;
  const code = error.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');
  if (statusCode === 500 && process.env.NODE_ENV !== 'test') console.error(error);
  return response.status(statusCode).json({ error: { code, message } });
}

module.exports = { errorHandler, notFoundHandler };
