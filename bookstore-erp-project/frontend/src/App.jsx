import { useState, useEffect, useMemo, useRef } from "react";
import * as XLSX from "xlsx";
import {
  Home, BookOpen, Landmark, BarChart3, FileText, Calculator,
  Search, Plus, Trash2, Pencil, Eye, X, Filter,
  Layers, Hash, TrendingUp, Wallet, ChevronLeft,
  Upload, Download, ArrowLeftRight, Boxes,
  Printer, Users, Award, Scale, ListTree, FilePlus,
  ArrowDownToLine, ArrowUpFromLine, BookMarked, Truck, UserCog, ShieldCheck, LogOut
} from "lucide-react";
import { createApi } from "./api";

/* ---------- design tokens ---------- */
const C = {
  primary: "#E4622C", primaryDark: "#C94F1F", ink: "#241C15", sub: "#8A7D70",
  bg: "#F3EFE9", card: "#FFFFFF", line: "#E9E1D6",
  teal: "#1F8A82", purple: "#6C5CE7", blue: "#3D6BD8", green: "#2E9E5B",
  gray: "#6B7785", amber: "#E0A526", red: "#C4453A",
};

const NAV = [
  { id: "home", label: "الرئيسية", icon: Home },
  { id: "inventory", label: "مخزن الكتب", icon: BookOpen },
  { id: "invoices", label: "الفواتير والمبيعات", icon: FileText },
  { id: "customers", label: "العملاء", icon: Users },
  { id: "suppliers", label: "الموردين", icon: Truck },
  { id: "bank", label: "حساب البنك", icon: Landmark },
  { id: "accounting", label: "النظام المحاسبي", icon: Calculator },
  { id: "stats", label: "الإحصائيات والتقارير", icon: BarChart3 },
  { id: "users", label: "المستخدمين والصلاحيات", icon: UserCog },
];

const BANK_SOURCES = ["معاملة عامة", "مبيعات", "مصروفات تشغيلية", "سحب شخصي", "أخرى"];
const ACCOUNT_TYPES = ["أصول", "خصوم", "حقوق ملكية", "إيرادات", "مصروفات"];
const emptyBook = { title: "", author: "", classification: "", publisher: "", isbn: "", deposit: "", cost: "", price: "", year: new Date().getFullYear() };

const HEADER_ALIASES = {
  title: ["اسم الكتاب", "العنوان", "Title", "title"], author: ["المؤلف", "Author", "author"],
  classification: ["التصنيف", "Classification", "classification"], publisher: ["الناشر", "الناشر/المورد", "Publisher", "publisher"],
  isbn: ["ISBN", "الترقيم الدولي (ISBN)", "الترقيم الدولي", "isbn"], deposit: ["رقم الإيداع", "Deposit", "deposit"],
  cost: ["التكلفة", "سعر التكلفة", "Cost", "cost"], price: ["السعر", "سعر البيع", "Price", "price"],
  year: ["السنة", "سنة النشر", "Year", "year"], qty: ["العدد", "الكمية", "Qty", "Quantity", "qty"],
};

function fmt(n) { return new Intl.NumberFormat("ar-EG").format(Math.round(n || 0)); }
function today() { return new Date().toISOString().slice(0, 10); }
function totalStock(book) { return Object.values(book.stock || {}).reduce((s, v) => s + Number(v || 0), 0); }
function stockAt(book, whId) { return Number((book.stock && book.stock[whId]) || 0); }
function normalizeRow(raw) {
  const out = {};
  for (const key of Object.keys(HEADER_ALIASES)) {
    const alias = HEADER_ALIASES[key].find(a => raw[a] !== undefined && raw[a] !== "");
    out[key] = alias ? raw[alias] : "";
  }
  return out;
}
function accName(accounts, id) { return accounts.find(a => a.id === id)?.name || "—"; }

/* ---------- shared UI ---------- */
function StatPill({ icon: Icon, label, value, color }) {
  return (
    <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: "12px 16px", display: "flex", alignItems: "center", gap: 10, minWidth: 150, flex: 1 }}>
      <div style={{ width: 34, height: 34, borderRadius: 9, background: color + "22", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={16} color={color} /></div>
      <div><div style={{ fontSize: 15, fontWeight: 800 }}>{value}</div><div style={{ fontSize: 11.5, color: C.sub }}>{label}</div></div>
    </div>
  );
}
function IconBtn({ children, onClick, title, danger }) {
  return <button onClick={onClick} title={title} style={{ width: 28, height: 28, borderRadius: 7, border: `1px solid ${C.line}`, background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", color: danger ? C.red : C.sub }}>{children}</button>;
}
function btnStyle(bg, color = "#fff", border) {
  return { display: "flex", alignItems: "center", gap: 7, padding: "9px 16px", borderRadius: 9, border: border ? `1px solid ${border}` : "none", background: bg, color, fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "'Cairo', sans-serif" };
}
const inputStyle = { padding: "9px 12px", borderRadius: 9, border: `1px solid ${C.line}`, background: "#fff", fontSize: 13, color: C.ink, outline: "none" };
function Field({ label, children, full }) {
  return <div style={{ gridColumn: full ? "1 / -1" : "auto", display: "flex", flexDirection: "column", gap: 5 }}><label style={{ fontSize: 12, color: C.sub, fontWeight: 600 }}>{label}</label>{children}</div>;
}
function ConfirmDialog({ text, onCancel, onConfirm }) {
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 380 }}>
        <div style={{ padding: 22, textAlign: "center" }}>
          <div style={{ width: 46, height: 46, borderRadius: "50%", background: "#FBEAE8", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}><Trash2 size={20} color={C.red} /></div>
          <div style={{ fontSize: 14, color: C.ink, marginBottom: 18 }}>{text}</div>
          <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
            <button onClick={onCancel} style={btnStyle("#fff", C.ink, C.line)}>إلغاء</button>
            <button onClick={onConfirm} style={btnStyle(C.red)}>حذف</button>
          </div>
        </div>
      </div>
    </div>
  );
}
function ErrorBanner({ msg }) {
  if (!msg) return null;
  return <div style={{ background: "#FBEAE8", border: "1px solid #F0C4BE", color: C.red, borderRadius: 8, padding: "8px 12px", fontSize: 12.5, marginBottom: 12 }}>{msg}</div>;
}
const overlayStyle = { position: "fixed", inset: 0, background: "rgba(36,28,21,.45)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 16 };
const dialogStyle = { background: "#fff", borderRadius: 14, width: "100%", boxShadow: "0 20px 50px rgba(0,0,0,.25)", direction: "rtl" };
const dialogHeaderStyle = { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 18px", borderBottom: `1px solid ${C.line}` };
const dialogFooterStyle = { display: "flex", gap: 10, justifyContent: "flex-end", padding: "14px 18px", borderTop: `1px solid ${C.line}` };
const closeBtnStyle = { border: "none", background: "transparent", cursor: "pointer", color: C.sub };

/* ---------- login ---------- */
function LoginView({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const api = createApi(null);

  async function submit(e) {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const data = await api("/auth/login", { method: "POST", body: JSON.stringify({ username, password }) });
      onLogin(data.token, data.user);
    } catch (err) { setError(err.message || "تعذر الاتصال بالخادم"); }
    setLoading(false);
  }

  return (
    <div dir="rtl" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: C.bg, fontFamily: "'Cairo', sans-serif" }}>
      <form onSubmit={submit} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 16, padding: 32, width: 360, boxShadow: "0 10px 30px rgba(0,0,0,.08)" }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, background: C.primary, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}><BookOpen size={24} color="#fff" /></div>
        <div style={{ fontWeight: 800, fontSize: 18, marginBottom: 4, textAlign: "center" }}>مكتبتي ERP</div>
        <div style={{ fontSize: 12.5, color: C.sub, marginBottom: 20, textAlign: "center" }}>سجّل الدخول للمتابعة</div>
        <ErrorBanner msg={error} />
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
          <Field label="اسم الدخول"><input style={{ ...inputStyle, width: "100%" }} value={username} onChange={e => setUsername(e.target.value)} autoFocus /></Field>
          <Field label="كلمة المرور"><input type="password" style={{ ...inputStyle, width: "100%" }} value={password} onChange={e => setPassword(e.target.value)} /></Field>
        </div>
        <button disabled={loading} type="submit" style={{ ...btnStyle(C.primary), width: "100%", justifyContent: "center", opacity: loading ? 0.6 : 1 }}>
          {loading ? "جارٍ الدخول..." : "تسجيل الدخول"}
        </button>
      </form>
    </div>
  );
}

/* ---------- app shell ---------- */
export default function App() {
  const [token, setToken] = useState(localStorage.getItem("erp_token") || null);
  const [user, setUser] = useState(null);
  const [view, setView] = useState("home");
  const [booting, setBooting] = useState(true);

  function handleUnauthorized() { setToken(null); setUser(null); }
  const api = createApi(token, handleUnauthorized);

  useEffect(() => {
    if (token) localStorage.setItem("erp_token", token); else localStorage.removeItem("erp_token");
  }, [token]);

  useEffect(() => {
    if (!token) { setUser(null); setBooting(false); return; }
    api("/auth/me").then(d => { setUser(d.user); setBooting(false); }).catch(() => { setToken(null); setBooting(false); });
  }, [token]); // eslint-disable-line

  function handleLogin(tok, u) { setToken(tok); setUser(u); }
  function handleLogout() { setToken(null); setUser(null); }

  if (booting) return <div style={{ padding: 60, textAlign: "center", color: C.sub, fontFamily: "'Cairo', sans-serif" }}>جارٍ التحميل...</div>;
  if (!token || !user) return <LoginView onLogin={handleLogin} />;

  function hasPerm(id) { return id === "home" || !!user.role?.permissions?.[id]; }
  const visibleNav = NAV.filter(n => hasPerm(n.id));

  return (
    <div dir="rtl" style={{ fontFamily: "'Cairo', sans-serif", background: C.bg, color: C.ink, minHeight: "100vh", display: "flex" }}>
      <Sidebar view={view} setView={setView} navItems={visibleNav} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <TopBar view={view} user={user} onLogout={handleLogout} />
        <div style={{ flex: 1, overflow: "auto", padding: "20px 24px" }}>
          {view === "home" && <HomeView setView={setView} navItems={visibleNav} api={api} />}
          {view === "inventory" && <InventoryView api={api} />}
          {view === "invoices" && <InvoicesView api={api} />}
          {view === "customers" && <CustomersView api={api} />}
          {view === "suppliers" && <SuppliersView api={api} />}
          {view === "bank" && <BankView api={api} />}
          {view === "accounting" && <AccountingView api={api} />}
          {view === "stats" && <StatsView api={api} />}
          {view === "users" && <UsersPermissionsView api={api} />}
        </div>
      </div>
    </div>
  );
}

