const mongoose = require("mongoose");
const Customer = require("../models/customer.model");
const Product = require("../models/product.model");

async function getCart(req, res) {
  const customer = await Customer.findById(req.user._id)
    .select("cart")
    .populate("cart.product", "name price category image stock")
    .lean();
  const cart = customer.cart.filter((item) => item.product);
  res.json({ success: true, cart });
}

async function mutateCart(req, res) {
  const product = req.params.productId;
  const _id = req.user._id;
  if (!mongoose.isObjectIdOrHexString(product)) {
    return res.status(400).json({ success: false, message: "Invalid product ID." });
  }
  if (req.method === "DELETE") {
    const result = await Customer.updateOne(
      { _id, "cart.product": product },
      { $pull: { cart: { product } } },
    );
    if (!result.matchedCount)
      return res.status(404).json({ success: false, message: "Item already removed." });
    return getCart(req, res);
  }

  const item = await Product.findById(product).select("stock");
  if (!item) return res.status(404).json({ success: false, message: "Product no longer available." });
  const quantity = req.method === "PATCH" ? req.body?.quantity : 1;
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > item.stock) {
    return res
      .status(400)
      .json({
        success: false,
        message: item.stock ? "Choose a whole quantity between 1 and " + item.stock + "." : "Out of stock.",
      });
  }
  if (req.method === "PATCH") {
    const result = await Customer.updateOne(
      { _id, "cart.product": product },
      { $set: { "cart.$.quantity": quantity } },
    );
    if (!result.matchedCount)
      return res.status(404).json({ success: false, message: "Item no longer in cart." });
  } else {
    // A conditional insert keeps simultaneous adds from creating duplicate rows.
    const inserted = await Customer.updateOne(
      { _id, "cart.product": { $ne: product } },
      { $push: { cart: { product, quantity } } },
    );
    if (!inserted.matchedCount) {
      const incremented = await Customer.updateOne(
        {
          _id,
          cart: { $elemMatch: { product, quantity: { $lt: item.stock } } },
        },
        { $inc: { "cart.$.quantity": 1 } },
      );
      if (!incremented.matchedCount)
        return res
          .status(400)
          .json({ success: false, message: "Only " + item.stock + " available. Review your cart." });
    }
  }
  return getCart(req, res);
}

module.exports = {
  getCart,
  addToCart: mutateCart,
  updateCartQuantity: mutateCart,
  removeFromCart: mutateCart,
};
