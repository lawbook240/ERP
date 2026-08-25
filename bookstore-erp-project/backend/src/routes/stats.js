const express = require("express");
const db = require("../db");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("stats"));

router.get("/", (req, res) => {
  const { from, to } = req.query;
  let where = "1=1";
  const params = [];
  if (from) { where += " AND date >= ?"; params.push(from); }
  if (to) { where += " AND date <= ?"; params.push(to); }
  const invoices = db.prepare(`SELECT * FROM invoices WHERE ${where}`).all(...params);

  const soldByBook = {};
  for (const inv of invoices) {
    const items = db.prepare("SELECT book_id, qty FROM invoice_items WHERE invoice_id=?").all(inv.id);
    for (const it of items) soldByBook[it.book_id] = (soldByBook[it.book_id] || 0) + it.qty;
  }
  const books = db.prepare("SELECT * FROM books").all().map(b => ({ ...b, sold: soldByBook[b.id] || 0 }));
  const topBooks = [...books].sort((a, b) => b.sold - a.sold).slice(0, 3);
  const slowBooks = [...books].sort((a, b) => a.sold - b.sold).slice(0, 3);

  const custStats = {};
  for (const inv of invoices) {
    const items = db.prepare("SELECT price, qty FROM invoice_items WHERE invoice_id=?").all(inv.id);
    const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
    const total = Math.max(0, subtotal * (1 - inv.discount_percent / 100) - inv.discount_cash);
    if (!custStats[inv.customer_id]) custStats[inv.customer_id] = { value: 0, count: 0 };
    custStats[inv.customer_id].value += total;
    custStats[inv.customer_id].count += 1;
  }
  const customers = db.prepare("SELECT * FROM customers").all();
  const custRows = Object.entries(custStats).map(([id, s]) => ({ id: Number(id), name: customers.find(c => c.id === Number(id))?.name || "—", ...s }));
  const topByValue = [...custRows].sort((a, b) => b.value - a.value).slice(0, 3);
  const topByCount = [...custRows].sort((a, b) => b.count - a.count).slice(0, 3);

  const authorSales = {};
  for (const b of books) authorSales[b.author] = (authorSales[b.author] || 0) + b.sold;
  const authorRows = Object.entries(authorSales).filter(([a]) => a).map(([author, sold]) => ({ author, sold }));
  const topAuthor = [...authorRows].sort((a, b) => b.sold - a.sold)[0] || null;
  const leastAuthor = [...authorRows].sort((a, b) => a.sold - b.sold)[0] || null;

  res.json({ topBooks, slowBooks, topByValue, topByCount, topAuthor, leastAuthor });
});

module.exports = router;
