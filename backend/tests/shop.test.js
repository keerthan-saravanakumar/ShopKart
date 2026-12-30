const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const { once } = require("node:events");

// Never contact the configured payment account or use the application database.
process.env.NODE_ENV = "test";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.JWT_SECRET = crypto.randomUUID();
process.env.PRODUCT_WRITE_KEY = crypto.randomUUID();
process.env.RAZORPAY_KEY_ID = "rzp_test_example";
process.env.RAZORPAY_KEY_SECRET = crypto.randomUUID();

const app = require("../index");
const Product = require("../models/product.model");
const Customer = require("../models/customer.model");
const Order = require("../models/order.model");
const nativeFetch = global.fetch;
let server, base;
const payments = new Map();
const shippingAddress = {
  fullName: "Test User",
  phone: "9876543210",
  addressLine1: "1 Example Road",
  city: "Chennai",
  state: "Tamil Nadu",
  pincode: "600001",
};

before(async () => {
  const name = "shopkart_test_" + crypto.randomBytes(8).toString("hex");
  await mongoose.connect("mongodb://127.0.0.1:27028/" + name + "?directConnection=true", {
    serverSelectionTimeoutMS: 4000,
  });
  await Promise.all([Product.init(), Customer.init(), Order.init()]);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port;
  global.fetch = async (url, options) => {
    assert.ok(url.startsWith("https://api.razorpay.com/v1/orders"));
    if (options.method === "POST") {
      const { amount, currency } = JSON.parse(options.body);
      const id = "order_" + crypto.randomBytes(8).toString("hex");
      payments.set(id, []);
      return Response.json({ id, currency, amount });
    }
    return Response.json({ items: payments.get(url.split("/").at(-2)) });
  };
});
after(async () => {
  global.fetch = nativeFetch;
  server?.close();
  if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

async function request(path, status = 200, cookie = "", method = "GET", body, extra = {}) {
  const res = await nativeFetch(base + path, {
    method,
    headers: { cookie, "Content-Type": "application/json", ...extra },
    body: body && JSON.stringify(body),
  });
  const result = await res.json();
  assert.equal(res.status, status, method + " " + path + " " + JSON.stringify(result));
  return { ...result, cookie: res.headers.get("set-cookie") };
}
const user = (name) => ({
  fullName: "Test User",
  email: name + "@example.test",
  phone: "9876543210",
  password: "sampleTest123",
});
async function account(name) {
  const values = user(name);
  await request("/customers/register", 201, "", "POST", values);
  return (await request("/customers/login", 200, "", "POST", values)).cookie.split(";")[0];
}
function product(stock = 4) {
  return Product.create({
    name: "Lamp",
    description: "test",
    image: "/media/lamp.webp",
    price: 100.15,
    stock,
    category: "Home",
  });
}
async function checkout(cookie, id) {
  await request("/cart/" + id, 200, cookie, "POST");
  return request("/orders/create-payment-order", 201, cookie, "POST", { shippingAddress });
}
function capture(order) {
  const id = "pay_" + crypto.randomBytes(6).toString("hex");
  payments
    .get(order.razorpayOrderId)
    .push({
      id,
      order_id: order.razorpayOrderId,
      amount: order.amount,
      currency: "INR",
      status: "captured",
    });
  return {
    shopKartOrderId: order.shopKartOrderId,
    razorpay_order_id: order.razorpayOrderId,
    razorpay_payment_id: id,
    razorpay_signature: crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(order.razorpayOrderId + "|" + id)
      .digest("hex"),
  };
}

test("health reports database mode after a successful MongoDB ping", async () => {
  const health = await request("/health");
  assert.equal(health.success, true);
  assert.equal(health.mode, "database");
});

test("protected routes, invalid credentials, duplicate accounts, password rotation and logout", async () => {
  await request("/customers/me", 401);
  await request("/orders", 401);
  await request("/customers/register", 400, "", "POST", { ...user("bad"), phone: "12345" });
  await request("/customers/login", 401, "", "POST", { email: { $ne: null }, password: "fake" });
  await request("/customers/login", 403, "", "POST", user("auth"), { origin: "https://other.invalid" });
  const cookie = await account("auth");
  await request("/customers/register", 409, "", "POST", user("AUTH"));
  const profile = await request("/customers/me", 200, cookie);
  assert.equal(profile.email, user("auth").email);
  assert.equal(profile.password, undefined);
  await request("/customers/change-password", 401, cookie, "PATCH", {
    oldPassword: "bad",
    newPassword: "Test4567",
  });
  const updated = await request("/customers/change-password", 200, cookie, "PATCH", {
    oldPassword: user("auth").password,
    newPassword: "Test4567",
  });
  assert.match(updated.cookie, /HttpOnly/);
  await request("/customers/me", 401, cookie);
  await request("/customers/login", 401, "", "POST", user("auth"));
  const fresh = updated.cookie.split(";")[0];
  await request("/customers/me", 200, fresh);
  const logout = await request("/customers/logout", 200, fresh, "POST");
  assert.match(logout.cookie, /token=;/);
});

test("catalogue enforces write access, validates money, handles literal characters, filters and sorts", async () => {
  const item = {
    name: "Camera (v.1)",
    description: "test",
    image: "/media/camera.webp",
    category: "Studio",
    price: 1999,
    stock: 5,
  };
  const key = { "X-Product-Key": process.env.PRODUCT_WRITE_KEY };
  await request("/products", 403, "", "POST", item);
  await request("/products", 400, "", "POST", { ...item, price: 2.999 }, key);
  await request("/products", 400, "", "POST", { ...item, stock: 1.5 }, key);
  const added = await request("/products", 201, "", "POST", item, key);
  await request("/products", 201, "", "POST", { ...item, price: 1700, stock: 0 }, key);
  assert.equal((await request("/products?search=%28V.1&available=1")).count, 1);
  assert.equal((await request("/products?search=.*")).count, 0);
  const result = await request("/products?category=Studio&sort=price_asc");
  assert.deepEqual(
    result.products.map((p) => p.price),
    [1700, 1999],
  );
  await request("/products/" + added.product._id);
  await request("/products/not-a-valid-id", 400);
});

test("wishlist saves once even on concurrent requests, persists and removes", async () => {
  const cookie = await account("saved");
  const item = await product();
  const path = "/wishlist/" + item._id;
  const responses = await Promise.all(
    [1, 2].map(() => nativeFetch(base + path, { headers: { cookie }, method: "POST" })),
  );
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await request("/wishlist", 200, cookie)).wishlist.length, 1);
  await request(path, 200, cookie, "DELETE");
  await request(path, 404, cookie, "DELETE");
  assert.equal((await request("/wishlist", 200, cookie)).count, 0);
});

