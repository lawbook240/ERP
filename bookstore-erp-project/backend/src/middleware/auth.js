const { verifyToken } = require("../utils/jwt");
const db = require("../db");

function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "يجب تسجيل الدخول" });
  try {
    const payload = verifyToken(token);
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(payload.id);
    if (!user) return res.status(401).json({ error: "مستخدم غير موجود" });
    const role = db.prepare("SELECT * FROM roles WHERE id = ?").get(user.role_id);
    req.user = {
      id: user.id,
      name: user.name,
      username: user.username,
      role: { id: role.id, name: role.name, permissions: JSON.parse(role.permissions) },
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: "جلسة غير صالحة، الرجاء تسجيل الدخول مرة أخرى" });
  }
}

function requirePermission(moduleId) {
  return (req, res, next) => {
    if (moduleId === "home") return next();
    if (!req.user?.role?.permissions?.[moduleId]) {
      return res.status(403).json({ error: "لا تملك صلاحية الوصول لهذا القسم" });
    }
    next();
  };
}

module.exports = { authenticate, requirePermission };
