const mongoose = require("mongoose");
const dns = require("node:dns");

// Some local networks block SRV lookups through the system resolver.
// Override only in a standalone development process that explicitly opts in.
module.exports = function connectDatabase() {
  const { MONGO_URI, MONGO_DNS_SERVERS, VERCEL } = process.env;
  if (!MONGO_URI) throw new Error("Missing MONGO_URI");
  if (!VERCEL && MONGO_URI.startsWith("mongodb+srv://") && MONGO_DNS_SERVERS) {
    dns.setServers(MONGO_DNS_SERVERS.split(",").map((server) => server.trim()));
  }
  return mongoose.connect(MONGO_URI, {
    serverSelectionTimeoutMS: 10000,
    ...(VERCEL ? { maxPoolSize: 5 } : {}),
  });
};
