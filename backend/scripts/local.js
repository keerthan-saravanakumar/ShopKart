// Start a private single-node replica set for local checkout and development.
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "../.env.local"), quiet: true });
const app = require("../index");
const seed = require("./seed");

const directory = path.join(__dirname, "../.local");
fs.mkdirSync(directory, { recursive: true });
const port = 27028;
const uri = "mongodb://127.0.0.1:" + port + "/shopkart?directConnection=true";
const mongo = spawn(
  process.env.MONGOD_BINARY || "mongod",
  [
    "--dbpath",
    directory,
    "--port",
    String(port),
    "--bind_ip",
    "127.0.0.1",
    "--replSet",
    "shopkart",
    "--logpath",
    path.join(directory, "mongodb.log"),
    "--logappend",
  ],
  { windowsHide: true },
);
let server;
mongo.on("error", () => {
  console.error("Install MongoDB or set MONGOD_BINARY to your mongod executable.");
  process.exitCode = 1;
});
mongo.on("exit", () => {
  server?.close();
  mongoose.disconnect();
});

async function start() {
  if (!process.env.JWT_SECRET) process.env.JWT_SECRET = randomBytes(32).toString("hex");
  const admin = new mongoose.mongo.MongoClient(uri, { serverSelectionTimeoutMS: 12000 });
  try {
    await admin.connect();
    const db = admin.db("admin");
    const info = await db.command({ serverStatus: 1 });
    if (info.pid !== mongo.pid) throw new Error("Port 27028 already in use");
    const hello = await db.command({ hello: 1 });
    if (!hello.setName) {
      await db.command({
        replSetInitiate: { _id: "shopkart", members: [{ _id: 0, host: "127.0.0.1:" + port }] },
      });
    }
    for (let attempt = 0; attempt < 50; attempt++) {
      if ((await db.command({ hello: 1 })).isWritablePrimary) break;
      await delay(250);
    }
  } finally {
    await admin.close();
  }
  await mongoose.connect(uri);
  await seed();
  server = app.listen(process.env.PORT || 5000, "127.0.0.1", () => console.log("ShopKart local API ready"));
  server.on("error", stop);
}
function stop(error) {
  if (error) {
    console.error("Local startup failed:", error.message);
    process.exitCode = 1;
  }
  server?.close();
  mongoose.disconnect();
  mongo.kill();
}
process.once("SIGINT", () => stop());
process.once("SIGTERM", () => stop());
start().catch(stop);
