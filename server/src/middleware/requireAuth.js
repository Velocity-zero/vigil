import jwt from 'jsonwebtoken';

/**
 * Verifies the HTTP-only vigil_token JWT cookie and attaches req.user.
 */
export function requireAuth(req, res, next) {
  const token = req.cookies?.vigil_token;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    return next(new Error('JWT_SECRET environment variable is missing.'));
  }

  try {
    const decoded = jwt.verify(token, jwtSecret);
    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name,
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}
