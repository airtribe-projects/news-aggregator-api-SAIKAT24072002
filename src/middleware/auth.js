const jwt = require('jsonwebtoken');

const { config } = require('../config');
const { AppError } = require('../errors');
const { findUserById } = require('../storage');

function authenticate(request, _response, next) {
  const authorization = request.get('Authorization');
  if (!authorization) return next(new AppError(401, 'Authorization header is required', 'AUTH_REQUIRED'));

  const match = authorization.match(/^Bearer\s+(\S+)$/i);
  if (!match) return next(new AppError(401, 'Authorization must use the Bearer scheme', 'INVALID_AUTH_FORMAT'));

  try {
    const payload = jwt.verify(match[1], config.jwtSecret, { algorithms: ['HS256'] });
    const user = findUserById(payload.sub);
    if (!user) throw new AppError(401, 'Token user no longer exists', 'UNKNOWN_USER');
    request.user = user;
    return next();
  } catch (error) {
    if (error instanceof AppError) return next(error);
    if (error.name === 'TokenExpiredError') return next(new AppError(401, 'Token has expired', 'TOKEN_EXPIRED'));
    return next(new AppError(401, 'Invalid token', 'INVALID_TOKEN'));
  }
}

module.exports = { authenticate };
