require("dotenv").config();
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");

const { authenticate } = require("./middleware/auth");
const { errorHandler, notFound } = require("./middleware/errorHandler");

const authRoutes = require("./routes/auth.routes");
const { usersRouter } = require("./routes/auth.routes");
const itemsRoutes = require("./routes/items.routes");
const stockRoutes = require("./routes/stock.routes");
const borrowRoutes = require("./routes/borrow.routes");
const dashboardRoutes = require("./routes/dashboard.routes");

const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim());

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: "5mb" }));
app.use(morgan("dev"));
app.use(authenticate);

app.get("/", (_req, res) => {
  res.json({ name: "KIR EROBO Inventaris API", status: "ok" });
});
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

app.use("/api/auth", authRoutes);
app.use("/api/users", usersRouter);
app.use("/api/items", itemsRoutes);
app.use("/api/stock", stockRoutes);
app.use("/api/borrow", borrowRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Inventaris API berjalan di http://localhost:${PORT}`);
});
