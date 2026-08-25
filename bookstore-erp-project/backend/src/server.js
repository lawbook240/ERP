require("dotenv").config();
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth");
const bookRoutes = require("./routes/books");
const warehouseRoutes = require("./routes/warehouses");
const invoiceRoutes = require("./routes/invoices");
const customerRoutes = require("./routes/customers");
const supplierRoutes = require("./routes/suppliers");
const bankRoutes = require("./routes/bank");
const accountingRoutes = require("./routes/accounting");
const statsRoutes = require("./routes/stats");
const userRoutes = require("./routes/users");
const roleRoutes = require("./routes/roles");

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.use("/api/auth", authRoutes);
app.use("/api/books", bookRoutes);
app.use("/api/warehouses", warehouseRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/bank", bankRoutes);
app.use("/api/accounting", accountingRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/users", userRoutes);
app.use("/api/roles", roleRoutes);

app.use((req, res) => res.status(404).json({ error: "المسار غير موجود" }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "حدث خطأ فى الخادم" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`✅ الخادم يعمل على المنفذ ${PORT}`));
