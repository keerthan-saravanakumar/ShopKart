require("dotenv").config({ quiet: true });

const express = require("express");
const mongoose = require("mongoose");
const connectDatabase = require("./utils/connectDatabase");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const app = express();

const allowed = new Set(
  (process.env.FRONTEND_URL || "http://localhost:5173").split(",").map((url) => url.trim()),
);
if (process.env.VERCEL) {
  for (const domain of [
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
  ]) {
    if (domain) allowed.add("https://" + domain);
  }
  allowed.add("https://shopkart-keerthan.vercel.app");
} else if (process.env.NODE_ENV !== "production") {
  allowed.add("http://127.0.0.1:5173");
  allowed.add("http://localhost:4173");
  allowed.add("http://127.0.0.1:4173");
}
app.disable("x-powered-by");
app.use(cors({ origin: Array.from(allowed), credentials: true }));
app.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (req.headers.origin && !allowed.has(req.headers.origin) && req.method !== "GET") {
    return res.status(403).json({ success: false, message: "Untrusted storefront origin." });
  }
  next();
});
app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());
if (process.env.VERCEL && !process.env.MONGO_URI && process.env.SHOPKART_GUEST_DEMO === "true") {
  app.use(require("./guest"));
} else if (process.env.VERCEL) {
  let connection;
  app.use(async (_req, res, next) => {
    if (!process.env.MONGO_URI || !process.env.JWT_SECRET)
      return res.status(503).json({ message: "Store configuration required." });
    if (mongoose.connection.readyState === 1) return next();
    connection ??= connectDatabase().finally(() => {
      connection = undefined;
    });
    try {
      await connection;
    } catch (error) {
      console.error("MongoDB connection failed", error.name, error.code);
      return res.status(503).json({ message: "Database unavailable. Please try again shortly." });
    }
    next();
  });
}
app.get("/health", async (_req, res) => {
  const connected =
    mongoose.connection.readyState === 1 &&
    (await mongoose.connection.db.command({ ping: 1 }).then(
      () => true,
      () => false,
    ));
  res
    .status(connected ? 200 : 503)
    .json({
      success: connected,
      mode: "database",
      message: connected ? "ShopKart API is running" : "Database unavailable",
    });
});
app.use("/customers", require("./routes/customer.routes"));
app.use("/products", require("./routes/product.routes"));
app.use("/wishlist", require("./routes/wishlist.routes"));
app.use("/cart", require("./routes/cart.routes"));
app.use("/orders", require("./routes/order.routes"));
app.use((req, res) => res.status(404).json({ success: false, message: "Endpoint not found." }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status === 413 ? 413 : error.status === 400 ? 400 : 500;
  if (status === 500) console.error("Request failed", req.method, req.path, error.name);
  res.status(status).json({
    success: false,
    message: status === 500 ? "Service unavailable. Please try again." : "Invalid request body.",
  });
});

async function start() {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) throw new Error("Missing configuration");
  await connectDatabase();
  const port = process.env.PORT || 5000;
  return app.listen(port, () => console.log("ShopKart API listening on port " + port));
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Check MONGO_URI, database access and JWT_SECRET.", error.code || error.name);
    process.exitCode = 1;
  });
}
module.exports = app;