function Sidebar({ view, setView, navItems }) {
  return (
    <div style={{ width: 220, background: "#FFFFFF", borderLeft: `1px solid ${C.line}`, display: "flex", flexDirection: "column", flexShrink: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "18px 16px", borderBottom: `1px solid ${C.line}` }}>
        <div style={{ width: 34, height: 34, borderRadius: 9, background: C.primary, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><BookOpen size={18} color="#fff" /></div>
        <div style={{ fontWeight: 800, fontSize: 15 }}>مكتبتي ERP</div>
      </div>
      <div style={{ flex: 1, padding: "10px 8px", display: "flex", flexDirection: "column", gap: 3 }}>
        {navItems.map(n => {
          const Icon = n.icon; const active = view === n.id;
          return (
            <button key={n.id} onClick={() => setView(n.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 9, border: "none", cursor: "pointer", textAlign: "right", background: active ? C.primary : "transparent", color: active ? "#fff" : C.ink, fontFamily: "'Cairo', sans-serif", fontWeight: active ? 700 : 600, fontSize: 13.5 }}>
              <Icon size={17} /><span>{n.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TopBar({ view, user, onLogout }) {
  return (
    <div style={{ background: `linear-gradient(90deg, ${C.primary}, ${C.primaryDark})`, color: "#fff", padding: "14px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
      <div style={{ fontSize: 18, fontWeight: 800 }}>{NAV.find(n => n.id === view)?.label}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12.5 }}>
        <div style={{ textAlign: "left" }}>
          <div style={{ fontWeight: 700 }}>{user.name}</div>
          <div style={{ opacity: 0.85, fontSize: 11 }}>{user.role?.name}</div>
        </div>
        <button onClick={onLogout} style={{ ...btnStyle("rgba(255,255,255,.18)", "#fff"), border: "1px solid rgba(255,255,255,.4)", padding: "7px 12px" }}><LogOut size={14} /> خروج</button>
      </div>
    </div>
  );
}

function HomeView({ setView, navItems, api }) {
  const [counts, setCounts] = useState(null);
  useEffect(() => {
    Promise.all([api("/books"), api("/warehouses")]).then(([books, warehouses]) => {
      setCounts({ books: books.length, copies: books.reduce((s, b) => s + totalStock(b), 0), warehouses: warehouses.length });
    }).catch(() => {});
  }, []); // eslint-disable-line
  const colorMap = { inventory: C.gray, invoices: C.blue, customers: C.teal, suppliers: C.amber, bank: C.teal, accounting: C.purple, stats: C.amber, users: C.red };
  const subMap = {
    inventory: counts ? `${counts.books} كتاب · ${fmt(counts.copies)} نسخة · ${counts.warehouses} مخازن` : "المخزون والمخازن",
    invoices: "إنشاء ومتابعة الفواتير", customers: "أرصدة وحسابات العملاء", suppliers: "أرصدة وحسابات الموردين",
    bank: "الإيداعات والسحوبات", accounting: "دفتر الأستاذ والقيود", stats: "أداء المبيعات والعملاء", users: "إدارة المستخدمين والصلاحيات",
  };
  const cards = navItems.filter(n => n.id !== "home");
  return (
    <div>
      <div style={{ marginBottom: 18, color: C.sub, fontSize: 14 }}>اختر قسم للبدء</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 14 }}>
        {cards.map(c => {
          const Icon = c.icon;
          return (
            <button key={c.id} onClick={() => setView(c.id)} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 14, padding: "22px 16px", cursor: "pointer", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
              <div style={{ width: 46, height: 46, borderRadius: 12, background: colorMap[c.id] || C.gray, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon size={22} color="#fff" /></div>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>{c.label}</div>
              <div style={{ fontSize: 12, color: C.sub }}>{subMap[c.id]}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ============================================================ */
/* INVENTORY MODULE                                              */
/* ============================================================ */
function InventoryView({ api }) {
  const [books, setBooks] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [pubFilter, setPubFilter] = useState("الكل");
  const [authorFilter, setAuthorFilter] = useState("الكل");
  const [classFilter, setClassFilter] = useState("الكل");
  const [whFilter, setWhFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [showTransfer, setShowTransfer] = useState(false);
  const [showManageWh, setShowManageWh] = useState(false);
  const [showImport, setShowImport] = useState(false);

  function load() {
    Promise.all([api("/books"), api("/warehouses")])
      .then(([b, w]) => { setBooks(b); setWarehouses(w); })
      .catch(e => setError(e.message));
  }
  useEffect(() => { load(); }, []); // eslint-disable-line

  const publishers = useMemo(() => ["الكل", ...new Set(books.map(b => b.publisher).filter(Boolean))], [books]);
  const authors = useMemo(() => ["الكل", ...new Set(books.map(b => b.author).filter(Boolean))], [books]);
  const classes = useMemo(() => ["الكل", ...new Set(books.map(b => b.classification).filter(Boolean))], [books]);

  const filtered = books.filter(b => {
    if (pubFilter !== "الكل" && b.publisher !== pubFilter) return false;
    if (authorFilter !== "الكل" && b.author !== authorFilter) return false;
    if (classFilter !== "الكل" && b.classification !== classFilter) return false;
    if (search.trim()) { const q = search.trim(); if (!b.title.includes(q) && !b.isbn.includes(q)) return false; }
    return true;
  });

  const qtyOf = (b) => (whFilter === "all" ? totalStock(b) : stockAt(b, whFilter));
  const totals = filtered.reduce((a, b) => { const q = qtyOf(b); a.cost += Number(b.cost || 0) * q; a.sale += Number(b.price || 0) * q; a.copies += q; return a; }, { cost: 0, sale: 0, copies: 0 });
  const profit = totals.sale - totals.cost;

  async function saveBook(data) {
    try {
      if (modal.mode === "add") await api("/books", { method: "POST", body: JSON.stringify(data) });
      else await api("/books/" + data.id, { method: "PUT", body: JSON.stringify(data) });
      setModal(null); load();
    } catch (e) { setError(e.message); }
  }
  async function deleteBook(id) {
    try { await api("/books/" + id, { method: "DELETE" }); setConfirmDelete(null); load(); } catch (e) { setError(e.message); }
  }
  function resetFilters() { setSearch(""); setPubFilter("الكل"); setAuthorFilter("الكل"); setClassFilter("الكل"); setWhFilter("all"); }
  async function updateQtyInline(bookId, whId, value) {
    const v = Math.max(0, Number(value) || 0);
    try { await api(`/books/${bookId}/stock/${whId}`, { method: "PUT", body: JSON.stringify({ qty: v }) }); load(); } catch (e) { setError(e.message); }
  }
  async function handleTransfer(data) {
    try { await api("/books/stock/transfer", { method: "POST", body: JSON.stringify(data) }); setShowTransfer(false); load(); } catch (e) { setError(e.message); }
  }
  async function addWarehouse(name) {
    try { await api("/warehouses", { method: "POST", body: JSON.stringify({ name }) }); load(); } catch (e) { setError(e.message); }
  }
  async function removeWarehouse(id) {
    try { await api("/warehouses/" + id, { method: "DELETE" }); load(); } catch (e) { setError(e.message); }
  }
  async function handleImport(rows, warehouseId) {
    try { await api("/books/import", { method: "POST", body: JSON.stringify({ rows, warehouseId }) }); setShowImport(false); load(); } catch (e) { setError(e.message); }
  }

  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
        <StatPill icon={TrendingUp} label="الربح المتوقع" value={fmt(profit) + " ج.م"} color={C.green} />
        <StatPill icon={Wallet} label="قيمة البيع" value={fmt(totals.sale) + " ج.م"} color={C.blue} />
        <StatPill icon={Hash} label="إجمالي التكلفة" value={fmt(totals.cost) + " ج.م"} color={C.amber} />
        <StatPill icon={Layers} label="إجمالي النسخ" value={fmt(totals.copies)} color={C.purple} />
        <StatPill icon={BookOpen} label="إجمالي الكتب" value={filtered.length} color={C.gray} />
      </div>
      <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <button onClick={() => setModal({ mode: "add", book: emptyBook })} style={btnStyle(C.primary)}><Plus size={15} /> إضافة كتاب</button>
        <button onClick={() => setShowImport(true)} style={btnStyle(C.green)}><Upload size={15} /> رفع ملف اكسيل</button>
        <button onClick={() => setShowTransfer(true)} style={btnStyle(C.teal)}><ArrowLeftRight size={15} /> نقل بين المخازن</button>
        <button onClick={() => setShowManageWh(true)} style={btnStyle("#fff", C.ink, C.line)}><Boxes size={15} /> إدارة المخازن</button>
        <button onClick={resetFilters} style={btnStyle("#fff", C.ink, C.line)}><Filter size={15} /> إعادة ضبط الفلاتر</button>
      </div>
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 12, display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
        <div style={{ position: "relative", flex: "1 1 220px" }}>
          <Search size={15} style={{ position: "absolute", right: 12, top: 11, color: C.sub }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="ابحث باسم الكتاب أو ISBN..." style={{ ...inputStyle, paddingRight: 34, width: "100%" }} />
        </div>
        <select value={whFilter} onChange={e => setWhFilter(e.target.value === "all" ? "all" : Number(e.target.value))} style={{ ...inputStyle, minWidth: 140, fontWeight: 700 }}>
          <option value="all">كل المخازن</option>
          {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <select value={classFilter} onChange={e => setClassFilter(e.target.value)} style={{ ...inputStyle, minWidth: 130 }}>{classes.map(c => <option key={c} value={c}>{c === "الكل" ? "كل التصنيفات" : c}</option>)}</select>
        <select value={authorFilter} onChange={e => setAuthorFilter(e.target.value)} style={{ ...inputStyle, minWidth: 130 }}>{authors.map(a => <option key={a} value={a}>{a === "الكل" ? "كل المؤلفين" : a}</option>)}</select>
        <select value={pubFilter} onChange={e => setPubFilter(e.target.value)} style={{ ...inputStyle, minWidth: 150 }}>{publishers.map(p => <option key={p} value={p}>{p === "الكل" ? "كل الناشرين" : p}</option>)}</select>
      </div>
      {whFilter !== "all" && <div style={{ fontSize: 12, color: C.sub, marginBottom: 8 }}>بتعرض كمية النسخ في: <b style={{ color: C.ink }}>{warehouses.find(w => w.id === whFilter)?.name}</b> — تقدر تعدّل الكمية مباشرة فى الجدول.</div>}
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 950 }}>
          <thead><tr style={{ background: "#FAF7F2", color: C.sub, textAlign: "right" }}>{["إجراءات", "العدد", "ISBN", "رقم الإيداع", "التكلفة", "السعر", "السنة", "المؤلف", "اسم الكتاب", "التصنيف", "الناشر"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
          <tbody>
            {filtered.length === 0 && <tr><td colSpan={11} style={{ padding: 30, textAlign: "center", color: C.sub }}>لا توجد كتب مطابقة</td></tr>}
            {filtered.map(b => (
              <tr key={b.id} style={{ borderTop: `1px solid ${C.line}` }}>
                <td style={{ padding: "8px 12px" }}><div style={{ display: "flex", gap: 6 }}>
                  <IconBtn onClick={() => setModal({ mode: "edit", book: b })} title="تعديل"><Pencil size={14} /></IconBtn>
                  <IconBtn onClick={() => setConfirmDelete(b.id)} title="حذف" danger><Trash2 size={14} /></IconBtn>
                </div></td>
                <td style={{ padding: "8px 12px", fontWeight: 700 }}>{whFilter === "all" ? qtyOf(b) : <input type="number" value={stockAt(b, whFilter)} onChange={e => updateQtyInline(b.id, whFilter, e.target.value)} style={{ ...inputStyle, width: 70, padding: "5px 8px" }} />}</td>
                <td style={{ padding: "8px 12px", color: C.sub, direction: "ltr", textAlign: "right" }}>{b.isbn || "—"}</td>
                <td style={{ padding: "8px 12px", color: C.sub }}>{b.deposit || "—"}</td>
                <td style={{ padding: "8px 12px" }}>{fmt(b.cost)}</td>
                <td style={{ padding: "8px 12px", fontWeight: 700, color: C.primary }}>{fmt(b.price)}</td>
                <td style={{ padding: "8px 12px", color: C.sub }}>{b.year}</td>
                <td style={{ padding: "8px 12px" }}>{b.author}</td>
                <td style={{ padding: "8px 12px", maxWidth: 260 }}>{b.title}</td>
                <td style={{ padding: "8px 12px" }}><span style={{ background: C.bg, borderRadius: 999, padding: "3px 10px", fontSize: 11.5, color: C.ink }}>{b.classification}</span></td>
                <td style={{ padding: "8px 12px", color: C.sub, maxWidth: 160 }}>{b.publisher}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {modal && <BookModal mode={modal.mode} book={modal.book} warehouses={warehouses} onCancel={() => setModal(null)} onSave={saveBook} />}
      {confirmDelete && <ConfirmDialog text="هل أنت متأكد من حذف هذا الكتاب؟ لا يمكن التراجع عن هذا الإجراء." onCancel={() => setConfirmDelete(null)} onConfirm={() => deleteBook(confirmDelete)} />}
      {showTransfer && <TransferModal books={books} warehouses={warehouses} onCancel={() => setShowTransfer(false)} onConfirm={handleTransfer} />}
      {showManageWh && <WarehouseManageModal warehouses={warehouses} onAdd={addWarehouse} onRemove={removeWarehouse} onCancel={() => setShowManageWh(false)} />}
      {showImport && <ExcelImportModal warehouses={warehouses} onCancel={() => setShowImport(false)} onImport={handleImport} />}
    </div>
  );
}

function BookModal({ mode, book, warehouses, onCancel, onSave }) {
  const [form, setForm] = useState(book);
  const [whId, setWhId] = useState(warehouses[0]?.id || "");
  const [qty, setQty] = useState("");
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const valid = form.title.trim() && form.price !== "" && form.cost !== "" && (mode === "edit" || qty !== "");
  function handleSave() { if (mode === "add") onSave({ ...form, warehouseId: whId, qty: Number(qty) || 0 }); else onSave(form); }
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 560 }}>
        <div style={dialogHeaderStyle}><div style={{ fontWeight: 800, fontSize: 16 }}>{mode === "add" ? "إضافة كتاب جديد" : "تعديل بيانات الكتاب"}</div><button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button></div>
        <div style={{ padding: 18, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, maxHeight: "60vh", overflow: "auto" }}>
          <Field label="اسم الكتاب" full><input style={inputStyle} value={form.title} onChange={e => set("title", e.target.value)} /></Field>
          <Field label="المؤلف"><input style={inputStyle} value={form.author} onChange={e => set("author", e.target.value)} /></Field>
          <Field label="التصنيف"><input style={inputStyle} value={form.classification} onChange={e => set("classification", e.target.value)} /></Field>
          <Field label="الناشر/المورد" full><input style={inputStyle} value={form.publisher} onChange={e => set("publisher", e.target.value)} /></Field>
          <Field label="الترقيم الدولي (ISBN)"><input style={inputStyle} value={form.isbn} onChange={e => set("isbn", e.target.value)} /></Field>
          <Field label="رقم الإيداع"><input style={inputStyle} value={form.deposit} onChange={e => set("deposit", e.target.value)} /></Field>
          <Field label="سعر البيع"><input type="number" style={inputStyle} value={form.price} onChange={e => set("price", e.target.value)} /></Field>
          <Field label="سعر التكلفة"><input type="number" style={inputStyle} value={form.cost} onChange={e => set("cost", e.target.value)} /></Field>
          <Field label="سنة النشر"><input type="number" style={inputStyle} value={form.year} onChange={e => set("year", e.target.value)} /></Field>
          {mode === "add" && (<>
            <Field label="المخزن"><select style={inputStyle} value={whId} onChange={e => setWhId(Number(e.target.value))}>{warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
            <Field label="الكمية الابتدائية"><input type="number" style={inputStyle} value={qty} onChange={e => setQty(e.target.value)} /></Field>
          </>)}
        </div>
        <div style={dialogFooterStyle}>
          <button onClick={onCancel} style={btnStyle("#fff", C.ink, C.line)}>إلغاء</button>
          <button disabled={!valid} onClick={handleSave} style={{ ...btnStyle(C.primary), opacity: valid ? 1 : 0.5, cursor: valid ? "pointer" : "not-allowed" }}>حفظ</button>
        </div>
      </div>
    </div>
  );
}

function TransferModal({ books, warehouses, onCancel, onConfirm }) {
  const [bookId, setBookId] = useState(books[0]?.id || "");
  const [from, setFrom] = useState(warehouses[0]?.id || "");
  const [to, setTo] = useState(warehouses[1]?.id || warehouses[0]?.id || "");
  const [qty, setQty] = useState("");
  const book = books.find(b => b.id === bookId);
  const available = book ? stockAt(book, from) : 0;
  const valid = bookId && from && to && from !== to && Number(qty) > 0 && Number(qty) <= available;
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 460 }}>
        <div style={dialogHeaderStyle}><div style={{ fontWeight: 800, fontSize: 16 }}>نقل بين المخازن</div><button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button></div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="الكتاب"><select style={inputStyle} value={bookId} onChange={e => setBookId(Number(e.target.value))}>{books.map(b => <option key={b.id} value={b.id}>{b.title}</option>)}</select></Field>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <Field label="من مخزن"><select style={inputStyle} value={from} onChange={e => setFrom(Number(e.target.value))}>{warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
            <Field label="إلى مخزن"><select style={inputStyle} value={to} onChange={e => setTo(Number(e.target.value))}>{warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
          </div>
          <Field label={`الكمية (المتاح: ${fmt(available)})`}><input type="number" style={inputStyle} value={qty} onChange={e => setQty(e.target.value)} /></Field>
          {from === to && <div style={{ fontSize: 12, color: C.red }}>اختر مخزنين مختلفين</div>}
          {Number(qty) > available && <div style={{ fontSize: 12, color: C.red }}>الكمية أكبر من المتاح فى المخزن المصدر</div>}
        </div>
        <div style={dialogFooterStyle}>
          <button onClick={onCancel} style={btnStyle("#fff", C.ink, C.line)}>إلغاء</button>
          <button disabled={!valid} onClick={() => onConfirm({ bookId, from, to, qty: Number(qty) })} style={{ ...btnStyle(C.teal), opacity: valid ? 1 : 0.5, cursor: valid ? "pointer" : "not-allowed" }}><ArrowLeftRight size={15} /> تنفيذ النقل</button>
        </div>
      </div>
    </div>
  );
}

function WarehouseManageModal({ warehouses, onAdd, onRemove, onCancel }) {
  const [name, setName] = useState("");
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 420 }}>
        <div style={dialogHeaderStyle}><div style={{ fontWeight: 800, fontSize: 16 }}>إدارة المخازن</div><button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button></div>
        <div style={{ padding: 18 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <input style={{ ...inputStyle, flex: 1 }} placeholder="اسم المخزن الجديد" value={name} onChange={e => setName(e.target.value)} />
            <button onClick={() => { onAdd(name); setName(""); }} style={btnStyle(C.primary)}><Plus size={15} /> إضافة</button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {warehouses.map(w => (
              <div key={w.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", border: `1px solid ${C.line}`, borderRadius: 9, padding: "9px 12px" }}>
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>{w.name}</span>
                <button onClick={() => onRemove(w.id)} title="حذف" style={{ border: "none", background: "transparent", cursor: "pointer", color: C.red }}><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
        </div>
        <div style={dialogFooterStyle}><button onClick={onCancel} style={btnStyle(C.primary)}>تم</button></div>
      </div>
    </div>
  );
}

function ExcelImportModal({ warehouses, onCancel, onImport }) {
  const [rows, setRows] = useState(null);
  const [fileName, setFileName] = useState("");
  const [targetWh, setTargetWh] = useState(warehouses[0]?.id || "");
  const [error, setError] = useState("");
  const fileInput = useRef(null);
  async function handleFile(e) {
    const file = e.target.files[0]; if (!file) return;
    setFileName(file.name); setError("");
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json(sheet, { defval: "" });
      const normalized = raw.map(normalizeRow).filter(r => String(r.title).trim());
      if (normalized.length === 0) setError("مفيش صفوف صالحة — تأكد إن أول صف فيه أسماء الأعمدة الصحيحة.");
      setRows(normalized);
    } catch (err) { setError("تعذر قراءة الملف. تأكد إنه ملف Excel أو CSV صحيح."); }
  }
  function downloadTemplate() {
    const headers = ["اسم الكتاب", "المؤلف", "التصنيف", "الناشر", "ISBN", "رقم الإيداع", "التكلفة", "السعر", "السنة", "العدد"];
    const sample = [{ "اسم الكتاب": "مثال: عنوان الكتاب", "المؤلف": "اسم المؤلف", "التصنيف": "التصنيف", "الناشر": "اسم الناشر", "ISBN": "", "رقم الإيداع": "", "التكلفة": 50, "السعر": 150, "السنة": 2025, "العدد": 100 }];
    const ws = XLSX.utils.json_to_sheet(sample, { header: headers });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "كتب");
    const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([out], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "نموذج_استيراد_الكتب.xlsx";
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
  }
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 720 }}>
        <div style={dialogHeaderStyle}><div style={{ fontWeight: 800, fontSize: 16 }}>استيراد كتب من ملف اكسيل</div><button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button></div>
        <div style={{ padding: 18 }}>
          {!rows && (<div>
            <div style={{ border: `1.5px dashed ${C.line}`, borderRadius: 12, padding: 28, textAlign: "center", marginBottom: 14 }}>
              <Upload size={26} color={C.sub} style={{ marginBottom: 10 }} />
              <div style={{ fontSize: 13.5, color: C.sub, marginBottom: 14 }}>اختر ملف Excel أو CSV يحتوي على بيانات الكتب</div>
              <input ref={fileInput} type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} style={{ display: "none" }} />
              <button onClick={() => fileInput.current.click()} style={btnStyle(C.primary)}><Upload size={15} /> اختيار ملف</button>
              {fileName && <div style={{ marginTop: 10, fontSize: 12, color: C.sub }}>{fileName}</div>}
              {error && <div style={{ marginTop: 10, fontSize: 12.5, color: C.red }}>{error}</div>}
            </div>
            <button onClick={downloadTemplate} style={btnStyle("#fff", C.ink, C.line)}><Download size={15} /> تحميل نموذج الاكسيل</button>
          </div>)}
          {rows && rows.length > 0 && (<div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700 }}>تم العثور على {rows.length} كتاب صالح للاستيراد</div>
              <Field label="المخزن المستهدف"><select style={inputStyle} value={targetWh} onChange={e => setTargetWh(Number(e.target.value))}>{warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
            </div>
            <div style={{ border: `1px solid ${C.line}`, borderRadius: 10, overflow: "auto", maxHeight: 280 }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5, minWidth: 700 }}>
                <thead><tr style={{ background: "#FAF7F2", color: C.sub }}>{["اسم الكتاب", "المؤلف", "التصنيف", "التكلفة", "السعر", "السنة", "العدد"].map(h => <th key={h} style={{ padding: "8px 10px", textAlign: "right", whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
                <tbody>{rows.map((r, i) => (<tr key={i} style={{ borderTop: `1px solid ${C.line}` }}><td style={{ padding: "7px 10px" }}>{r.title}</td><td style={{ padding: "7px 10px" }}>{r.author}</td><td style={{ padding: "7px 10px" }}>{r.classification}</td><td style={{ padding: "7px 10px" }}>{r.cost}</td><td style={{ padding: "7px 10px" }}>{r.price}</td><td style={{ padding: "7px 10px" }}>{r.year}</td><td style={{ padding: "7px 10px" }}>{r.qty}</td></tr>))}</tbody>
              </table>
            </div>
          </div>)}
        </div>
        <div style={dialogFooterStyle}>
          <button onClick={onCancel} style={btnStyle("#fff", C.ink, C.line)}>إلغاء</button>
          {rows && rows.length > 0 && <button onClick={() => onImport(rows, targetWh)} style={btnStyle(C.green)}><Upload size={15} /> استيراد {rows.length} كتاب</button>}
        </div>
      </div>
    </div>
  );
}

/* ============================================================ */
/* INVOICES / SALES MODULE                                       */
/* ============================================================ */
function InvoicesView({ api }) {
  const [invoices, setInvoices] = useState([]);
  const [books, setBooks] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  function load() {
    Promise.all([api("/invoices"), api("/books"), api("/warehouses"), api("/customers")])
      .then(([i, b, w, c]) => { setInvoices(i); setBooks(b); setWarehouses(w); setCustomers(c); })
      .catch(e => setError(e.message));
  }
  useEffect(() => { load(); }, []); // eslint-disable-line

  async function addInvoice(data) {
    try { await api("/invoices", { method: "POST", body: JSON.stringify(data) }); setShowNew(false); load(); }
    catch (e) { setError(e.message); }
  }
  async function addCustomer(name) {
    const c = await api("/customers", { method: "POST", body: JSON.stringify({ name }) });
    setCustomers(cs => [...cs, c]); return c;
  }
  async function deleteInvoice(inv) {
    try { await api("/invoices/" + inv.id, { method: "DELETE" }); setConfirmDelete(null); load(); } catch (e) { setError(e.message); }
  }

  const sorted = [...invoices].sort((a, b) => (b.number || 0) - (a.number || 0));
  const totalSales = invoices.reduce((s, inv) => s + inv.total, 0);

  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
        <StatPill icon={FileText} label="عدد الفواتير" value={invoices.length} color={C.blue} />
        <StatPill icon={Wallet} label="إجمالي المبيعات" value={fmt(totalSales) + " ج.م"} color={C.green} />
      </div>
      <div style={{ marginBottom: 14 }}><button onClick={() => setShowNew(true)} style={btnStyle(C.blue)}><Plus size={15} /> فاتورة جديدة</button></div>
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 700 }}>
          <thead><tr style={{ background: "#FAF7F2", color: C.sub, textAlign: "right" }}>{["إجراءات", "الإجمالي", "طريقة الدفع", "التاريخ", "العميل", "رقم الفاتورة"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
          <tbody>
            {sorted.length === 0 && <tr><td colSpan={6} style={{ padding: 30, textAlign: "center", color: C.sub }}>لا توجد فواتير بعد</td></tr>}
            {sorted.map(inv => { const cust = customers.find(c => c.id === inv.customerId); return (
              <tr key={inv.id} style={{ borderTop: `1px solid ${C.line}` }}>
                <td style={{ padding: "8px 12px" }}><div style={{ display: "flex", gap: 6 }}>
                  <IconBtn onClick={() => setViewing(inv)} title="عرض / طباعة"><Eye size={14} /></IconBtn>
                  <IconBtn onClick={() => setConfirmDelete(inv)} title="حذف" danger><Trash2 size={14} /></IconBtn>
                </div></td>
                <td style={{ padding: "8px 12px", fontWeight: 700, color: C.primary }}>{fmt(inv.total)} ج.م</td>
                <td style={{ padding: "8px 12px" }}><span style={{ background: inv.paymentMethod === "cash" ? "#E7F5EC" : "#FDF1E3", color: inv.paymentMethod === "cash" ? C.green : C.amber, borderRadius: 999, padding: "3px 10px", fontSize: 11.5, fontWeight: 700 }}>{inv.paymentMethod === "cash" ? "نقدى" : "آجل"}</span></td>
                <td style={{ padding: "8px 12px", color: C.sub }}>{inv.date}</td>
                <td style={{ padding: "8px 12px" }}>{cust?.name || "—"}</td>
                <td style={{ padding: "8px 12px", fontWeight: 700 }}>#{inv.number}</td>
              </tr>
            ); })}
          </tbody>
        </table>
      </div>
      {showNew && <NewInvoiceModal books={books} warehouses={warehouses} customers={customers} onAddCustomer={addCustomer} onCancel={() => setShowNew(false)} onSave={addInvoice} />}
      {viewing && <InvoiceViewModal invoice={viewing} customers={customers} warehouses={warehouses} onCancel={() => setViewing(null)} />}
      {confirmDelete && <ConfirmDialog text={`هل تريد حذف الفاتورة #${confirmDelete.number}؟ سيتم إرجاع الكتب إلى المخزون.`} onCancel={() => setConfirmDelete(null)} onConfirm={() => deleteInvoice(confirmDelete)} />}
    </div>
  );
}

function NewInvoiceModal({ books, warehouses, customers, onAddCustomer, onCancel, onSave }) {
  const [customerId, setCustomerId] = useState(customers[0]?.id || "");
  const [date, setDate] = useState(today());
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id || "");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [items, setItems] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedBook, setSelectedBook] = useState(null);
  const [lineQty, setLineQty] = useState(1);
  const [linePrice, setLinePrice] = useState("");
  const [discountPercent, setDiscountPercent] = useState("");
  const [discountCash, setDiscountCash] = useState("");
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");

  const matches = searchTerm.trim() ? books.filter(b => b.title.includes(searchTerm) || b.isbn.includes(searchTerm)).slice(0, 6) : [];
  const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
  const afterPct = subtotal * (1 - (Number(discountPercent) || 0) / 100);
  const total = Math.max(0, afterPct - (Number(discountCash) || 0));

  function pickBook(b) { setSelectedBook(b); setLinePrice(b.price); setLineQty(1); setSearchTerm(""); }
  function addItem() { if (!selectedBook || !lineQty || !linePrice) return; setItems(its => [...its, { bookId: selectedBook.id, title: selectedBook.title, price: Number(linePrice), qty: Number(lineQty) }]); setSelectedBook(null); setLineQty(1); setLinePrice(""); }
  function removeItem(idx) { setItems(its => its.filter((_, i) => i !== idx)); }
  async function confirmAddCustomer() { if (!newCustomerName.trim()) return; const c = await onAddCustomer(newCustomerName.trim()); setCustomerId(c.id); setNewCustomerName(""); setShowAddCustomer(false); }
  function handleSave() { if (items.length === 0 || !customerId) return; onSave({ customerId, date, warehouseId, paymentMethod, items, discountPercent: Number(discountPercent) || 0, discountCash: Number(discountCash) || 0 }); }

  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 680 }}>
        <div style={dialogHeaderStyle}><div style={{ fontWeight: 800, fontSize: 16 }}>فاتورة مبيعات جديدة</div><button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button></div>
        <div style={{ padding: 18, maxHeight: "70vh", overflow: "auto" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
            <Field label="العميل"><div style={{ display: "flex", gap: 6 }}>
              <select style={{ ...inputStyle, flex: 1 }} value={customerId} onChange={e => setCustomerId(Number(e.target.value))}>{customers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <button onClick={() => setShowAddCustomer(s => !s)} style={{ ...btnStyle("#fff", C.ink, C.line), padding: "9px 10px" }}><Plus size={14} /></button>
            </div></Field>
            <Field label="تاريخ الفاتورة"><input type="date" style={inputStyle} value={date} onChange={e => setDate(e.target.value)} /></Field>
          </div>
          {showAddCustomer && (<div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
            <input style={{ ...inputStyle, flex: 1 }} placeholder="اسم العميل الجديد" value={newCustomerName} onChange={e => setNewCustomerName(e.target.value)} />
            <button onClick={confirmAddCustomer} style={btnStyle(C.primary)}>إضافة</button>
          </div>)}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
            <Field label="المخزن"><select style={inputStyle} value={warehouseId} onChange={e => setWarehouseId(Number(e.target.value))}>{warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select></Field>
            <Field label="طريقة الدفع"><div style={{ display: "flex", gap: 6 }}>
              <button onClick={() => setPaymentMethod("cash")} style={{ ...btnStyle(paymentMethod === "cash" ? C.primary : "#fff", paymentMethod === "cash" ? "#fff" : C.ink, C.line), flex: 1, justifyContent: "center" }}>نقدى</button>
              <button onClick={() => setPaymentMethod("credit")} style={{ ...btnStyle(paymentMethod === "credit" ? C.primary : "#fff", paymentMethod === "credit" ? "#fff" : C.ink, C.line), flex: 1, justifyContent: "center" }}>آجل</button>
            </div></Field>
          </div>
          <div style={{ border: `1px solid ${C.line}`, borderRadius: 10, padding: 12, marginBottom: 14 }}>
            <div style={{ position: "relative", marginBottom: 8 }}>
              <Search size={15} style={{ position: "absolute", right: 12, top: 11, color: C.sub }} />
              <input style={{ ...inputStyle, paddingRight: 34, width: "100%" }} placeholder="ابحث بالاسم أو ISBN لإضافة كتاب..." value={searchTerm} onChange={e => { setSearchTerm(e.target.value); setSelectedBook(null); }} />
            </div>
            {matches.length > 0 && !selectedBook && (<div style={{ border: `1px solid ${C.line}`, borderRadius: 8, marginBottom: 8, overflow: "hidden" }}>
              {matches.map(b => (<div key={b.id} onClick={() => pickBook(b)} style={{ padding: "8px 10px", cursor: "pointer", fontSize: 13, borderTop: `1px solid ${C.line}` }}>{b.title} <span style={{ color: C.sub, fontSize: 11.5 }}>({fmt(totalStock(b))} متاح)</span></div>))}
            </div>)}
            {selectedBook && (<div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
              <Field label="الكتاب المختار"><div style={{ ...inputStyle, background: C.bg }}>{selectedBook.title}</div></Field>
              <Field label="السعر"><input type="number" style={{ ...inputStyle, width: 90 }} value={linePrice} onChange={e => setLinePrice(e.target.value)} /></Field>
              <Field label="العدد"><input type="number" style={{ ...inputStyle, width: 70 }} value={lineQty} onChange={e => setLineQty(e.target.value)} /></Field>
              <button onClick={addItem} style={{ ...btnStyle(C.green), padding: "9px 12px" }}><Plus size={15} /></button>
            </div>)}
          </div>
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12.5, color: C.sub, fontWeight: 700, marginBottom: 6 }}>محتويات الفاتورة</div>
            {items.length === 0 && <div style={{ fontSize: 13, color: C.sub, padding: "10px 0" }}>لم تتم إضافة أي كتب بعد</div>}
            {items.map((it, i) => (<div key={i} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", border: `1px solid ${C.line}`, borderRadius: 8, marginBottom: 6 }}>
              <div><div style={{ fontWeight: 700, fontSize: 13.5, color: C.primary }}>{fmt(it.price * it.qty)} ج.م</div><div style={{ fontSize: 12, color: C.sub }}>{it.title} — العدد: {it.qty} × {fmt(it.price)} ج.م</div></div>
              <IconBtn onClick={() => removeItem(i)} title="حذف" danger><Trash2 size={14} /></IconBtn>
            </div>))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 6 }}>
            <Field label="خصم نسبة (%)"><input type="number" style={inputStyle} value={discountPercent} onChange={e => setDiscountPercent(e.target.value)} /></Field>
            <Field label="خصم نقدي (ج.م)"><input type="number" style={inputStyle} value={discountCash} onChange={e => setDiscountCash(e.target.value)} /></Field>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 4px", fontSize: 14, fontWeight: 800 }}><span>الإجمالي</span><span style={{ color: C.primary }}>{fmt(total)} ج.م</span></div>
        </div>
        <div style={dialogFooterStyle}>
          <button onClick={onCancel} style={btnStyle("#fff", C.ink, C.line)}>إلغاء</button>
          <button disabled={items.length === 0} onClick={handleSave} style={{ ...btnStyle(C.blue), opacity: items.length ? 1 : 0.5, cursor: items.length ? "pointer" : "not-allowed" }}>حفظ الفاتورة</button>
        </div>
      </div>
    </div>
  );
}

function InvoiceViewModal({ invoice, customers, warehouses, onCancel }) {
  const cust = customers.find(c => c.id === invoice.customerId);
  const wh = warehouses.find(w => w.id === invoice.warehouseId);
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 520 }}>
        <div style={dialogHeaderStyle}>
          <div style={{ fontWeight: 800, fontSize: 16 }}>فاتورة مبيعات رقم #{invoice.number}</div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => window.print()} style={{ ...btnStyle("#fff", C.ink, C.line), padding: "6px 10px" }}><Printer size={14} /> طباعة</button>
            <button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button>
          </div>
        </div>
        <div style={{ padding: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: C.sub, marginBottom: 12 }}>
            <span>العميل: <b style={{ color: C.ink }}>{cust?.name}</b></span><span>التاريخ: <b style={{ color: C.ink }}>{invoice.date}</b></span>
          </div>
          <div style={{ fontSize: 13, color: C.sub, marginBottom: 12 }}>المخزن: <b style={{ color: C.ink }}>{wh?.name}</b> · طريقة الدفع: <b style={{ color: C.ink }}>{invoice.paymentMethod === "cash" ? "نقدى" : "آجل"}</b></div>
          <div style={{ border: `1px solid ${C.line}`, borderRadius: 10, overflow: "hidden", marginBottom: 12 }}>
            {invoice.items.map((it, i) => (<div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "9px 12px", borderTop: i ? `1px solid ${C.line}` : "none", fontSize: 13 }}><span>{it.title} <span style={{ color: C.sub }}>× {it.qty}</span></span><span style={{ fontWeight: 700 }}>{fmt(it.price * it.qty)} ج.م</span></div>))}
          </div>
          <div style={{ fontSize: 13, color: C.sub, display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><span>الإجمالي الفرعي</span><span>{fmt(invoice.subtotal)} ج.م</span></div>
            {invoice.discountPercent > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>خصم نسبة</span><span>{invoice.discountPercent}%</span></div>}
            {invoice.discountCash > 0 && <div style={{ display: "flex", justifyContent: "space-between" }}><span>خصم نقدي</span><span>{fmt(invoice.discountCash)} ج.م</span></div>}
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: 15, color: C.ink, marginTop: 6 }}><span>الإجمالي</span><span>{fmt(invoice.total)} ج.م</span></div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================ */
/* CUSTOMERS MODULE                                              */
/* ============================================================ */
function CustomersView({ api }) {
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [ledgerFor, setLedgerFor] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  function load() { api("/customers").then(setCustomers).catch(e => setError(e.message)); }
  useEffect(() => { load(); }, []); // eslint-disable-line

  const totalOwed = customers.reduce((s, c) => s + Math.max(0, c.balance), 0);

  async function addCustomer(data) {
    try { await api("/customers", { method: "POST", body: JSON.stringify(data) }); setShowAdd(false); load(); } catch (e) { setError(e.message); }
  }
  async function deleteCustomer(id) {
    try { await api("/customers/" + id, { method: "DELETE" }); setConfirmDelete(null); load(); } catch (e) { setError(e.message); }
  }

  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
        <StatPill icon={Users} label="عدد العملاء" value={customers.length} color={C.teal} />
        <StatPill icon={Wallet} label="إجمالي المستحق للمكتبة" value={fmt(totalOwed) + " ج.م"} color={C.amber} />
      </div>
      <div style={{ marginBottom: 14 }}><button onClick={() => setShowAdd(true)} style={btnStyle(C.teal)}><Plus size={15} /> إضافة عميل</button></div>
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 560 }}>
          <thead><tr style={{ background: "#FAF7F2", color: C.sub, textAlign: "right" }}>{["إجراءات", "الرصيد المستحق", "الهاتف", "اسم العميل"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
          <tbody>
            {customers.length === 0 && <tr><td colSpan={4} style={{ padding: 30, textAlign: "center", color: C.sub }}>لا يوجد عملاء بعد</td></tr>}
            {customers.map(c => (
              <tr key={c.id} style={{ borderTop: `1px solid ${C.line}` }}>
                <td style={{ padding: "8px 12px" }}><div style={{ display: "flex", gap: 6 }}>
                  <IconBtn onClick={() => setLedgerFor(c)} title="كشف حساب"><Eye size={14} /></IconBtn>
                  <IconBtn onClick={() => setConfirmDelete(c.id)} title="حذف" danger><Trash2 size={14} /></IconBtn>
                </div></td>
                <td style={{ padding: "8px 12px", fontWeight: 700, color: c.balance > 0 ? C.red : C.green }}>{fmt(c.balance)} ج.م</td>
                <td style={{ padding: "8px 12px", color: C.sub, direction: "ltr", textAlign: "right" }}>{c.phone || "—"}</td>
                <td style={{ padding: "8px 12px", fontWeight: 600 }}>{c.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {showAdd && <AddContactModal title="إضافة عميل جديد" onCancel={() => setShowAdd(false)} onSave={addCustomer} />}
      {ledgerFor && <CustomerLedgerModal api={api} customer={ledgerFor} onCancel={() => { setLedgerFor(null); load(); }} />}
      {confirmDelete && <ConfirmDialog text="هل أنت متأكد من حذف هذا العميل؟" onCancel={() => setConfirmDelete(null)} onConfirm={() => deleteCustomer(confirmDelete)} />}
    </div>
  );
}
function AddContactModal({ title, onCancel, onSave }) {
  const [name, setName] = useState(""); const [phone, setPhone] = useState("");
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 400 }}>
        <div style={dialogHeaderStyle}><div style={{ fontWeight: 800, fontSize: 16 }}>{title}</div><button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button></div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="الاسم"><input style={inputStyle} value={name} onChange={e => setName(e.target.value)} /></Field>
          <Field label="رقم الهاتف"><input style={inputStyle} value={phone} onChange={e => setPhone(e.target.value)} /></Field>
        </div>
        <div style={dialogFooterStyle}>
          <button onClick={onCancel} style={btnStyle("#fff", C.ink, C.line)}>إلغاء</button>
          <button disabled={!name.trim()} onClick={() => onSave({ name: name.trim(), phone })} style={{ ...btnStyle(C.primary), opacity: name.trim() ? 1 : 0.5 }}>حفظ</button>
        </div>
      </div>
    </div>
  );
}
function CustomerLedgerModal({ api, customer, onCancel }) {
  const [rows, setRows] = useState([]);
  const [date, setDate] = useState(today()); const [amount, setAmount] = useState(""); const [note, setNote] = useState("");
  const [error, setError] = useState("");
  function load() { api(`/customers/${customer.id}/ledger`).then(setRows).catch(e => setError(e.message)); }
  useEffect(() => { load(); }, []); // eslint-disable-line
  async function addPayment() {
    if (!amount || Number(amount) <= 0) return;
    try { await api(`/customers/${customer.id}/payments`, { method: "POST", body: JSON.stringify({ date, amount: Number(amount), note }) }); setAmount(""); setNote(""); load(); }
    catch (e) { setError(e.message); }
  }
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 560 }}>
        <div style={dialogHeaderStyle}><div style={{ fontWeight: 800, fontSize: 16 }}>كشف حساب — {customer.name}</div><button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button></div>
        <div style={{ padding: 18, maxHeight: "65vh", overflow: "auto" }}>
          <ErrorBanner msg={error} />
          <div style={{ display: "flex", gap: 8, alignItems: "flex-end", marginBottom: 16, flexWrap: "wrap" }}>
            <Field label="تاريخ التحصيل"><input type="date" style={inputStyle} value={date} onChange={e => setDate(e.target.value)} /></Field>
            <Field label="المبلغ المحصّل"><input type="number" style={{ ...inputStyle, width: 110 }} value={amount} onChange={e => setAmount(e.target.value)} /></Field>
            <Field label="ملاحظة"><input style={inputStyle} value={note} onChange={e => setNote(e.target.value)} /></Field>
            <button onClick={addPayment} style={btnStyle(C.green)}><Plus size={15} /> تسجيل تحصيل</button>
          </div>
          <div style={{ border: `1px solid ${C.line}`, borderRadius: 10, overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead><tr style={{ background: "#FAF7F2", color: C.sub }}>{["الرصيد", "المبلغ", "البيان", "النوع", "التاريخ"].map(h => <th key={h} style={{ padding: "8px 10px", textAlign: "right" }}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.length === 0 && <tr><td colSpan={5} style={{ padding: 20, textAlign: "center", color: C.sub }}>لا توجد حركات</td></tr>}
                {rows.map((r, i) => (<tr key={i} style={{ borderTop: `1px solid ${C.line}` }}>
                  <td style={{ padding: "7px 10px", fontWeight: 700 }}>{fmt(r.running)}</td>
                  <td style={{ padding: "7px 10px", color: r.type === "sale" ? C.red : C.green }}>{r.type === "sale" ? "+" : "-"}{fmt(r.amount)}</td>
                  <td style={{ padding: "7px 10px", color: C.sub }}>{r.note}</td>
                  <td style={{ padding: "7px 10px" }}>{r.type === "sale" ? "بيع آجل" : "تحصيل"}</td>
                  <td style={{ padding: "7px 10px", color: C.sub }}>{r.date}</td>
                </tr>))}
              </tbody>
            </table>
          </div>
        </div>
        <div style={dialogFooterStyle}><button onClick={onCancel} style={btnStyle(C.primary)}>إغلاق</button></div>
      </div>
    </div>
  );
}

/* ============================================================ */
/* SUPPLIERS MODULE                                               */
/* ============================================================ */
function SuppliersView({ api }) {
  const [suppliers, setSuppliers] = useState([]);
  const [tx, setTx] = useState([]);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  function load() {
    Promise.all([api("/suppliers"), api("/suppliers/transactions")])
      .then(([s, t]) => { setSuppliers(s); setTx(t); })
      .catch(e => setError(e.message));
  }
  useEffect(() => { load(); }, []); // eslint-disable-line

  const totalOwed = suppliers.reduce((s, r) => s + Math.max(0, r.balance), 0);
  const sortedTx = [...tx].sort((a, b) => (a.date < b.date ? 1 : -1));

  async function addSupplier(data) {
    try { await api("/suppliers", { method: "POST", body: JSON.stringify(data) }); setShowAdd(false); load(); } catch (e) { setError(e.message); }
  }
  async function deleteSupplier(id) {
    try { await api("/suppliers/" + id, { method: "DELETE" }); setConfirmDelete(null); load(); } catch (e) { setError(e.message); }
  }
  async function saveTx(data) {
    try { await api("/suppliers/transactions", { method: "POST", body: JSON.stringify(data) }); setModal(null); load(); } catch (e) { setError(e.message); }
  }
  async function deleteTx(id) {
    try { await api("/suppliers/transactions/" + id, { method: "DELETE" }); load(); } catch (e) { setError(e.message); }
  }

  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
        <StatPill icon={Truck} label="عدد الموردين" value={suppliers.length} color={C.amber} />
        <StatPill icon={Wallet} label="إجمالي المستحق للموردين" value={fmt(totalOwed) + " ج.م"} color={C.red} />
      </div>
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
        <button onClick={() => setShowAdd(true)} style={btnStyle(C.amber)}><Plus size={15} /> إضافة مورد</button>
        <button onClick={() => setModal({ type: "purchase" })} style={btnStyle(C.red)}><ArrowUpFromLine size={15} /> فاتورة مشتريات (مديونية)</button>
        <button onClick={() => setModal({ type: "payment" })} style={btnStyle(C.blue)}><ArrowDownToLine size={15} /> تسديد دفعة لمورد</button>
      </div>
      <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>أرصدة الموردين</div>
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "auto", marginBottom: 18 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 560 }}>
          <thead><tr style={{ background: "#FAF7F2", color: C.sub, textAlign: "right" }}>{["إجراءات", "الرصيد المستحق عليه", "الهاتف", "اسم المورد"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
          <tbody>
            {suppliers.length === 0 && <tr><td colSpan={4} style={{ padding: 30, textAlign: "center", color: C.sub }}>لا يوجد موردين بعد</td></tr>}
            {suppliers.map(s => (
              <tr key={s.id} style={{ borderTop: `1px solid ${C.line}` }}>
                <td style={{ padding: "8px 12px" }}><IconBtn onClick={() => setConfirmDelete(s.id)} title="حذف" danger><Trash2 size={14} /></IconBtn></td>
                <td style={{ padding: "8px 12px", fontWeight: 700, color: s.balance > 0 ? C.red : C.green }}>{fmt(s.balance)} ج.م</td>
                <td style={{ padding: "8px 12px", color: C.sub, direction: "ltr", textAlign: "right" }}>{s.phone || "—"}</td>
                <td style={{ padding: "8px 12px", fontWeight: 600 }}>{s.name}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 8 }}>حركات الموردين</div>
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 650 }}>
          <thead><tr style={{ background: "#FAF7F2", color: C.sub, textAlign: "right" }}>{["إجراءات", "المبلغ", "البيان", "النوع", "المورد", "التاريخ"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
          <tbody>
            {sortedTx.length === 0 && <tr><td colSpan={6} style={{ padding: 30, textAlign: "center", color: C.sub }}>لا توجد حركات بعد</td></tr>}
            {sortedTx.map(t => { const s = suppliers.find(x => x.id === t.supplier_id); return (
              <tr key={t.id} style={{ borderTop: `1px solid ${C.line}` }}>
                <td style={{ padding: "8px 12px" }}><IconBtn onClick={() => deleteTx(t.id)} title="حذف" danger><Trash2 size={14} /></IconBtn></td>
                <td style={{ padding: "8px 12px", fontWeight: 700, color: t.type === "purchase" ? C.red : C.green }}>{t.type === "purchase" ? "+" : "-"}{fmt(t.amount)} ج.م</td>
                <td style={{ padding: "8px 12px", color: C.sub }}>{t.note || "—"}</td>
                <td style={{ padding: "8px 12px" }}><span style={{ background: t.type === "purchase" ? "#FBEAE8" : "#E7F0FD", color: t.type === "purchase" ? C.red : C.blue, borderRadius: 999, padding: "3px 10px", fontSize: 11.5, fontWeight: 700 }}>{t.type === "purchase" ? "مشتريات" : "تسديد"}</span></td>
                <td style={{ padding: "8px 12px" }}>{s?.name || "—"}</td>
                <td style={{ padding: "8px 12px", color: C.sub }}>{t.date}</td>
              </tr>
            ); })}
          </tbody>
        </table>
      </div>
      {showAdd && <AddContactModal title="إضافة مورد جديد" onCancel={() => setShowAdd(false)} onSave={addSupplier} />}
      {modal && <SupplierTxModal type={modal.type} suppliers={suppliers} onCancel={() => setModal(null)} onSave={saveTx} />}
      {confirmDelete && <ConfirmDialog text="هل أنت متأكد من حذف هذا المورد؟" onCancel={() => setConfirmDelete(null)} onConfirm={() => deleteSupplier(confirmDelete)} />}
    </div>
  );
}
function SupplierTxModal({ type, suppliers, onCancel, onSave }) {
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || "");
  const [date, setDate] = useState(today()); const [amount, setAmount] = useState(""); const [note, setNote] = useState("");
  const valid = supplierId && Number(amount) > 0;
  const isPurchase = type === "purchase";
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 440 }}>
        <div style={dialogHeaderStyle}><div style={{ fontWeight: 800, fontSize: 16 }}>{isPurchase ? "تسجيل فاتورة مشتريات" : "تسديد دفعة لمورد"}</div><button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button></div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="المورد"><select style={inputStyle} value={supplierId} onChange={e => setSupplierId(Number(e.target.value))}>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <Field label="التاريخ"><input type="date" style={inputStyle} value={date} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="المبلغ (ج.م)"><input type="number" style={inputStyle} value={amount} onChange={e => setAmount(e.target.value)} /></Field>
          <Field label="البيان"><input style={inputStyle} value={note} onChange={e => setNote(e.target.value)} /></Field>
        </div>
        <div style={dialogFooterStyle}>
          <button onClick={onCancel} style={btnStyle("#fff", C.ink, C.line)}>إلغاء</button>
          <button disabled={!valid} onClick={() => onSave({ supplierId, date, amount: Number(amount), note, type })} style={{ ...btnStyle(isPurchase ? C.red : C.blue), opacity: valid ? 1 : 0.5, cursor: valid ? "pointer" : "not-allowed" }}>حفظ</button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================ */
/* BANK MODULE                                                   */
/* ============================================================ */
function BankView({ api }) {
  const [bankTx, setBankTx] = useState([]);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  function load() { api("/bank").then(setBankTx).catch(e => setError(e.message)); }
  useEffect(() => { load(); }, []); // eslint-disable-line

  const deposits = bankTx.filter(t => t.type === "deposit").reduce((s, t) => s + t.amount, 0);
  const withdrawals = bankTx.filter(t => t.type === "withdraw").reduce((s, t) => s + t.amount, 0);
  const balance = deposits - withdrawals;
  const sorted = [...bankTx].sort((a, b) => (a.date < b.date ? 1 : -1));

  async function saveTx(data) {
    try {
      if (modal.mode === "add") await api("/bank", { method: "POST", body: JSON.stringify(data) });
      else await api("/bank/" + data.id, { method: "PUT", body: JSON.stringify(data) });
      setModal(null); load();
    } catch (e) { setError(e.message); }
  }
  async function deleteTx(id) { try { await api("/bank/" + id, { method: "DELETE" }); setConfirmDelete(null); load(); } catch (e) { setError(e.message); } }

  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
        <button onClick={() => setModal({ mode: "add", type: "withdraw" })} style={{ ...btnStyle(C.red), flex: "1 1 200px", justifyContent: "center" }}><ArrowUpFromLine size={15} /> سحب / مصروف بنكي</button>
        <button onClick={() => setModal({ mode: "add", type: "deposit" })} style={{ ...btnStyle(C.blue), flex: "1 1 200px", justifyContent: "center" }}><ArrowDownToLine size={15} /> إيداع / إيراد بنكي</button>
      </div>
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "auto", marginBottom: 16 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 700 }}>
          <thead><tr style={{ background: "#FAF7F2", color: C.sub, textAlign: "right" }}>{["إجراءات", "المبلغ", "البيان", "المصدر", "نوع العملية", "التاريخ"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
          <tbody>
            {sorted.length === 0 && <tr><td colSpan={6} style={{ padding: 30, textAlign: "center", color: C.sub }}>لا توجد حركات بنكية بعد</td></tr>}
            {sorted.map(t => (
              <tr key={t.id} style={{ borderTop: `1px solid ${C.line}` }}>
                <td style={{ padding: "8px 12px" }}><div style={{ display: "flex", gap: 6 }}>
                  <IconBtn onClick={() => setModal({ mode: "edit", ...t })} title="تعديل"><Pencil size={14} /></IconBtn>
                  <IconBtn onClick={() => setConfirmDelete(t.id)} title="حذف" danger><Trash2 size={14} /></IconBtn>
                </div></td>
                <td style={{ padding: "8px 12px", fontWeight: 700, color: t.type === "deposit" ? C.green : C.red }}>{t.type === "deposit" ? "+" : "-"}{fmt(t.amount)} ج.م</td>
                <td style={{ padding: "8px 12px", color: C.sub }}>{t.note || "—"}</td>
                <td style={{ padding: "8px 12px" }}>{t.source}</td>
                <td style={{ padding: "8px 12px" }}><span style={{ background: t.type === "deposit" ? "#E7F0FD" : "#FBEAE8", color: t.type === "deposit" ? C.blue : C.red, borderRadius: 999, padding: "3px 10px", fontSize: 11.5, fontWeight: 700 }}>{t.type === "deposit" ? "إيداع" : "سحب"}</span></td>
                <td style={{ padding: "8px 12px", color: C.sub }}>{t.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <StatPill icon={Wallet} label="الرصيد الحالي" value={fmt(balance) + " ج.م"} color={C.primary} />
        <StatPill icon={ArrowUpFromLine} label="إجمالي السحوبات" value={fmt(withdrawals) + " ج.م"} color={C.red} />
        <StatPill icon={ArrowDownToLine} label="إجمالي الإيداعات" value={fmt(deposits) + " ج.م"} color={C.blue} />
      </div>
      {modal && <BankTxModal data={modal} onCancel={() => setModal(null)} onSave={saveTx} />}
      {confirmDelete && <ConfirmDialog text="هل أنت متأكد من حذف هذه الحركة؟" onCancel={() => setConfirmDelete(null)} onConfirm={() => deleteTx(confirmDelete)} />}
    </div>
  );
}
function BankTxModal({ data, onCancel, onSave }) {
  const [date, setDate] = useState(data.date || today());
  const [source, setSource] = useState(data.source || BANK_SOURCES[0]);
  const [amount, setAmount] = useState(data.amount || "");
  const [note, setNote] = useState(data.note || "");
  const isDeposit = data.type === "deposit";
  const valid = amount !== "" && Number(amount) > 0;
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 440 }}>
        <div style={dialogHeaderStyle}><div style={{ fontWeight: 800, fontSize: 16 }}>{isDeposit ? "إضافة إيداع بنكي" : "إضافة سحب / مصروف بنكي"}</div><button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button></div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="التاريخ"><input type="date" style={inputStyle} value={date} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="مصدر/جهة المعاملة"><select style={inputStyle} value={source} onChange={e => setSource(e.target.value)}>{BANK_SOURCES.map(s => <option key={s} value={s}>{s}</option>)}</select></Field>
          <Field label="المبلغ (ج.م)"><input type="number" style={inputStyle} value={amount} onChange={e => setAmount(e.target.value)} /></Field>
          <Field label="البيان"><input style={inputStyle} value={note} onChange={e => setNote(e.target.value)} /></Field>
        </div>
        <div style={dialogFooterStyle}>
          <button onClick={onCancel} style={btnStyle("#fff", C.ink, C.line)}>إلغاء</button>
          <button disabled={!valid} onClick={() => onSave({ id: data.id, date, source, amount: Number(amount), note, type: data.type })} style={{ ...btnStyle(isDeposit ? C.blue : C.red), opacity: valid ? 1 : 0.5, cursor: valid ? "pointer" : "not-allowed" }}>حفظ</button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================ */
/* ACCOUNTING MODULE                                             */
/* ============================================================ */
const ACC_TABS = [
  { id: "chart", label: "دليل الحسابات", icon: ListTree }, { id: "entry", label: "إضافة قيد يدوي", icon: FilePlus },
  { id: "daybook", label: "دفتر اليومية", icon: FileText }, { id: "ledger", label: "دفتر الأستاذ", icon: BookMarked },
  { id: "trial", label: "ميزان المراجعة", icon: Scale },
];
function AccountingView({ api }) {
  const [tab, setTab] = useState("chart");
  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        {ACC_TABS.map(t => { const Icon = t.icon; const active = tab === t.id; return (
          <button key={t.id} onClick={() => setTab(t.id)} style={{ ...btnStyle(active ? C.purple : "#fff", active ? "#fff" : C.ink, C.line) }}><Icon size={14} /> {t.label}</button>
        ); })}
      </div>
      {tab === "chart" && <ChartOfAccountsTab api={api} />}
      {tab === "entry" && <JournalEntryTab api={api} />}
      {tab === "daybook" && <DaybookTab api={api} />}
      {tab === "ledger" && <LedgerTab api={api} />}
      {tab === "trial" && <TrialBalanceTab api={api} />}
    </div>
  );
}
function ChartOfAccountsTab({ api }) {
  const [accounts, setAccounts] = useState([]);
  const [name, setName] = useState(""); const [type, setType] = useState(ACCOUNT_TYPES[0]);
  const [error, setError] = useState("");
  function load() { api("/accounting/accounts").then(setAccounts).catch(e => setError(e.message)); }
  useEffect(() => { load(); }, []); // eslint-disable-line
  async function add() { if (!name.trim()) return; try { await api("/accounting/accounts", { method: "POST", body: JSON.stringify({ name: name.trim(), type }) }); setName(""); load(); } catch (e) { setError(e.message); } }
  async function remove(id) { try { await api("/accounting/accounts/" + id, { method: "DELETE" }); load(); } catch (e) { setError(e.message); } }
  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <input style={{ ...inputStyle, flex: "1 1 200px" }} placeholder="اسم الحساب الجديد" value={name} onChange={e => setName(e.target.value)} />
        <select style={inputStyle} value={type} onChange={e => setType(e.target.value)}>{ACCOUNT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select>
        <button onClick={add} style={btnStyle(C.primary)}><Plus size={15} /> إضافة حساب</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px,1fr))", gap: 14 }}>
        {ACCOUNT_TYPES.map(t => { const list = accounts.filter(a => a.type === t); if (list.length === 0) return null; return (
          <div key={t} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 14 }}>
            <div style={{ fontWeight: 800, fontSize: 13, color: C.purple, marginBottom: 8 }}>{t}</div>
            {list.map(a => (<div key={a.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderTop: `1px solid ${C.line}` }}>
              <span style={{ fontSize: 13 }}>{a.name}</span>
              <button onClick={() => remove(a.id)} title="حذف" style={{ border: "none", background: "transparent", cursor: "pointer", color: C.red }}><Trash2 size={14} /></button>
            </div>))}
          </div>
        ); })}
      </div>
    </div>
  );
}
function JournalEntryTab({ api }) {
  const [accounts, setAccounts] = useState([]);
  const [journal, setJournal] = useState([]);
  const [error, setError] = useState("");
  const [date, setDate] = useState(today());
  const [debit, setDebit] = useState(""); const [credit, setCredit] = useState("");
  const [amount, setAmount] = useState(""); const [description, setDescription] = useState("");
  function load() {
    Promise.all([api("/accounting/accounts"), api("/accounting/journal")]).then(([a, j]) => {
      setAccounts(a); setJournal(j.slice(0, 5));
      if (!debit && a[0]) setDebit(a[0].id); if (!credit && a[1]) setCredit(a[1].id);
    }).catch(e => setError(e.message));
  }
  useEffect(() => { load(); }, []); // eslint-disable-line
  const valid = debit && credit && debit !== credit && Number(amount) > 0;
  async function submit() {
    if (!valid) return;
    try { await api("/accounting/journal", { method: "POST", body: JSON.stringify({ date, debit, credit, amount: Number(amount), description }) }); setAmount(""); setDescription(""); load(); }
    catch (e) { setError(e.message); }
  }
  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
          <Field label="التاريخ"><input type="date" style={inputStyle} value={date} onChange={e => setDate(e.target.value)} /></Field>
          <Field label="المبلغ (ج.م)"><input type="number" style={inputStyle} value={amount} onChange={e => setAmount(e.target.value)} /></Field>
          <Field label="من حساب (مدين)"><select style={inputStyle} value={debit} onChange={e => setDebit(Number(e.target.value))}>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
          <Field label="إلى حساب (دائن)"><select style={inputStyle} value={credit} onChange={e => setCredit(Number(e.target.value))}>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
          <Field label="البيان" full><input style={inputStyle} value={description} onChange={e => setDescription(e.target.value)} /></Field>
        </div>
        {debit === credit && <div style={{ fontSize: 12, color: C.red, marginBottom: 8 }}>اختر حسابين مختلفين للمدين والدائن</div>}
        <button disabled={!valid} onClick={submit} style={{ ...btnStyle(C.purple), opacity: valid ? 1 : 0.5, cursor: valid ? "pointer" : "not-allowed" }}><FilePlus size={15} /> حفظ القيد</button>
      </div>
      <div style={{ fontSize: 12.5, color: C.sub, fontWeight: 700, marginBottom: 8 }}>آخر القيود</div>
      {journal.map(j => (<div key={j.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", border: `1px solid ${C.line}`, borderRadius: 8, marginBottom: 6, fontSize: 12.5 }}>
        <span>{j.date} — {accName(accounts, j.debit_account_id)} ← {accName(accounts, j.credit_account_id)} {j.description ? `(${j.description})` : ""}</span>
        <span style={{ fontWeight: 700 }}>{fmt(j.amount)} ج.م</span>
      </div>))}
    </div>
  );
}
function DaybookTab({ api }) {
  const [journal, setJournal] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  function load() { Promise.all([api("/accounting/journal"), api("/accounting/accounts")]).then(([j, a]) => { setJournal(j); setAccounts(a); }).catch(e => setError(e.message)); }
  useEffect(() => { load(); }, []); // eslint-disable-line
  async function del(id) { try { await api("/accounting/journal/" + id, { method: "DELETE" }); setConfirmDelete(null); load(); } catch (e) { setError(e.message); } }
  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 650 }}>
          <thead><tr style={{ background: "#FAF7F2", color: C.sub, textAlign: "right" }}>{["إجراءات", "المبلغ", "البيان", "دائن", "مدين", "التاريخ"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
          <tbody>
            {journal.length === 0 && <tr><td colSpan={6} style={{ padding: 30, textAlign: "center", color: C.sub }}>لا توجد قيود بعد</td></tr>}
            {journal.map(j => (<tr key={j.id} style={{ borderTop: `1px solid ${C.line}` }}>
              <td style={{ padding: "8px 12px" }}><IconBtn onClick={() => setConfirmDelete(j.id)} title="حذف" danger><Trash2 size={14} /></IconBtn></td>
              <td style={{ padding: "8px 12px", fontWeight: 700 }}>{fmt(j.amount)} ج.م</td>
              <td style={{ padding: "8px 12px", color: C.sub }}>{j.description || "—"}</td>
              <td style={{ padding: "8px 12px" }}>{accName(accounts, j.credit_account_id)}</td>
              <td style={{ padding: "8px 12px" }}>{accName(accounts, j.debit_account_id)}</td>
              <td style={{ padding: "8px 12px", color: C.sub }}>{j.date}</td>
            </tr>))}
          </tbody>
        </table>
      </div>
      {confirmDelete && <ConfirmDialog text="هل أنت متأكد من حذف هذا القيد؟" onCancel={() => setConfirmDelete(null)} onConfirm={() => del(confirmDelete)} />}
    </div>
  );
}
function LedgerTab({ api }) {
  const [accounts, setAccounts] = useState([]);
  const [accId, setAccId] = useState("");
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { api("/accounting/accounts").then(a => { setAccounts(a); if (a[0]) setAccId(a[0].id); }).catch(e => setError(e.message)); }, []); // eslint-disable-line
  useEffect(() => { if (accId) api("/accounting/ledger/" + accId).then(setRows).catch(e => setError(e.message)); }, [accId]); // eslint-disable-line
  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ marginBottom: 14, maxWidth: 260 }}><Field label="اختر الحساب"><select style={inputStyle} value={accId} onChange={e => setAccId(Number(e.target.value))}>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field></div>
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 600 }}>
          <thead><tr style={{ background: "#FAF7F2", color: C.sub, textAlign: "right" }}>{["الرصيد", "دائن", "مدين", "البيان", "التاريخ"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={5} style={{ padding: 30, textAlign: "center", color: C.sub }}>لا توجد حركات على هذا الحساب</td></tr>}
            {rows.map(r => (<tr key={r.id} style={{ borderTop: `1px solid ${C.line}` }}>
              <td style={{ padding: "8px 12px", fontWeight: 700 }}>{fmt(r.running)}</td>
              <td style={{ padding: "8px 12px", color: C.red }}>{!r.isDebit ? fmt(r.amount) : "—"}</td>
              <td style={{ padding: "8px 12px", color: C.green }}>{r.isDebit ? fmt(r.amount) : "—"}</td>
              <td style={{ padding: "8px 12px", color: C.sub }}>{r.description || "—"}</td>
              <td style={{ padding: "8px 12px", color: C.sub }}>{r.date}</td>
            </tr>))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
function TrialBalanceTab({ api }) {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => { api("/accounting/trial-balance").then(setRows).catch(e => setError(e.message)); }, []); // eslint-disable-line
  const totalDebit = rows.reduce((s, r) => s + r.debit, 0); const totalCredit = rows.reduce((s, r) => s + r.credit, 0);
  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 500 }}>
          <thead><tr style={{ background: "#FAF7F2", color: C.sub, textAlign: "right" }}>{["دائن", "مدين", "الحساب"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 700 }}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={3} style={{ padding: 30, textAlign: "center", color: C.sub }}>لا توجد بيانات بعد</td></tr>}
            {rows.map(r => (<tr key={r.id} style={{ borderTop: `1px solid ${C.line}` }}>
              <td style={{ padding: "8px 12px", color: C.red }}>{r.credit > 0 ? fmt(r.credit) : "—"}</td>
              <td style={{ padding: "8px 12px", color: C.green }}>{r.debit > 0 ? fmt(r.debit) : "—"}</td>
              <td style={{ padding: "8px 12px", fontWeight: 700 }}>{r.name}</td>
            </tr>))}
          </tbody>
          {rows.length > 0 && (<tfoot><tr style={{ borderTop: `2px solid ${C.ink}`, fontWeight: 800 }}>
            <td style={{ padding: "10px 12px" }}>{fmt(totalCredit)}</td><td style={{ padding: "10px 12px" }}>{fmt(totalDebit)}</td><td style={{ padding: "10px 12px" }}>الإجمالي</td>
          </tr></tfoot>)}
        </table>
      </div>
    </div>
  );
}

