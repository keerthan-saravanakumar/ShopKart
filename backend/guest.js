// The hosted demo can run without database credentials. Cookies hold only sample
// item IDs and counts. No customer, payment or order data is accepted in this mode.
const router = require("express").Router();
const { catalog } = require("./scripts/seed");
const products = catalog.map(([slug, name, category, price, stock, description]) => ({
  _id: slug,
  name,
  category,
  price,
  stock,
  description,
  image: "/media/" + slug + ".webp",
}));
const categories = [...new Set(products.map((item) => item.category))].sort();
const guest = { _id: "preview", fullName: "Guest", preview: true };

router.get("/health", (_, res) => res.json({ success: true, mode: "guest" }));
router.get("/customers/me", (_, res) => res.json(guest));
router.get("/products", (req, res) => {
  const { category, search = "", available, sort } = req.query;
  const query = String(search).trim().toLowerCase();
  const results = products.filter(
    (p) =>
      (!category || p.category === category) &&
      (available !== "1" || p.stock > 0) &&
      [p.name, p.category].some((v) => v.toLowerCase().includes(query)),
  );
  if (sort === "price_asc" || sort === "price_desc")
    results.sort((a, b) => (a.price - b.price) * (sort === "price_desc" ? -1 : 1));
  res.json({ products: results, count: results.length, categories });
});
router.get("/products/:id", (req, res) => {
  const product = products.find((item) => item._id === req.params.id);
  if (!product) return res.status(404).json({ message: "Product not found." });
  res.json({ product });
});

function basket(req, res) {
  const saved = req.path.startsWith("/wishlist");
  const key = saved ? "guest_saved" : "guest_cart";
  const counts = new Map();
  let values;
  try {
    values = JSON.parse(req.cookies[key] || "{}");
  } catch {
    values = {};
  }
  for (const item of products) {
    const n = values?.[item._id];
    if (Number.isInteger(n) && n > 0 && n <= (saved ? 1 : item.stock)) counts.set(item._id, n);
  }
  if (req.method !== "GET") {
    const id = req.params.id;
    const item = products.find((p) => p._id === id);
    if (!item) return res.status(404).json({ message: "Product not found." });
    if (req.method === "DELETE") counts.delete(id);
    else {
      const quantity = saved ? 1 : req.method === "PATCH" ? req.body?.quantity : (counts.get(id) || 0) + 1;
      if (!Number.isInteger(quantity) || quantity < 1 || (!saved && quantity > item.stock))
        return res.status(400).json({ message: "Check available stock." });
      counts.set(id, quantity);
    }
    res.cookie(key, JSON.stringify(Object.fromEntries(counts)), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      maxAge: 86400000,
    });
  }
  const items = products.filter((p) => counts.has(p._id));
  return res.json(
    saved
      ? { wishlist: items }
      : { cart: items.map((product) => ({ product, quantity: counts.get(product._id) })) },
  );
}
router.get(["/wishlist", "/cart"], basket);
router.post(["/wishlist/:id", "/cart/:id"], basket);
router.delete(["/wishlist/:id", "/cart/:id"], basket);
router.patch("/cart/:id", basket);
router.use((req, res) =>
  res.status(503).json({ message: "Accounts and payments are unavailable in the guest demo." }),
);
module.exports = router;
