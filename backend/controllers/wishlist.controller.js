const mongoose = require("mongoose");
const Customer = require("../models/customer.model");
const Product = require("../models/product.model");

async function getWishlist(req, res) {
  await req.user.populate("wishlist", "name price category image stock");
  const wishlist = req.user.wishlist.filter(Boolean);
  res.json({ success: true, count: wishlist.length, wishlist });
}

async function addToWishlist(req, res) {
  const id = req.params.productId;
  if (!mongoose.isObjectIdOrHexString(id))
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  if (!(await Product.exists({ _id: id })))
    return res.status(404).json({ success: false, message: "Product not found." });
  const result = await Customer.updateOne(
    { _id: req.user._id },
    { $addToSet: { wishlist: id } },
    { timestamps: false },
  );
  if (!result.modifiedCount) return res.status(409).json({ success: false, message: "Already saved." });
  res.json({ success: true, message: "Product saved." });
}

async function removeFromWishlist(req, res) {
  const id = req.params.productId;
  if (!mongoose.isObjectIdOrHexString(id))
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  const result = await Customer.updateOne({ _id: req.user._id, wishlist: id }, { $pull: { wishlist: id } });
  if (!result.matchedCount)
    return res.status(404).json({ success: false, message: "Product is not in your wishlist." });
  res.json({ success: true, message: "Product removed." });
}

module.exports = { getWishlist, addToWishlist, removeFromWishlist };
