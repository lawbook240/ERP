const express = require("express");
const db = require("../db");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("invoices"));

function calcTotals(items, discountPercent, discountCash) {
  const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
  const afterPct = subtotal * (1 - (discountPercent || 0) / 100);
  const total = Math.max(0, afterPct - (discountCash || 0));
  return { subtotal, total };
}
function serialize(inv) {
  const items = db.prepare("SELECT book_id as bookId, title, price, qty FROM invoice_items WHERE invoice_id=?").all(inv.id);
  const { subtotal, total } = calcTotals(items, inv.discount_percent, inv.discount_cash);
  return {
    id: inv.id, number: inv.number, customerId: inv.customer_id, date: inv.date, warehouseId: inv.warehouse_id,
    paymentMethod: inv.payment_method, discountPercent: inv.discount_percent, discountCash: inv.discount_cash,
    items, subtotal, total,
  };
}

router.get("/", (req, res) => {
  res.json(db.prepare("SELECT * FROM invoices ORDER BY number DESC").all().map(serialize));
});

router.get("/:id", (req, res) => {
  const inv = db.prepare("SELECT * FROM invoices WHERE id=?").get(req.params.id);
  if (!inv) return res.status(404).json({ error: "الفاتورة غير موجودة" });
  res.json(serialize(inv));
});

router.post("/", (req, res) => {
  const { customerId, date, warehouseId, paymentMethod, items, discountPercent, discountCash } = req.body;
  if (!customerId || !warehouseId || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "بيانات الفاتورة غير مكتملة" });
  }
  if (!["cash", "credit"].includes(paymentMethod)) return res.status(400).json({ error: "طريقة الدفع غير صحيحة" });

  const tx = db.transaction(() => {
    const maxNum = db.prepare("SELECT MAX(number) m FROM invoices").get().m || 0;
    const info = db.prepare(
      "INSERT INTO invoices (number,customer_id,date,warehouse_id,payment_method,discount_percent,discount_cash) VALUES (?,?,?,?,?,?,?)"
    ).run(maxNum + 1, customerId, date, warehouseId, paymentMethod, Number(discountPercent) || 0, Number(discountCash) || 0);
    const invoiceId = info.lastInsertRowid;

    const insertItem = db.prepare("INSERT INTO invoice_items (invoice_id, book_id, title, price, qty) VALUES (?,?,?,?,?)");
    for (const it of items) {
      insertItem.run(invoiceId, it.bookId, it.title, Number(it.price) || 0, Number(it.qty) || 0);
      const stockRow = db.prepare("SELECT qty FROM stock WHERE book_id=? AND warehouse_id=?").get(it.bookId, warehouseId);
      const avail = stockRow ? stockRow.qty : 0;
      const newQty = Math.max(0, avail - (Number(it.qty) || 0));
      if (stockRow) db.prepare("UPDATE stock SET qty=? WHERE book_id=? AND warehouse_id=?").run(newQty, it.bookId, warehouseId);
      else db.prepare("INSERT INTO stock (book_id,warehouse_id,qty) VALUES (?,?,0)").run(it.bookId, warehouseId);
    }
    return invoiceId;
  });

  const id = tx();
  res.status(201).json(serialize(db.prepare("SELECT * FROM invoices WHERE id=?").get(id)));
});

router.delete("/:id", (req, res) => {
  const inv = db.prepare("SELECT * FROM invoices WHERE id=?").get(req.params.id);
  if (!inv) return res.status(404).json({ error: "الفاتورة غير موجودة" });
  const items = db.prepare("SELECT book_id, qty FROM invoice_items WHERE invoice_id=?").all(inv.id);

  const tx = db.transaction(() => {
    for (const it of items) {
      const stockRow = db.prepare("SELECT qty FROM stock WHERE book_id=? AND warehouse_id=?").get(it.book_id, inv.warehouse_id);
      if (stockRow) db.prepare("UPDATE stock SET qty=? WHERE book_id=? AND warehouse_id=?").run(stockRow.qty + it.qty, it.book_id, inv.warehouse_id);
      else db.prepare("INSERT INTO stock (book_id,warehouse_id,qty) VALUES (?,?,?)").run(it.book_id, inv.warehouse_id, it.qty);
    }
    db.prepare("DELETE FROM invoices WHERE id=?").run(inv.id);
  });
  tx();
  res.status(204).end();
});

module.exports = router;
