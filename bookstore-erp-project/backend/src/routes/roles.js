const express = require("express");
const db = require("../db");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("users"));

router.get("/", (req, res) => {
  res.json(db.prepare("SELECT * FROM roles").all().map(r => ({ ...r, permissions: JSON.parse(r.permissions) })));
});

router.post("/", (req, res) => {
  const { name, permissions } = req.body;
  if (!name) return res.status(400).json({ error: "اسم الدور مطلوب" });
  const perms = permissions || { home: true };
  const info = db.prepare("INSERT INTO roles (name,permissions) VALUES (?,?)").run(name, JSON.stringify(perms));
  res.status(201).json({ id: info.lastInsertRowid, name, permissions: perms });
});

router.put("/:id", (req, res) => {
  const { name, permissions } = req.body;
  const role = db.prepare("SELECT * FROM roles WHERE id=?").get(req.params.id);
  if (!role) return res.status(404).json({ error: "الدور غير موجود" });
  const newName = name || role.name;
  const newPerms = permissions || JSON.parse(role.permissions);
  db.prepare("UPDATE roles SET name=?, permissions=? WHERE id=?").run(newName, JSON.stringify(newPerms), req.params.id);
  res.json({ id: Number(req.params.id), name: newName, permissions: newPerms });
});

router.delete("/:id", (req, res) => {
  const used = db.prepare("SELECT COUNT(*) c FROM users WHERE role_id=?").get(req.params.id).c;
  if (used > 0) return res.status(400).json({ error: "الدور مستخدم من قبل مستخدمين ولا يمكن حذفه" });
  db.prepare("DELETE FROM roles WHERE id=?").run(req.params.id);
  res.status(204).end();
});

module.exports = router;
