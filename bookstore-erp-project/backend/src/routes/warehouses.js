const express = require("express");
const db = require("../db");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("inventory"));

router.get("/", (req, res) => res.json(db.prepare("SELECT * FROM warehouses").all()));

router.post("/", (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: "اسم المخزن مطلوب" });
  const info = db.prepare("INSERT INTO warehouses (name) VALUES (?)").run(name);
  res.status(201).json({ id: info.lastInsertRowid, name });
});

router.delete("/:id", (req, res) => {
  const stock = db.prepare("SELECT COUNT(*) c FROM stock WHERE warehouse_id=? AND qty>0").get(req.params.id);
  if (stock.c > 0) return res.status(400).json({ error: "لا يمكن حذف مخزن يحتوي على مخزون" });
  db.prepare("DELETE FROM warehouses WHERE id=?").run(req.params.id);
  res.status(204).end();
});

module.exports = router;
