const jwt = require("jsonwebtoken");

const generateToken = (customerId, version = 0) => {
  return jwt.sign({ id: customerId, version }, process.env.JWT_SECRET, { expiresIn: "1d" });
};

module.exports = generateToken;