test("concurrent adds respect inventory, reject fractions and maintain one row", async () => {
  const cookie = await account("cart");
  const item = await product(3);
  const path = "/cart/" + item._id;
  const results = await Promise.all(
    Array.from({ length: 6 }, () => nativeFetch(base + path, { headers: { cookie }, method: "POST" })),
  );
  assert.equal(results.filter((r) => r.ok).length, 3);
  const { cart } = await request("/cart", 200, cookie);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 3);
  for (const quantity of [0, 1.5, 4, "2", null]) await request(path, 400, cookie, "PATCH", { quantity });
  assert.equal((await request(path, 200, cookie, "PATCH", { quantity: 2 })).cart[0].quantity, 2);
  await request(path, 200, cookie, "DELETE");
  await request(path, 404, cookie, "PATCH", { quantity: 1 });
  await request("/orders/create-payment-order", 400, cookie, "POST", { shippingAddress });
});

test("checkout refuses stale cart prices, incomplete addresses and insufficient stock", async () => {
  const cookie = await account("invalid");
  const item = await product();
  await request("/cart/" + item._id, 200, cookie, "POST");
  const path = "/orders/create-payment-order";
  await request(path, 400, cookie, "POST", { shippingAddress: { ...shippingAddress, pincode: "000000" } });
  await request(path, 409, cookie, "POST", {
    shippingAddress,
    items: [{ id: String(item._id), quantity: 1, price: 1 }],
  });
  await Product.updateOne({ _id: item._id }, { stock: 0 });
  await request(path, 409, cookie, "POST", { shippingAddress });
});

test("verification rejects foreign orders, bad signatures, wrong totals and pending payments", async () => {
  const cookie = await account("owner");
  const outsider = await account("other");
  const item = await product();
  const order = await checkout(cookie, item._id);
  assert.equal(order.amount, 10015);
  const path = "/orders/" + order.shopKartOrderId;
  await request(path, 404, outsider);
  await request(path + "/check-payment", 404, outsider, "POST");
  await request(path + "/check-payment", 409, cookie, "POST");
  const payload = capture(order);
  const verify = "/orders/verify-payment";
  await request(verify, 404, outsider, "POST", payload);
  await request(verify, 400, cookie, "POST", { ...payload, razorpay_signature: "0".repeat(64) });
  payments.get(order.razorpayOrderId)[0].amount = 1;
  await request(verify, 409, cookie, "POST", payload);
  assert.equal((await request(path, 200, cookie)).order.paymentStatus, "PENDING");
  assert.equal((await request("/cart", 200, cookie)).cart.length, 1);
  assert.equal((await Product.findById(item._id)).stock, 4);
});

test("concurrent verification deducts stock once and preserves items added after checkout", async () => {
  const cookie = await account("pay");
  const first = await product();
  const second = await product();
  const order = await checkout(cookie, first._id);
  await request("/cart/" + second._id, 200, cookie, "POST");
  await request("/cart/" + first._id, 200, cookie, "POST");
  const payload = capture(order);
  const verify = () => request("/orders/verify-payment", 200, cookie, "POST", payload);
  const results = await Promise.all([verify(), verify()]);
  assert.ok(results.every((result) => result.order.status === "PLACED"));
  await verify();
  assert.equal((await Product.findById(first._id)).stock, 3);
  assert.deepEqual(
    (await request("/cart", 200, cookie)).cart.map((line) => line.quantity),
    [1, 1],
  );
  const { orders } = await request("/orders", 200, cookie);
  assert.equal(orders[0].paymentStatus, "PAID");
  assert.equal(orders[0].totalAmount, 100.15);
});

test("recovery after missed callback handles competing buyers for the last unit", async () => {
  const item = await product(1);
  const customers = await Promise.all([account("last1"), account("last2")]);
  const orders = await Promise.all(customers.map((cookie) => checkout(cookie, item._id)));
  orders.forEach(capture);
  const check = (i) =>
    request("/orders/" + orders[i].shopKartOrderId + "/check-payment", 200, customers[i], "POST");
  const results = await Promise.all([check(0), check(1)]);
  assert.deepEqual(results.map((r) => r.order.status).sort(), ["PLACED", "REVIEW"]);
  for (let i = 0; i < 2; i++) {
    assert.equal((await check(i)).order.status, results[i].order.status);
    const { cart } = await request("/cart", 200, customers[i]);
    assert.equal(cart.length, results[i].order.status === "PLACED" ? 0 : 1);
  }
  assert.equal((await Product.findById(item._id)).stock, 0);
});
