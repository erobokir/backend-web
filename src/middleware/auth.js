const jwt = require("jsonwebtoken");

/**
 * Memverifikasi JWT dari header Authorization: Bearer <token>.
 * Jika tidak ada token, request tetap diteruskan sebagai role "guest"
 * (dipakai untuk endpoint monitoring publik seperti GET /api/items).
 */
function authenticate(req, _res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    req.user = { role: "guest" };
    return next();
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { id, name, email, role, division }
    return next();
  } catch (err) {
    req.user = { role: "guest" };
    return next();
  }
}

/** Wajib login (role apapun selain guest) */
function requireAuth(req, res, next) {
  if (!req.user || req.user.role === "guest" || !req.user.id) {
    return res.status(401).json({ message: "Silakan login terlebih dahulu." });
  }
  return next();
}

/** Membatasi akses hanya untuk role tertentu, contoh: requireRole("superadmin","ketua") */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Kamu tidak memiliki wewenang untuk mengakses fitur ini.",
      });
    }
    return next();
  };
}

module.exports = { authenticate, requireAuth, requireRole };
