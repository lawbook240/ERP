const express = require("express");
const db = require("../db");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("bank"));

router.get("/", (req, res) => res.json(db.prepare("SELECT * FROM bank_tx ORDER BY date DESC").all()));

router.post("/", (req, res) => {
  const { date, type, source, amount, note } = req.body;
  if (!date || !type || !amount) return res.status(400).json({ error: "بيانات الحركة غير مكتملة" });
  if (!["deposit", "withdraw"].includes(type)) return res.status(400).json({ error: "نوع الحركة غير صحيح" });
  const info = db.prepare("INSERT INTO bank_tx (date,type,source,amount,note) VALUES (?,?,?,?,?)").run(date, type, source || "", Number(amount), note || "");
  res.status(201).json({ id: info.lastInsertRowid, date, type, source: source || "", amount: Number(amount), note: note || "" });
});

router.put("/:id", (req, res) => {
  const { date, source, amount, note } = req.body;
  db.prepare("UPDATE bank_tx SET date=?, source=?, amount=?, note=? WHERE id=?").run(date, source || "", Number(amount), note || "", req.params.id);
  res.json(db.prepare("SELECT * FROM bank_tx WHERE id=?").get(req.params.id));
});

router.delete("/:id", (req, res) => {
  db.prepare("DELETE FROM bank_tx WHERE id=?").run(req.params.id);
  res.status(204).end();
});

module.exports = router;
