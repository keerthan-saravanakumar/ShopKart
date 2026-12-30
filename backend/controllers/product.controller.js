const mongoose = require("mongoose");
const Product = require("../models/product.model");

async function createProduct(req, res) {
  const key = process.env.PRODUCT_WRITE_KEY;
  if (
    (key && req.get("X-Product-Key") !== key) ||
    (!key && (process.env.VERCEL || process.env.NODE_ENV === "production"))
  ) {
    return res.status(403).json({ success: false, message: "Product write access required." });
  }
  const { name, description, price, category, image, stock } = req.body || {};
  const validText = (value, max) => typeof value === "string" && value.trim() && value.length <= max;
  if (
    !validText(name, 180) ||
    !validText(description, 4000) ||
    !validText(category, 64) ||
    !validText(image, 2048) ||
    !/^(https?:\/\/|\/(?!\/))/i.test(image)
  ) {
    return res
      .status(400)
      .json({ success: false, message: "Enter a name, description, category and image URL." });
  }
  if (
    !Number.isFinite(price) ||
    price < 1 ||
    price > 99999999 ||
    Number(price.toFixed(2)) !== price ||
    !Number.isSafeInteger(stock) ||
    stock < 0
  ) {
    return res
      .status(400)
      .json({ success: false, message: "Use a price in rupees (minimum ₹1) and whole units of stock." });
  }
  const product = await Product.create({ name, description, price, category, image, stock });
  res.status(201).json({ success: true, product });
}

async function getAllProducts(req, res) {
  const { search = "", category = "", sort = "", available } = req.query;
  if ([search, category, sort].some((value) => typeof value !== "string" || value.length > 180)) {
    return res.status(400).json({ success: false, message: "Invalid product filters." });
  }
  const filter = {};
  if (search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(escaped, "i");
    filter.$or = [{ name: pattern }, { category: pattern }];
  }
  if (category) filter.category = category;
  if (available === "1") filter.stock = { $gt: 0 };
  const order =
    sort === "price_asc"
      ? { price: 1, _id: 1 }
      : sort === "price_desc"
        ? { price: -1, _id: 1 }
        : { _id: 1 };
  const [products, categories] = await Promise.all([
    Product.find(filter).select("name price category image stock").sort(order).lean(),
    Product.distinct("category"),
  ]);
  res.json({ success: true, count: products.length, products, categories: categories.sort() });
}

async function getProductById(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id))
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  const product = await Product.findById(req.params.id).lean();
  if (!product) return res.status(404).json({ success: false, message: "Product not found." });
  res.json({ success: true, product });
}

module.exports = { createProduct, getAllProducts, getProductById };
