const mongoose = require("mongoose");
const Product = require("../models/product.model");

const catalog = [
  [
    "headphones",
    "Aural Wave Wireless Headphones",
    "Audio",
    2499,
    14,
    "Over-ear headphones in burnt orange with cushioned ear cups, an adjustable band and Bluetooth connectivity. Includes a USB-C charging cable.",
  ],
  [
    "sneakers",
    "Stride Court Low Sneakers",
    "Fashion",
    1899,
    7,
    "Cream low-top sneakers with dark green panels, a padded collar and a gum sole. This pair is UK size 8.",
  ],
  [
    "watch",
    "Pulse Active Smartwatch",
    "Electronics",
    3299,
    3,
    "Track everyday activity on a bright colour display. Includes an adjustable black strap and magnetic charger.",
  ],
  [
    "backpack",
    "Trail Canvas Backpack, 22 L",
    "Bags",
    1499,
    12,
    "A sand-coloured canvas backpack with a flap closure, two front pockets and a padded sleeve for laptops up to 14 inches.",
  ],
  [
    "speaker",
    "Echo Mini Bluetooth Speaker",
    "Audio",
    1299,
    8,
    "Compact wireless speaker with a woven teal cover and simple playback controls. Charges over USB-C.",
  ],
  [
    "laptop",
    "Nova Air 14-inch Laptop",
    "Electronics",
    49990,
    4,
    "Silver 14-inch notebook with a full HD screen, 16 GB memory and 512 GB SSD. Includes a USB-C power adapter.",
  ],
  [
    "flask",
    "Mint Insulated Bottle, 750 ml",
    "Home & Kitchen",
    699,
    20,
    "Double-wall stainless steel bottle with a screw cap and a matte mint finish. Hand wash with mild soap.",
  ],
  [
    "earbuds",
    "Aural Buds Wireless Earphones",
    "Audio",
    999,
    11,
    "In-ear Bluetooth earphones with a pocket-sized charging case, touch controls and three sizes of silicone tips.",
  ],
  [
    "lamp",
    "Pivot Adjustable Desk Lamp",
    "Home & Kitchen",
    1199,
    5,
    "Angle the metal arm and shade to direct light across your desk. Weighted base and inline switch. Bulb sold separately.",
  ],
  [
    "polo",
    "Classic Cotton Polo, Navy",
    "Fashion",
    799,
    9,
    "Regular fit cotton piqué polo with a ribbed collar and two-button placket. Size M. Machine wash cold.",
  ],
  [
    "notebooks",
    "A5 Hardcover Notebooks, Set of 3",
    "Stationery",
    449,
    16,
    "Three ruled notebooks in sage, cream and tan. Each has 160 pages and a hardbound cover.",
  ],
  [
    "camera",
    "Vista Mirrorless Camera Kit",
    "Electronics",
    43990,
    0,
    "Compact 24 MP mirrorless camera with an interchangeable 16–50 mm zoom lens. Battery, charger and strap included.",
  ],
  [
    "pan",
    "Stone Nonstick Frying Pan, 24 cm",
    "Home & Kitchen",
    899,
    6,
    "Deep-sided frying pan with a wood-effect handle and nonstick interior. Suitable for induction and gas cooktops.",
  ],
  [
    "wallet",
    "Tan Leather Bifold Wallet",
    "Bags",
    749,
    10,
    "Slim leather wallet with six card slots, a full-width note pocket and contrast stitching.",
  ],
  [
    "mat",
    "Flow Yoga Mat, 6 mm",
    "Sports",
    649,
    8,
    "Textured blue exercise mat with 6 mm cushioning. Measures 183 by 61 cm and rolls up for storage.",
  ],
  [
    "keyboard",
    "Type 68 Mechanical Keyboard",
    "Electronics",
    2799,
    2,
    "Compact wired keyboard with tactile switches, two-tone keycaps and a detachable USB-C cable.",
  ],
];

async function seed() {
  for (const [slug, name, category, price, stock, description] of catalog) {
    const image = "/media/" + slug + ".webp";
    await Product.updateOne(
      { image },
      { $setOnInsert: { name, category, price, stock, image, description } },
      { upsert: true },
    );
  }
}

if (require.main === module) {
  require("dotenv").config({ quiet: true });
  mongoose
    .connect(process.env.MONGO_URI)
    .then(seed)
    .then(() => console.log("Sample products ready."))
    .catch((error) => {
      console.error("Seeding failed:", error.name);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}
module.exports = seed;
module.exports.catalog = catalog;
