const express = require("express");
const bcrypt = require("bcryptjs");
const db = require("../db");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("users"));

router.get("/", (req, res) => {
  res.json(db.prepare("SELECT id,name,username,role_id as roleId FROM users").all());
});

router.post("/", (req, res) => {
  const { name, username, password, roleId } = req.body;
  if (!name || !username || !password || !roleId) return res.status(400).json({ error: "بيانات المستخدم غير مكتملة" });
  const exists = db.prepare("SELECT id FROM users WHERE username=?").get(username);
  if (exists) return res.status(400).json({ error: "اسم الدخول مستخدم بالفعل" });
  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare("INSERT INTO users (name,username,password_hash,role_id) VALUES (?,?,?,?)").run(name, username, hash, roleId);
  res.status(201).json({ id: info.lastInsertRowid, name, username, roleId });
});

router.put("/:id", (req, res) => {
  const { name, username, roleId, password } = req.body;
  db.prepare("UPDATE users SET name=?, username=?, role_id=? WHERE id=?").run(name, username, roleId, req.params.id);
  if (password) db.prepare("UPDATE users SET password_hash=? WHERE id=?").run(bcrypt.hashSync(password, 10), req.params.id);
  res.json({ id: Number(req.params.id), name, username, roleId });
});

router.delete("/:id", (req, res) => {
  const count = db.prepare("SELECT COUNT(*) c FROM users").get().c;
  if (count <= 1) return res.status(400).json({ error: "لا يمكن حذف آخر مستخدم فى النظام" });
  db.prepare("DELETE FROM users WHERE id=?").run(req.params.id);
  res.status(204).end();
});

module.exports = router;