/* ============================================================ */
/* STATISTICS MODULE                                             */
/* ============================================================ */
function StatsView({ api }) {
  const [data, setData] = useState(null);
  const [dateFrom, setDateFrom] = useState(""); const [dateTo, setDateTo] = useState("");
  const [error, setError] = useState("");
  function load() {
    const q = new URLSearchParams(); if (dateFrom) q.set("from", dateFrom); if (dateTo) q.set("to", dateTo);
    api("/stats?" + q.toString()).then(setData).catch(e => setError(e.message));
  }
  useEffect(() => { load(); }, []); // eslint-disable-line
  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap", alignItems: "flex-end" }}>
        <Field label="من تاريخ"><input type="date" style={inputStyle} value={dateFrom} onChange={e => setDateFrom(e.target.value)} /></Field>
        <Field label="إلى تاريخ"><input type="date" style={inputStyle} value={dateTo} onChange={e => setDateTo(e.target.value)} /></Field>
        <button onClick={load} style={btnStyle(C.primary)}>تطبيق</button>
      </div>
      {data && (<>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px,1fr))", gap: 14, marginBottom: 14 }}>
          <StatCard title="أكثر 3 كتب مبيعاً" color={C.green} icon={TrendingUp}>{data.topBooks.map(b => <StatRow key={b.id} left={`${b.sold} نسخة`} right={b.title} sub={b.author} />)}</StatCard>
          <StatCard title="الكتب الأكثر ركوداً" color={C.red} icon={Layers}>{data.slowBooks.map(b => <StatRow key={b.id} left={`${b.sold} نسخة`} right={b.title} sub={b.author} />)}</StatCard>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px,1fr))", gap: 14, marginBottom: 14 }}>
          <StatCard title="أكثر العملاء (قيمة الفواتير)" color={C.blue} icon={Wallet}>{data.topByValue.length === 0 && <div style={{ color: C.sub, fontSize: 13 }}>لا توجد بيانات متاحة</div>}{data.topByValue.map(c => <StatRow key={c.id} left={fmt(c.value) + " ج.م"} right={c.name} />)}</StatCard>
          <StatCard title="أكثر العملاء (عدد الفواتير)" color={C.purple} icon={Users}>{data.topByCount.length === 0 && <div style={{ color: C.sub, fontSize: 13 }}>لا توجد بيانات متاحة</div>}{data.topByCount.map(c => <StatRow key={c.id} left={c.count + " فاتورة"} right={c.name} />)}</StatCard>
        </div>
        <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 10 }}>إحصائيات المؤلفين</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px,1fr))", gap: 14 }}>
          <StatCard title="أكثر مؤلف يباع له نسخ" color={C.red} icon={Award}>{data.topAuthor ? <StatRow left={data.topAuthor.sold + " نسخة"} right={data.topAuthor.author} /> : <div style={{ color: C.sub, fontSize: 13 }}>لا توجد بيانات</div>}</StatCard>
          <StatCard title="أقل مؤلف يباع له نسخ" color={C.amber} icon={Award}>{data.leastAuthor ? <StatRow left={data.leastAuthor.sold + " نسخة"} right={data.leastAuthor.author} /> : <div style={{ color: C.sub, fontSize: 13 }}>لا توجد بيانات</div>}</StatCard>
        </div>
      </>)}
    </div>
  );
}
function StatCard({ title, color, icon: Icon, children }) {
  return (
    <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}><Icon size={16} color={color} /><div style={{ fontWeight: 800, fontSize: 13.5, color }}>{title}</div></div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{children}</div>
    </div>
  );
}
function StatRow({ left, right, sub }) {
  return (<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13 }}>
    <span style={{ fontWeight: 700 }}>{left}</span>
    <span style={{ textAlign: "right" }}>{right}{sub && <div style={{ fontSize: 11, color: C.sub }}>{sub}</div>}</span>
  </div>);
}

