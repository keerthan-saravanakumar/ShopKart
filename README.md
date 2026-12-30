# ShopKart

[**Open the live storefront**](https://shopkart-keerthan.vercel.app/) · [Mobile preview](docs/mobile.png) · [Integration tests](backend/tests/shop.test.js)

ShopKart is a MERN e-commerce project built for a university lab. It covers product discovery, customer accounts, persistent carts, wishlists, inventory and Razorpay test orders.

**The live site runs in guest mode.** Browse 16 products, search and filter the catalogue, open a product, save favourites and edit your cart. The demo keeps item IDs and quantities in browser cookies for 24 hours. Accounts, order history and payment are disabled on this deployment because the hosted MongoDB cluster is unavailable.

**The full application** runs with MongoDB using the setup below. Each customer has a private wishlist, cart and order history. Checkout requires Razorpay test keys.

![ShopKart desktop storefront with audio promotion and the first five products](docs/storefront.png)

## Run locally

Use Node.js 22.12+ and MongoDB Community Server 7 or later. The local command needs the `mongod` executable. If it is outside your PATH, put `MONGOD_BINARY=the_absolute_path_to_mongod` in `backend/.env.local`.

Clone the project and run the API in one terminal.

```sh
git clone https://github.com/keerthan-saravanakumar/ShopKart.git
cd ShopKart
npm ci --prefix backend
npm run local --prefix backend
```

Start the storefront in a second terminal.

```sh
npm ci --prefix frontend
npm run dev --prefix frontend
```

Open [ShopKart](http://localhost:5173/products). The Vite development server and preview server proxy `/api` to port 5000. The [health endpoint](http://127.0.0.1:5000/health) reports database connectivity.

- Local mode starts a single-node MongoDB replica set on loopback port 27028 and stores its files in `backend/.local`. The command ignores `MONGO_URI`. It adds missing sample products without resetting stock or overwriting customers on restart.
- Registration, search, cart and wishlist work without Razorpay. For payment, provide test keys in `backend/.env` and enable automatic capture on the test account. Use dummy customer and address data.
- Local mode generates a session secret when none is configured. Set a private `JWT_SECRET` to keep sessions valid across restarts. Stop local services with Ctrl+C.

## Try the full shopping flow locally

1. Search for **Aural**, open a product and return to the filtered list. Save a product while signed out, create an account and sign in. The wishlist should include that product.
2. Add an item from the wishlist and change its quantity. The header count and subtotal update after the server accepts each change. The demo camera is unavailable, and the keyboard starts with two units.
3. Enter a delivery address and pay in **Razorpay test mode**. If the checkout window closes before confirmation, open the pending order and select **Check payment status** before trying to pay again.
4. On the account page, change your password or sign out. Changing a password ends earlier sessions on other devices.

## Implementation

- **Storefront** uses React, React Router, Context, Axios and plain CSS with Vite. Search, category, availability and sort preferences live in the URL. The catalogue cancels superseded requests. Fonts, the K bag mark and the demo photography are served locally.
- **API** uses Express and Mongoose. Passwords are hashed with bcrypt. A signed JWT in an HttpOnly cookie identifies the customer. Protected order queries include the customer's ID.
- **Cart and wishlist** use conditional MongoDB updates to prevent concurrent additions from creating duplicate lines. The server checks available units on quantity changes and again before checkout.
- **Orders** store product and shipping snapshots. The server calculates totals in paise from database prices and checks the cart shown at checkout. It verifies the payment signature and confirms capture, amount, order ID and currency through Razorpay.
- **Inventory** changes in the same MongoDB transaction as the paid order and cart update. Replaying payment confirmation has no additional effect. Items added after checkout stay in the cart. If another buyer took the last unit, the paid order goes to `REVIEW` and inventory stays unchanged.

This project supports test payments only. Stock is checked at confirmation and is never reserved during checkout. Pending payments require a customer status check if the browser misses the callback. Manual review, refunds, shipping and fulfillment are outside the demo.

## Testing

Keep the local API running and use a separate terminal.

```sh
npm test --prefix backend
npm run build --prefix frontend
```

The Node test runner creates a uniquely named temporary database on the local replica set and removes it afterward. Tests use real Express routes, cookies and MongoDB transactions. A simulated Razorpay provider covers invalid signatures, payment retries and two buyers competing for the last unit. These tests never use the hosted database or send requests to a payment account.

## Configure an existing database

Copy [backend/.env.example](backend/.env.example) to `backend/.env` and supply your own values. Keep both environment files private.

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string. Checkout needs a replica set or sharded cluster. |
| `JWT_SECRET` | Long random session secret |
| `PORT` | API port, default 5000 |
| `FRONTEND_URL` | Comma-separated list of trusted storefront origins |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay test credentials. The secret stays on the server. |
| `PRODUCT_WRITE_KEY` | Send as `X-Product-Key` when creating products. Production disables product creation if unset. |
| `VITE_API_URL` | Optional frontend override for the default `/api` path |

Run `npm start --prefix backend` for the configured database. To add the 16 sample products to that database, explicitly run `npm run seed --prefix backend`. The seed command writes to `MONGO_URI`.

## Deploy to Vercel

Use the repository root and the **Other** framework preset. [vercel.json](vercel.json) installs both sets of dependencies, builds the Vite storefront and sends requests under `/api` to the [Express function](api/store.js). Product and order links work on direct navigation.

1. Run `vercel link` and select the intended project. The frontend uses the same origin as the API.
2. Without `MONGO_URI`, the Vercel function serves the [guest catalogue](backend/guest.js). It does not accept account, address or payment data.
3. For full mode, configure a reachable MongoDB replica set with a dedicated ShopKart database. Set `MONGO_URI`, `JWT_SECRET`, `FRONTEND_URL` and the two Razorpay test variables in Vercel. Seed the intended database once if needed. A configured but unreachable database produces an error to avoid silently switching customers to guest carts.
4. Run `vercel deploy --prod` after changing the code or environment. Check [API health](https://shopkart-keerthan.vercel.app/api/health) and test the catalogue and cart in a fresh browser session.

The current release was deployed through the Vercel CLI. Automatic GitHub deployments are not connected.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/customers/register` | Register a customer |
| POST | `/customers/login` | Login and set HttpOnly cookie |
| GET | `/customers/me` | Current customer profile |
| PATCH | `/customers/change-password` | Change password and invalidate existing sessions |
| POST | `/customers/logout` | Clear login cookie |
| POST | `/products` | Create a product with write access |
| GET | `/products` | List/search/filter products |
| GET | `/products/:id` | Product details |
| POST | `/wishlist/:productId` | Add to wishlist |
| GET | `/wishlist` | Current customer's wishlist |
| DELETE | `/wishlist/:productId` | Remove from wishlist |
| POST | `/cart/:productId` | Add/increment cart item |
| GET | `/cart` | Current customer's cart |
| PATCH | `/cart/:productId` | Set item quantity |
| DELETE | `/cart/:productId` | Remove cart item |
| POST | `/orders/create-payment-order` | Validate cart and create Razorpay order |
| POST | `/orders/verify-payment` | Verify payment signature and place order |
| POST | `/orders/:id/check-payment` | Recover a pending payment from Razorpay |
| GET | `/orders` | Current customer's order history |
| GET | `/orders/:id` | Current customer's order details |

Catalogue query parameters include `search`, `category`, `available=1` and `sort=price_asc` or `sort=price_desc`. Cart updates take an integer `quantity`. See the [test requests](backend/tests/shop.test.js) for payload examples.
