const jwt = require('jsonwebtoken');

const authMiddleware = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) {
    return res.status(403).json({ error: 'Token requerido' });
  }

  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(403).json({ error: 'Formato de token inválido' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretkey123');
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido o expirado' });
  }
};

authMiddleware.requireRole = (...allowedRoles) => (req, res, next) => {
  const userRole = (req.user?.rol || '').toUpperCase();
  const normalized = allowedRoles.map((r) => r.toUpperCase());
  if (!normalized.includes(userRole) && userRole !== 'ADMIN') {
    return res.status(403).json({ error: 'No tienes permisos para acceder a este módulo.' });
  }
  next();
};

module.exports = authMiddleware;
