import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import mongoose from 'mongoose';
import { User, toUserDto } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const BCRYPT_COST = 10;
const DUMMY_PASSWORD_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8u1qP9X2b7v6N0s4W0v6kG5rZ6m1yK';

function getJwtSecretBytes(env) {
  return new TextEncoder().encode(env.JWT_SECRET);
}

/**
 * Issue a signed session JWT containing subject and authVersion.
 * @param {import('mongoose').Document | Record<string, any>} user
 * @param {{ JWT_SECRET: string, JWT_TTL: string }} env
 */
export async function issueSessionToken(user, env) {
  return new SignJWT({ authVersion: user.authVersion })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user._id.toString())
    .setIssuedAt()
    .setExpirationTime(env.JWT_TTL)
    .sign(getJwtSecretBytes(env));
}

/**
 * Register a new user and return safe User DTO + session JWT.
 * @param {{ name: string, email: string, password: string }} input
 * @param {{ JWT_SECRET: string, JWT_TTL: string }} env
 */
export async function registerUser({ name, email, password }, env) {
  const existing = await User.findOne({ email }).select('_id').lean();
  if (existing) {
    throw new AppError(
      409,
      'EMAIL_ALREADY_EXISTS',
      'An account with this email already exists.'
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  let user;
  try {
    user = await User.create({
      name,
      email,
      passwordHash,
      authVersion: 0,
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        409,
        'EMAIL_ALREADY_EXISTS',
        'An account with this email already exists.'
      );
    }
    throw error;
  }

  const token = await issueSessionToken(user, env);
  return { user: toUserDto(user), token };
}

/**
 * Verify credentials and return safe User DTO + session JWT.
 * @param {{ email: string, password: string }} input
 * @param {{ JWT_SECRET: string, JWT_TTL: string }} env
 */
export async function loginUser({ email, password }, env) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const hashToCheck = user ? user.passwordHash : DUMMY_PASSWORD_HASH;
  const passwordOk = await bcrypt.compare(password, hashToCheck);

  if (!user || !passwordOk) {
    throw new AppError(
      401,
      'INVALID_CREDENTIALS',
      'Email or password is incorrect.'
    );
  }

  const token = await issueSessionToken(user, env);
  return { user: toUserDto(user), token };
}

/**
 * Revoke all active JWTs for a user by incrementing authVersion.
 * @param {string} userId
 */
export async function logoutUser(userId) {
  await User.findByIdAndUpdate(userId, { $inc: { authVersion: 1 } });
}

/**
 * Verify JWT signature, expiry, and current user authVersion.
 * @param {string} token
 * @param {{ JWT_SECRET: string }} env
 */
export async function verifySessionToken(token, env) {
  let payload;
  try {
    const verified = await jwtVerify(token, getJwtSecretBytes(env), {
      algorithms: ['HS256'],
    });
    payload = verified.payload;
  } catch {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required.');
  }

  if (
    typeof payload.sub !== 'string' ||
    !mongoose.Types.ObjectId.isValid(payload.sub) ||
    !Number.isInteger(payload.authVersion)
  ) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required.');
  }

  const user = await User.findById(payload.sub)
    .select('name email authVersion createdAt')
    .lean();
  if (!user || user.authVersion !== payload.authVersion) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required.');
  }

  return toUserDto(user);
}
