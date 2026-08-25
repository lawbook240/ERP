const express = require("express");
const db = require("../db");
const { authenticate, requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(authenticate, requirePermission("inventory"));

function getStockMap(bookId) {
  const rows = db.prepare("SELECT warehouse_id, qty FROM stock WHERE book_id = ?").all(bookId);
  const map = {};
  rows.forEach(r => { map[r.warehouse_id] = r.qty; });
  return map;
}
function serializeBook(b) {
  return { ...b, stock: getStockMap(b.id) };
}

router.get("/", (req, res) => {
  res.json(db.prepare("SELECT * FROM books").all().map(serializeBook));
});

router.post("/", (req, res) => {
  const { title, author, classification, publisher, isbn, deposit, cost, price, year, warehouseId, qty } = req.body;
  if (!title || price === undefined || cost === undefined) {
    return res.status(400).json({ error: "بيانات الكتاب غير مكتملة" });
  }
  const info = db.prepare(
    "INSERT INTO books (title,author,classification,publisher,isbn,deposit,cost,price,year) VALUES (?,?,?,?,?,?,?,?,?)"
  ).run(title, author || "", classification || "", publisher || "", isbn || "", deposit || "", Number(cost) || 0, Number(price) || 0, Number(year) || new Date().getFullYear());

  if (warehouseId) {
    db.prepare("INSERT INTO stock (book_id, warehouse_id, qty) VALUES (?,?,?)").run(info.lastInsertRowid, warehouseId, Number(qty) || 0);
  }
  res.status(201).json(serializeBook(db.prepare("SELECT * FROM books WHERE id = ?").get(info.lastInsertRowid)));
});

router.put("/:id", (req, res) => {
  const { title, author, classification, publisher, isbn, deposit, cost, price, year } = req.body;
  const exists = db.prepare("SELECT id FROM books WHERE id = ?").get(req.params.id);
  if (!exists) return res.status(404).json({ error: "الكتاب غير موجود" });
  db.prepare(
    "UPDATE books SET title=?,author=?,classification=?,publisher=?,isbn=?,deposit=?,cost=?,price=?,year=? WHERE id=?"
  ).run(title, author || "", classification || "", publisher || "", isbn || "", deposit || "", Number(cost) || 0, Number(price) || 0, Number(year) || new Date().getFullYear(), req.params.id);
  res.json(serializeBook(db.prepare("SELECT * FROM books WHERE id = ?").get(req.params.id)));
});

router.delete("/:id", (req, res) => {
  db.prepare("DELETE FROM books WHERE id = ?").run(req.params.id);
  res.status(204).end();
});

router.post("/import", (req, res) => {
  const { rows, warehouseId } = req.body;
  if (!Array.isArray(rows)) return res.status(400).json({ error: "صيغة غير صحيحة" });

  const insertBook = db.prepare("INSERT INTO books (title,author,classification,publisher,isbn,deposit,cost,price,year) VALUES (?,?,?,?,?,?,?,?,?)");
  const insertStock = db.prepare("INSERT INTO stock (book_id, warehouse_id, qty) VALUES (?,?,?)");
  const tx = db.transaction((items) => {
    const created = [];
    for (const r of items) {
      if (!r.title) continue;
      const info = insertBook.run(r.title, r.author || "", r.classification || "", r.publisher || "", r.isbn || "", r.deposit || "", Number(r.cost) || 0, Number(r.price) || 0, Number(r.year) || new Date().getFullYear());
      if (warehouseId) insertStock.run(info.lastInsertRowid, warehouseId, Number(r.qty) || 0);
      created.push(info.lastInsertRowid);
    }
    return created;
  });

  const ids = tx(rows);
  res.status(201).json(ids.map(id => serializeBook(db.prepare("SELECT * FROM books WHERE id = ?").get(id))));
});

router.put("/:id/stock/:warehouseId", (req, res) => {
  const q = Math.max(0, Number(req.body.qty) || 0);
  const existing = db.prepare("SELECT * FROM stock WHERE book_id=? AND warehouse_id=?").get(req.params.id, req.params.warehouseId);
  if (existing) db.prepare("UPDATE stock SET qty=? WHERE book_id=? AND warehouse_id=?").run(q, req.params.id, req.params.warehouseId);
  else db.prepare("INSERT INTO stock (book_id,warehouse_id,qty) VALUES (?,?,?)").run(req.params.id, req.params.warehouseId, q);
  res.json({ bookId: Number(req.params.id), warehouseId: Number(req.params.warehouseId), qty: q });
});

router.post("/stock/transfer", (req, res) => {
  const { bookId, from, to, qty } = req.body;
  const q = Number(qty) || 0;
  if (!bookId || !from || !to || from === to || q <= 0) return res.status(400).json({ error: "بيانات النقل غير صحيحة" });

  const tx = db.transaction(() => {
    db.prepare("INSERT INTO stock (book_id,warehouse_id,qty) VALUES (?,?,0) ON CONFLICT(book_id,warehouse_id) DO NOTHING").run(bookId, from);
    db.prepare("INSERT INTO stock (book_id,warehouse_id,qty) VALUES (?,?,0) ON CONFLICT(book_id,warehouse_id) DO NOTHING").run(bookId, to);
    const src = db.prepare("SELECT qty FROM stock WHERE book_id=? AND warehouse_id=?").get(bookId, from);
    const move = Math.min(q, src ? src.qty : 0);
    db.prepare("UPDATE stock SET qty = qty - ? WHERE book_id=? AND warehouse_id=?").run(move, bookId, from);
    db.prepare("UPDATE stock SET qty = qty + ? WHERE book_id=? AND warehouse_id=?").run(move, bookId, to);
  });
  tx();
  res.json(serializeBook(db.prepare("SELECT * FROM books WHERE id=?").get(bookId)));
});

module.exports = router;