/* ============================================================ */
/* USERS & PERMISSIONS MODULE                                    */
/* ============================================================ */
function UsersPermissionsView({ api }) {
  const [tab, setTab] = useState("users");
  return (
    <div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button onClick={() => setTab("users")} style={btnStyle(tab === "users" ? C.red : "#fff", tab === "users" ? "#fff" : C.ink, C.line)}><UserCog size={14} /> المستخدمين</button>
        <button onClick={() => setTab("roles")} style={btnStyle(tab === "roles" ? C.red : "#fff", tab === "roles" ? "#fff" : C.ink, C.line)}><ShieldCheck size={14} /> الأدوار والصلاحيات</button>
      </div>
      {tab === "users" && <UsersTab api={api} />}
      {tab === "roles" && <RolesTab api={api} />}
    </div>
  );
}
function UsersTab({ api }) {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  function load() { Promise.all([api("/users"), api("/roles")]).then(([u, r]) => { setUsers(u); setRoles(r); }).catch(e => setError(e.message)); }
  useEffect(() => { load(); }, []); // eslint-disable-line
  async function saveUser(data) {
    try {
      if (modal.mode === "add") await api("/users", { method: "POST", body: JSON.stringify(data) });
      else await api("/users/" + modal.user.id, { method: "PUT", body: JSON.stringify(data) });
      setModal(null); load();
    } catch (e) { setError(e.message); }
  }
  async function deleteUser(id) { try { await api("/users/" + id, { method: "DELETE" }); setConfirmDelete(null); load(); } catch (e) { setError(e.message); } }
  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ marginBottom: 14 }}><button onClick={() => setModal({ mode: "add" })} style={btnStyle(C.red)}><Plus size={15} /> إضافة مستخدم</button></div>
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, overflow: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, minWidth: 500 }}>
          <thead><tr style={{ background: "#FAF7F2", color: C.sub, textAlign: "right" }}>{["إجراءات", "الدور", "اسم الدخول", "الاسم"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 700, whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
          <tbody>{users.map(u => { const role = roles.find(r => r.id === u.roleId); return (
            <tr key={u.id} style={{ borderTop: `1px solid ${C.line}` }}>
              <td style={{ padding: "8px 12px" }}><div style={{ display: "flex", gap: 6 }}>
                <IconBtn onClick={() => setModal({ mode: "edit", user: u })} title="تعديل"><Pencil size={14} /></IconBtn>
                <IconBtn onClick={() => setConfirmDelete(u.id)} title="حذف" danger><Trash2 size={14} /></IconBtn>
              </div></td>
              <td style={{ padding: "8px 12px" }}><span style={{ background: C.bg, borderRadius: 999, padding: "3px 10px", fontSize: 11.5 }}>{role?.name || "—"}</span></td>
              <td style={{ padding: "8px 12px", color: C.sub, direction: "ltr", textAlign: "right" }}>{u.username}</td>
              <td style={{ padding: "8px 12px", fontWeight: 600 }}>{u.name}</td>
            </tr>
          ); })}</tbody>
        </table>
      </div>
      {modal && <UserModal mode={modal.mode} user={modal.user} roles={roles} onCancel={() => setModal(null)} onSave={saveUser} />}
      {confirmDelete && <ConfirmDialog text="هل أنت متأكد من حذف هذا المستخدم؟" onCancel={() => setConfirmDelete(null)} onConfirm={() => deleteUser(confirmDelete)} />}
    </div>
  );
}
function UserModal({ mode, user, roles, onCancel, onSave }) {
  const [name, setName] = useState(user?.name || "");
  const [username, setUsername] = useState(user?.username || "");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState(user?.roleId || roles[0]?.id || "");
  const valid = name.trim() && username.trim() && roleId && (mode === "edit" || password.trim());
  return (
    <div style={overlayStyle}>
      <div style={{ ...dialogStyle, maxWidth: 420 }}>
        <div style={dialogHeaderStyle}><div style={{ fontWeight: 800, fontSize: 16 }}>{mode === "add" ? "إضافة مستخدم جديد" : "تعديل بيانات المستخدم"}</div><button onClick={onCancel} style={closeBtnStyle}><X size={18} /></button></div>
        <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="الاسم"><input style={inputStyle} value={name} onChange={e => setName(e.target.value)} /></Field>
          <Field label="اسم الدخول"><input style={inputStyle} value={username} onChange={e => setUsername(e.target.value)} /></Field>
          <Field label={mode === "add" ? "كلمة المرور" : "كلمة مرور جديدة (اختياري)"}><input type="password" style={inputStyle} value={password} onChange={e => setPassword(e.target.value)} /></Field>
          <Field label="الدور"><select style={inputStyle} value={roleId} onChange={e => setRoleId(Number(e.target.value))}>{roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select></Field>
        </div>
        <div style={dialogFooterStyle}>
          <button onClick={onCancel} style={btnStyle("#fff", C.ink, C.line)}>إلغاء</button>
          <button disabled={!valid} onClick={() => onSave({ name: name.trim(), username: username.trim(), roleId, ...(password.trim() ? { password: password.trim() } : {}) })} style={{ ...btnStyle(C.red), opacity: valid ? 1 : 0.5, cursor: valid ? "pointer" : "not-allowed" }}>حفظ</button>
        </div>
      </div>
    </div>
  );
}
function RolesTab({ api }) {
  const [roles, setRoles] = useState([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  function load() { api("/roles").then(setRoles).catch(e => setError(e.message)); }
  useEffect(() => { load(); }, []); // eslint-disable-line
  async function addRole() {
    if (!name.trim()) return;
    const perms = {}; NAV.forEach(n => { perms[n.id] = n.id === "home"; });
    try { await api("/roles", { method: "POST", body: JSON.stringify({ name: name.trim(), permissions: perms }) }); setName(""); load(); }
    catch (e) { setError(e.message); }
  }
  async function toggle(role, moduleId) {
    const perms = { ...role.permissions, [moduleId]: !role.permissions[moduleId] };
    try { await api("/roles/" + role.id, { method: "PUT", body: JSON.stringify({ permissions: perms }) }); load(); }
    catch (e) { setError(e.message); }
  }
  return (
    <div>
      <ErrorBanner msg={error} />
      <div style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <input style={{ ...inputStyle, flex: 1 }} placeholder="اسم الدور الجديد" value={name} onChange={e => setName(e.target.value)} />
          <button onClick={addRole} style={btnStyle(C.red)}><Plus size={15} /> إضافة دور</button>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {roles.map(r => (
          <div key={r.id} style={{ background: C.card, border: `1px solid ${C.line}`, borderRadius: 12, padding: 16 }}>
            <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 12 }}>{r.name}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px,1fr))", gap: 8 }}>
              {NAV.map(n => (
                <label key={n.id} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, cursor: "pointer" }}>
                  <input type="checkbox" checked={!!r.permissions[n.id]} onChange={() => toggle(r, n.id)} />
                  {n.label}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
