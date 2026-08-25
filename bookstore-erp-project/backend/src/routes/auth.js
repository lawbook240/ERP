const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../db");
const { signToken } = require("../utils/jwt");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.post("/login", (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "يجب إدخال اسم الدخول وكلمة المرور" });

  const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: "بيانات الدخول غير صحيحة" });
  }
  const role = db.prepare("SELECT * FROM roles WHERE id = ?").get(user.role_id);
  const token = signToken({ id: user.id });
  res.json({
    token,
    user: { id: user.id, name: user.name, username: user.username, role: { id: role.id, name: role.name, permissions: JSON.parse(role.permissions) } },
  });
});

router.get("/me", authenticate, (req, res) => res.json({ user: req.user }));

module.exports = router;
