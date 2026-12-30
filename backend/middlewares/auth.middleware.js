const jwt = require("jsonwebtoken");
const Customer = require("../models/customer.model");

module.exports = async function authMiddleware(req, res, next) {
  const unauthorized = () =>
    res.status(401).json({ success: false, message: "Please sign in to continue." });
  if (!req.cookies.token) return unauthorized();
  let decoded;
  try {
    decoded = jwt.verify(req.cookies.token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    return unauthorized();
  }
  const customer = await Customer.findById(decoded.id);
  if (!customer || (decoded.version || 0) !== (customer.sessionVersion || 0)) return unauthorized();
  req.user = customer;
  next();
};
