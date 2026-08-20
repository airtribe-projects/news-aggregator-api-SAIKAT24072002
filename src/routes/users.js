const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');

const { config } = require('../config');
const { AppError } = require('../errors');
const { authenticate } = require('../middleware/auth');
const { addUser, findUserByEmail } = require('../storage');
const { asyncHandler } = require('../utils/async-handler');
const { normalizeEmail, requireObject, validatePassword, validatePreferences } = require('../utils/validation');

const usersRouter = express.Router();

usersRouter.post('/signup', asyncHandler(async (request, response) => {
  requireObject(request.body);
  const { name, password } = request.body;
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
    throw new AppError(400, 'A valid name is required', 'INVALID_NAME');
  }
  const email = normalizeEmail(request.body.email);
  validatePassword(password);
  const preferences = validatePreferences(request.body.preferences);
  if (findUserByEmail(email)) throw new AppError(409, 'An account with this email already exists', 'EMAIL_EXISTS');

  const user = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email,
    passwordHash: await bcrypt.hash(password, 12),
    preferences,
    readArticles: new Map(),
    favouriteArticles: new Map(),
  };
  addUser(user);
  response.status(200).json({ user: { id: user.id, name: user.name, email: user.email, preferences } });
}));

usersRouter.post('/login', asyncHandler(async (request, response) => {
  requireObject(request.body);
  const email = normalizeEmail(request.body.email);
  if (typeof request.body.password !== 'string') throw new AppError(400, 'Password is required', 'PASSWORD_REQUIRED');
  const user = findUserByEmail(email);
  const valid = user ? await bcrypt.compare(request.body.password, user.passwordHash) : false;
  if (!valid) throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');

  const token = jwt.sign({}, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresIn,
    subject: user.id,
  });
  response.json({ token });
}));

usersRouter.get('/preferences', authenticate, (request, response) => {
  response.json({ preferences: request.user.preferences });
});

usersRouter.put('/preferences', authenticate, (request, response, next) => {
  try {
    requireObject(request.body);
    request.user.preferences = validatePreferences(request.body.preferences);
    response.json({ preferences: request.user.preferences });
  } catch (error) {
    next(error);
  }
});

module.exports = { usersRouter };
