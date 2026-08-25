const path = require("path");
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");

const DB_PATH = process.env.DB_PATH || path.join(__dirname, "..", "data.db");
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  permissions TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role_id INTEGER NOT NULL REFERENCES roles(id)
);

CREATE TABLE IF NOT EXISTS warehouses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  author TEXT,
  classification TEXT,
  publisher TEXT,
  isbn TEXT,
  deposit TEXT,
  cost REAL DEFAULT 0,
  price REAL DEFAULT 0,
  year INTEGER
);

CREATE TABLE IF NOT EXISTS stock (
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (book_id, warehouse_id)
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT
);

CREATE TABLE IF NOT EXISTS customer_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  amount REAL NOT NULL,
  note TEXT
);

CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT
);

CREATE TABLE IF NOT EXISTS supplier_tx (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  supplier_id INTEGER NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('purchase','payment')),
  amount REAL NOT NULL,
  note TEXT
);

CREATE TABLE IF NOT EXISTS invoices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  number INTEGER NOT NULL,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  date TEXT NOT NULL,
  warehouse_id INTEGER NOT NULL REFERENCES warehouses(id),
  payment_method TEXT NOT NULL CHECK(payment_method IN ('cash','credit')),
  discount_percent REAL DEFAULT 0,
  discount_cash REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS invoice_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  invoice_id INTEGER NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id),
  title TEXT NOT NULL,
  price REAL NOT NULL,
  qty INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS bank_tx (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('deposit','withdraw')),
  source TEXT,
  amount REAL NOT NULL,
  note TEXT
);

CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS journal_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  debit_account_id INTEGER NOT NULL REFERENCES accounts(id),
  credit_account_id INTEGER NOT NULL REFERENCES accounts(id),
  amount REAL NOT NULL,
  description TEXT
);
`);

function seedIfEmpty() {
  const roleCount = db.prepare("SELECT COUNT(*) c FROM roles").get().c;
  if (roleCount > 0) return;

  const modules = ["home", "inventory", "invoices", "customers", "suppliers", "bank", "accounting", "stats", "users"];
  const allTrue = Object.fromEntries(modules.map(m => [m, true]));
  const insertRole = db.prepare("INSERT INTO roles (name, permissions) VALUES (?, ?)");

  const adminRoleId = insertRole.run("مدير النظام", JSON.stringify(allTrue)).lastInsertRowid;
  insertRole.run("أمين مخزن", JSON.stringify({ home: true, inventory: true, invoices: false, customers: false, suppliers: false, bank: false, accounting: false, stats: false, users: false }));
  insertRole.run("محاسب", JSON.stringify({ home: true, inventory: false, invoices: false, customers: true, suppliers: true, bank: true, accounting: true, stats: true, users: false }));
  insertRole.run("موظف مبيعات", JSON.stringify({ home: true, inventory: true, invoices: true, customers: true, suppliers: false, bank: false, accounting: false, stats: false, users: false }));

  const passwordHash = bcrypt.hashSync("admin123", 10);
  db.prepare("INSERT INTO users (name, username, password_hash, role_id) VALUES (?,?,?,?)").run("المدير العام", "admin", passwordHash, adminRoleId);

  const insertWh = db.prepare("INSERT INTO warehouses (name) VALUES (?)");
  const wh1 = insertWh.run("المخزن الرئيسي").lastInsertRowid;
  insertWh.run("مخزن الفرع");

  const insertAcc = db.prepare("INSERT INTO accounts (name, type) VALUES (?,?)");
  [
    ["النقدية", "أصول"], ["البنك", "أصول"], ["العملاء", "أصول"], ["المخزون", "أصول"],
    ["الموردون", "خصوم"], ["رأس المال", "حقوق ملكية"], ["المبيعات", "إيرادات"],
    ["تكلفة المبيعات", "مصروفات"], ["مصروفات تشغيلية", "مصروفات"],
  ].forEach(([n, t]) => insertAcc.run(n, t));

  db.prepare("INSERT INTO customers (name, phone) VALUES (?,?)").run("عميل نقدي", "");

  const insertBook = db.prepare("INSERT INTO books (title,author,classification,publisher,isbn,deposit,cost,price,year) VALUES (?,?,?,?,?,?,?,?,?)");
  const b1 = insertBook.run(
    "أساسيات المحاسبة المالية فى المنشآت السياحية والفندقية", "شيرين شوقى ريشة", "محاسبة",
    "مؤسسة رؤية للطباعة والنشر", "9789776450158", "27425", 72, 215, 2025
  ).lastInsertRowid;
  db.prepare("INSERT INTO stock (book_id, warehouse_id, qty) VALUES (?,?,?)").run(b1, wh1, 200);

  const b2 = insertBook.run(
    "أساسيات محاسبة التكاليف", "شيرين شوقى ريشة", "محاسبة",
    "مؤسسة رؤية للطباعة والنشر", "9789776450165", "27426", 85, 255, 2025
  ).lastInsertRowid;
  db.prepare("INSERT INTO stock (book_id, warehouse_id, qty) VALUES (?,?,?)").run(b2, wh1, 200);
}
seedIfEmpty();

module.exports = db;
