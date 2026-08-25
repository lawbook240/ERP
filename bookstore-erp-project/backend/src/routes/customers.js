const express = require("express");
const db = require("../db");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("customers"));

function invoiceTotal(inv) {
  const items = db.prepare("SELECT price, qty FROM invoice_items WHERE invoice_id=?").all(inv.id);
  const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
  return Math.max(0, subtotal * (1 - inv.discount_percent / 100) - inv.discount_cash);
}
function balance(customerId) {
  const creditInvoices = db.prepare("SELECT * FROM invoices WHERE customer_id=? AND payment_method='credit'").all(customerId);
  const owed = creditInvoices.reduce((s, inv) => s + invoiceTotal(inv), 0);
  const paid = db.prepare("SELECT COALESCE(SUM(amount),0) t FROM customer_payments WHERE customer_id=?").get(customerId).t;
  return owed - paid;
}

router.get("/", (req, res) => {
  res.json(db.prepare("SELECT * FROM customers").all().map(c => ({ ...c, balance: balance(c.id) })));
});

router.post("/", (req, res) => {
  const { name, phone } = req.body;
  if (!name) return res.status(400).json({ error: "اسم العميل مطلوب" });
  const info = db.prepare("INSERT INTO customers (name, phone) VALUES (?,?)").run(name, phone || "");
  res.status(201).json({ id: info.lastInsertRowid, name, phone: phone || "", balance: 0 });
});

router.delete("/:id", (req, res) => {
  const used = db.prepare("SELECT COUNT(*) c FROM invoices WHERE customer_id=?").get(req.params.id).c;
  if (used > 0) return res.status(400).json({ error: "لا يمكن حذف عميل مرتبط بفواتير" });
  db.prepare("DELETE FROM customers WHERE id=?").run(req.params.id);
  res.status(204).end();
});

router.get("/:id/ledger", (req, res) => {
  const invs = db.prepare("SELECT * FROM invoices WHERE customer_id=? AND payment_method='credit'").all(req.params.id);
  const saleRows = invs.map(inv => ({ date: inv.date, type: "sale", amount: invoiceTotal(inv), note: `فاتورة #${inv.number}` }));
  const payments = db.prepare("SELECT date, amount, note FROM customer_payments WHERE customer_id=?").all(req.params.id)
    .map(p => ({ date: p.date, type: "payment", amount: p.amount, note: p.note || "تحصيل" }));

  const tx = [...saleRows, ...payments].sort((a, b) => (a.date > b.date ? 1 : -1));
  let running = 0;
  const rows = tx.map(t => { running += t.type === "sale" ? t.amount : -t.amount; return { ...t, running }; });
  res.json(rows);
});

router.post("/:id/payments", (req, res) => {
  const { date, amount, note } = req.body;
  if (!date || !amount) return res.status(400).json({ error: "بيانات التحصيل غير مكتملة" });
  const info = db.prepare("INSERT INTO customer_payments (customer_id,date,amount,note) VALUES (?,?,?,?)").run(req.params.id, date, Number(amount), note || "");
  res.status(201).json({ id: info.lastInsertRowid, customerId: Number(req.params.id), date, amount: Number(amount), note: note || "" });
});

module.exports = router;
