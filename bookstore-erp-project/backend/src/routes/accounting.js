const express = require("express");
const db = require("../db");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("accounting"));

router.get("/accounts", (req, res) => res.json(db.prepare("SELECT * FROM accounts").all()));

router.post("/accounts", (req, res) => {
  const { name, type } = req.body;
  if (!name || !type) return res.status(400).json({ error: "بيانات الحساب غير مكتملة" });
  const info = db.prepare("INSERT INTO accounts (name,type) VALUES (?,?)").run(name, type);
  res.status(201).json({ id: info.lastInsertRowid, name, type });
});

router.delete("/accounts/:id", (req, res) => {
  const used = db.prepare("SELECT COUNT(*) c FROM journal_entries WHERE debit_account_id=? OR credit_account_id=?").get(req.params.id, req.params.id).c;
  if (used > 0) return res.status(400).json({ error: "الحساب مستخدم فى قيود ولا يمكن حذفه" });
  db.prepare("DELETE FROM accounts WHERE id=?").run(req.params.id);
  res.status(204).end();
});

router.get("/journal", (req, res) => res.json(db.prepare("SELECT * FROM journal_entries ORDER BY date DESC").all()));

router.post("/journal", (req, res) => {
  const { date, debit, credit, amount, description } = req.body;
  if (!date || !debit || !credit || debit === credit || !amount) return res.status(400).json({ error: "بيانات القيد غير صحيحة" });
  const info = db.prepare("INSERT INTO journal_entries (date,debit_account_id,credit_account_id,amount,description) VALUES (?,?,?,?,?)").run(date, debit, credit, Number(amount), description || "");
  res.status(201).json({ id: info.lastInsertRowid, date, debit, credit, amount: Number(amount), description: description || "" });
});

router.delete("/journal/:id", (req, res) => {
  db.prepare("DELETE FROM journal_entries WHERE id=?").run(req.params.id);
  res.status(204).end();
});

router.get("/ledger/:accountId", (req, res) => {
  const rows = db.prepare("SELECT * FROM journal_entries WHERE debit_account_id=? OR credit_account_id=? ORDER BY date ASC").all(req.params.accountId, req.params.accountId);
  let running = 0;
  const result = rows.map(r => {
    const isDebit = r.debit_account_id === Number(req.params.accountId);
    running += isDebit ? r.amount : -r.amount;
    return { ...r, isDebit, running };
  });
  res.json(result);
});

router.get("/trial-balance", (req, res) => {
  const accounts = db.prepare("SELECT * FROM accounts").all();
  const rows = accounts.map(a => {
    const debit = db.prepare("SELECT COALESCE(SUM(amount),0) t FROM journal_entries WHERE debit_account_id=?").get(a.id).t;
    const credit = db.prepare("SELECT COALESCE(SUM(amount),0) t FROM journal_entries WHERE credit_account_id=?").get(a.id).t;
    return { ...a, debit, credit };
  }).filter(r => r.debit > 0 || r.credit > 0);
  res.json(rows);
});

module.exports = router;
