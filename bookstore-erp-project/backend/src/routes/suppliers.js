const express = require("express");
const db = require("../db");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("suppliers"));

function balance(supplierId) {
  const purchase = db.prepare("SELECT COALESCE(SUM(amount),0) t FROM supplier_tx WHERE supplier_id=? AND type='purchase'").get(supplierId).t;
  const payment = db.prepare("SELECT COALESCE(SUM(amount),0) t FROM supplier_tx WHERE supplier_id=? AND type='payment'").get(supplierId).t;
  return purchase - payment;
}

router.get("/", (req, res) => {
  res.json(db.prepare("SELECT * FROM suppliers").all().map(s => ({ ...s, balance: balance(s.id) })));
});

router.post("/", (req, res) => {
  const { name, phone } = req.body;
  if (!name) return res.status(400).json({ error: "اسم المورد مطلوب" });
  const info = db.prepare("INSERT INTO suppliers (name, phone) VALUES (?,?)").run(name, phone || "");
  res.status(201).json({ id: info.lastInsertRowid, name, phone: phone || "", balance: 0 });
});

router.delete("/:id", (req, res) => {
  const used = db.prepare("SELECT COUNT(*) c FROM supplier_tx WHERE supplier_id=?").get(req.params.id).c;
  if (used > 0) return res.status(400).json({ error: "لا يمكن حذف مورد له حركات مسجلة" });
  db.prepare("DELETE FROM suppliers WHERE id=?").run(req.params.id);
  res.status(204).end();
});

router.get("/transactions", (req, res) => {
  res.json(db.prepare("SELECT * FROM supplier_tx ORDER BY date DESC").all());
});

router.post("/transactions", (req, res) => {
  const { supplierId, date, type, amount, note } = req.body;
  if (!supplierId || !date || !type || !amount) return res.status(400).json({ error: "بيانات الحركة غير مكتملة" });
  if (!["purchase", "payment"].includes(type)) return res.status(400).json({ error: "نوع الحركة غير صحيح" });
  const info = db.prepare("INSERT INTO supplier_tx (supplier_id,date,type,amount,note) VALUES (?,?,?,?,?)").run(supplierId, date, type, Number(amount), note || "");
  res.status(201).json({ id: info.lastInsertRowid, supplierId, date, type, amount: Number(amount), note: note || "" });
});

router.delete("/transactions/:id", (req, res) => {
  db.prepare("DELETE FROM supplier_tx WHERE id=?").run(req.params.id);
  res.status(204).end();
});

module.exports = router;
