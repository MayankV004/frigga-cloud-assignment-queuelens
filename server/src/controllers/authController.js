import {
  loginUser,
  logoutUser,
  registerUser,
} from '../services/authService.js';

const TTL_MULTIPLIERS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

function parseTtlMs(ttl) {
  const match = /^(\d+)([smhd])$/.exec(String(ttl).trim());
  if (!match) {
    return 12 * 60 * 60 * 1000;
  }
  return Number(match[1]) * TTL_MULTIPLIERS[match[2]];
}

function getBaseCookieOptions(env) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: env.COOKIE_SECURE,
  };
}

/**
 * Create HTTP handlers for authentication endpoints.
 * @param {{ COOKIE_NAME: string, COOKIE_SECURE: boolean, JWT_SECRET: string, JWT_TTL: string }} env
 */
export function createAuthController(env) {
  const baseCookieOptions = getBaseCookieOptions(env);
  const maxAge = parseTtlMs(env.JWT_TTL);

  return {
    async register(req, res) {
      const { user, token } = await registerUser(req.validated.body, env);
      res.cookie(env.COOKIE_NAME, token, { ...baseCookieOptions, maxAge });
      res.status(201).json({
        data: { user },
        meta: { requestId: req.id },
      });
    },

    async login(req, res) {
      const { user, token } = await loginUser(req.validated.body, env);
      res.cookie(env.COOKIE_NAME, token, { ...baseCookieOptions, maxAge });
      res.status(200).json({
        data: { user },
        meta: { requestId: req.id },
      });
    },

    async logout(req, res) {
      await logoutUser(req.user.id);
      res.clearCookie(env.COOKIE_NAME, baseCookieOptions);
      res.status(200).json({
        data: { loggedOut: true },
        meta: { requestId: req.id },
      });
    },

    async me(req, res) {
      res.status(200).json({
        data: { user: req.user },
        meta: { requestId: req.id },
      });
    },
  };
}
