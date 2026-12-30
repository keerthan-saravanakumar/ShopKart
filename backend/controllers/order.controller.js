const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Customer = require("../models/customer.model");
const Product = require("../models/product.model");
const Order = require("../models/order.model");

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

function configured() {
  return process.env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") && process.env.RAZORPAY_KEY_SECRET;
}

async function razorpay(path, payload) {
  const credentials = process.env.RAZORPAY_KEY_ID + ":" + process.env.RAZORPAY_KEY_SECRET;
  const response = await fetch("https://api.razorpay.com/v1/" + path, {
    method: payload ? "POST" : "GET",
    headers: {
      Authorization: "Basic " + Buffer.from(credentials).toString("base64"),
      "Content-Type": "application/json",
    },
    body: payload && JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("Payment provider unavailable");
  return response.json();
}

function readAddress(input) {
  const fields = ["fullName", "phone", "addressLine1", "city", "state", "pincode"];
  if (
    fields.some((key) => typeof input?.[key] !== "string" || !input[key].trim() || input[key].length > 200)
  )
    return null;
  const address = Object.fromEntries(fields.map((key) => [key, input[key].trim()]));
  return /^[6-9]\d{9}$/.test(address.phone) && /^[1-9]\d{5}$/.test(address.pincode) ? address : null;
}

async function createPaymentOrder(req, res) {
  const shippingAddress = readAddress(req.body?.shippingAddress);
  if (!shippingAddress) return fail(res, 400, "Check the address, phone number and PIN code.");
  const { cart } = await Customer.findById(req.user._id).populate("cart.product").lean();
  const items = [];
  let amount = 0;
  for (const { product, quantity } of cart) {
    // Removed products are also hidden from the visible cart.
    if (!product) continue;
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > product.stock) {
      return fail(res, 409, "Check the available quantity for " + product.name + ".");
    }
    const { _id, name, price, image } = product;
    amount += Math.round(price * 100) * quantity;
    items.push({ product: _id, name, price, image, quantity });
  }
  if (!items.length) return fail(res, 400, "Your cart is empty.");
  if (!Number.isSafeInteger(amount) || amount < 100) return fail(res, 400, "Invalid order total.");
  const preview = req.body.items;
  if (
    preview !== undefined &&
    (!Array.isArray(preview) ||
      preview.length !== items.length ||
      items.some(
        ({ product, quantity, price }, i) =>
          preview[i]?.id !== String(product) ||
          preview[i].quantity !== quantity ||
          preview[i].price !== price,
      ))
  ) {
    return fail(res, 409, "Your cart or prices changed. Review the latest cart before paying.");
  }
  if (!configured()) return fail(res, 503, "Razorpay test payments are unavailable.");
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid") {
    return fail(res, 503, "Checkout requires a MongoDB replica set.");
  }

  const order = new Order({ user: req.user._id, items, shippingAddress, totalAmount: amount / 100 });
  try {
    const remote = await razorpay("orders", { amount, currency: "INR", receipt: String(order._id) });
    if (!remote.id || remote.currency !== "INR" || remote.amount !== amount)
      throw new Error("Invalid order");
    order.razorpayOrderId = remote.id;
    await order.save();
    res
      .status(201)
      .json({
        success: true,
        shopKartOrderId: order._id,
        razorpayOrderId: remote.id,
        amount,
        currency: "INR",
        key: process.env.RAZORPAY_KEY_ID,
      });
  } catch {
    return fail(res, 502, "Could not start Razorpay checkout. Your cart is still saved.");
  }
}

// Payment verification retries must never deduct inventory or cart quantities twice.
async function finalize(orderId, paymentId) {
  return mongoose.connection.transaction(async (session) => {
    const order = await Order.findById(orderId).session(session);
    if (order.paymentStatus === "PAID") return order;
    const remaining = new Map();
    for (const item of order.items) {
      const id = String(item.product);
      remaining.set(id, (remaining.get(id) || 0) + item.quantity);
    }
    const products = await Product.find({ _id: { $in: [...remaining.keys()] } }).session(session);
    const available =
      products.length === remaining.size &&
      products.every((product) => product.stock >= remaining.get(String(product._id)));
    order.razorpayPaymentId = paymentId;
    order.paymentStatus = "PAID";
    // A test payment can be captured after another customer bought the last unit.
    order.status = available ? "PLACED" : "REVIEW";
    if (available) {
      for (const product of products) {
        product.stock -= remaining.get(String(product._id));
        await product.save({ session, validateModifiedOnly: true });
      }
      const customer = await Customer.findById(order.user).session(session);
      for (const line of customer.cart) {
        const id = String(line.product);
        const count = Math.min(line.quantity, remaining.get(id) || 0);
        line.quantity -= count;
        remaining.set(id, (remaining.get(id) || 0) - count);
      }
      customer.cart = customer.cart.filter((line) => line.quantity > 0);
      await customer.save({ session, validateModifiedOnly: true });
    }
    await order.save({ session });
    return order;
  });
}

async function verifyPayment(req, res) {
  const { shopKartOrderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (
    !mongoose.isObjectIdOrHexString(shopKartOrderId) ||
    typeof razorpay_payment_id !== "string" ||
    !/^pay_[a-zA-Z0-9]+$/.test(razorpay_payment_id) ||
    typeof razorpay_signature !== "string" ||
    !/^[a-f0-9]{64}$/i.test(razorpay_signature)
  ) {
    return fail(res, 400, "Invalid payment details.");
  }
  const order = await Order.findOne({ _id: shopKartOrderId, user: req.user._id });
  if (!order) return fail(res, 404, "Order not found.");
  if (!configured()) return fail(res, 503, "Razorpay test payments are unavailable.");
  if (!order.razorpayOrderId || order.razorpayOrderId !== razorpay_order_id)
    return fail(res, 400, "Payment order mismatch.");
  const expected = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(order.razorpayOrderId + "|" + razorpay_payment_id)
    .digest();
  if (!crypto.timingSafeEqual(expected, Buffer.from(razorpay_signature, "hex")))
    return fail(res, 400, "Invalid payment signature.");
  if (order.paymentStatus === "PAID") {
    if (order.razorpayPaymentId !== razorpay_payment_id) return fail(res, 409, "Payment already recorded.");
    return res.json({ success: true, order });
  }
  return checkCapture(order, res, razorpay_payment_id);
}

async function checkCapture(order, res, paymentId) {
  if (!configured()) return fail(res, 503, "Razorpay test payments are unavailable.");
  try {
    const result = await razorpay("orders/" + encodeURIComponent(order.razorpayOrderId) + "/payments");
    const payment = result.items.find(
      (item) =>
        item.status === "captured" &&
        item.order_id === order.razorpayOrderId &&
        item.amount === Math.round(order.totalAmount * 100) &&
        item.currency === "INR" &&
        item.id &&
        (!paymentId || item.id === paymentId),
    );
    if (!payment)
      return fail(res, 409, "Payment is still unconfirmed. Check again in My orders before paying again.");
    const saved = await finalize(order._id, payment.id);
    res.json({ success: true, order: saved });
  } catch {
    return fail(res, 502, "Could not confirm payment. Check My orders before paying again.");
  }
}

async function getOrders(req, res) {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json({ success: true, orders });
}

async function getOrderById(req, res) {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return fail(res, 400, "Invalid order ID.");
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) return fail(res, 404, "Order not found.");
  if (req.method === "POST" && order.paymentStatus === "PENDING") return checkCapture(order, res);
  res.json({ success: true, order });
}

module.exports = { createPaymentOrder, verifyPayment, getOrders, getOrderById };
