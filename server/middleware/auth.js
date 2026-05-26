const jwt = require('jsonwebtoken');

const JWT_SECRET = 'nexus_secret_key_2026';

function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ error: "Access Denied: Missing cryptographic token." });
  }

  try {
    const verified = jwt.verify(token, JWT_SECRET);
    req.user = verified; // Contains user email and role
    next();
  } catch (error) {
    return res.status(403).json({ error: "Forbidden: Security token has expired or is invalid." });
  }
}

module.exports = {
  verifyToken,
  JWT_SECRET
};
