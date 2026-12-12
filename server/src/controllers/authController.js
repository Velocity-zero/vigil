import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';

const AUTH_COOKIE_NAME = 'vigil_token';
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function getBaseCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };
}

function getCookieOptions() {
  return {
    ...getBaseCookieOptions(),
    maxAge: ONE_WEEK_MS,
  };
}

function createAuthToken(user) {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw new Error('JWT_SECRET environment variable is missing.');
  }

  return jwt.sign(
    {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
    },
    jwtSecret,
    { expiresIn: '7d' }
  );
}

function formatUserResponse(user) {
  return {
    id: user._id,
    email: user.email,
    name: user.name,
    avatar: user.avatar || '',
    isDemo: Boolean(user.isDemo),
  };
}

function attachAuthCookie(res, user) {
  const token = createAuthToken(user);
  res.cookie(AUTH_COOKIE_NAME, token, getCookieOptions());
}

/**
 * Verifies a Google ID token, upserts the user, and sets an HTTP-only JWT cookie.
 */
export async function loginWithGoogle(req, res, next) {
  try {
    const googleClientId = process.env.GOOGLE_CLIENT_ID;

    if (!googleClientId || googleClientId === 'your-google-oauth-client-id') {
      return res.status(503).json({
        error: 'Google OAuth is not configured on the server',
      });
    }

    const { credential } = req.body;
    const oauthClient = new OAuth2Client(googleClientId);

    let ticket;
    try {
      ticket = await oauthClient.verifyIdToken({
        idToken: credential,
        audience: googleClientId,
      });
    } catch {
      return res.status(401).json({ error: 'Invalid Google credential token' });
    }

    const payload = ticket.getPayload();

    if (!payload?.email) {
      return res.status(400).json({ error: 'Google account email is required' });
    }

    const normalizedEmail = payload.email.toLowerCase();
    const user = await User.findOneAndUpdate(
      { $or: [{ googleId: payload.sub }, { email: normalizedEmail }] },
      {
        $set: {
          googleId: payload.sub,
          email: normalizedEmail,
          name: payload.name || normalizedEmail,
          avatar: payload.picture || '',
          isDemo: false,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    attachAuthCookie(res, user);
    return res.status(200).json({ user: formatUserResponse(user) });
  } catch (error) {
    return next(error);
  }
}

/**
 * Upserts the dedicated demo developer account and sets an HTTP-only JWT cookie.
 */
export async function loginAsDemo(req, res, next) {
  try {
    const user = await User.findOneAndUpdate(
      { email: 'demo@vigil.dev' },
      {
        $set: {
          email: 'demo@vigil.dev',
          name: 'Demo Developer',
          avatar: '',
          isDemo: true,
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    attachAuthCookie(res, user);
    return res.status(200).json({ user: formatUserResponse(user) });
  } catch (error) {
    return next(error);
  }
}

/**
 * Returns the authenticated user's profile based on the verified JWT cookie.
 */
export async function getCurrentUser(req, res, next) {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(401).json({ error: 'User account no longer exists' });
    }

    return res.status(200).json({ user: formatUserResponse(user) });
  } catch (error) {
    return next(error);
  }
}

/**
 * Clears the HTTP-only authentication cookie.
 */
export function logout(req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getBaseCookieOptions());
  return res.status(200).json({ message: 'Logged out successfully' });
}
