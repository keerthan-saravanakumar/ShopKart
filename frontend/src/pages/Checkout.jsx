import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import api, { errorText } from "../services/api";
import { Icon, LoadState, Empty, money } from "../components/UI";
import { Summary } from "./Cart";

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = setTimeout(fail, 15000);
    function fail() {
      clearTimeout(timeout);
      script.remove();
      reject(new Error("Couldn’t load Razorpay. Check your connection and try again."));
    }
    script.onload = () => {
      clearTimeout(timeout);
      if (window.Razorpay) resolve();
      else fail();
    };
    script.onerror = fail;
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    document.head.appendChild(script);
  });
}

export default function Checkout() {
  const { customer, cart, saved, cartItems, subtotal } = useCart();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [changed, setChanged] = useState(false);
  async function pay(event) {
    event.preventDefault();
    if (busy) return;
    const shippingAddress = Object.fromEntries(new FormData(event.currentTarget));
    const items = cartItems.map(({ product, quantity }) => ({
      id: product._id,
      price: product.price,
      quantity,
    }));
    setBusy(true);
    setError("");
    try {
      await loadRazorpay();
      const { data } = await api.post("/orders/create-payment-order", { shippingAddress, items });
      const { shopKartOrderId, key, currency, amount, razorpayOrderId } = data;
      const checkout = new window.Razorpay({
        key,
        amount,
        currency,
        order_id: razorpayOrderId,
        name: "ShopKart",
        description: "ShopKart test order",
        prefill: {
          name: shippingAddress.fullName.trim(),
          contact: "+91" + shippingAddress.phone.trim(),
          email: customer.email,
        },
        theme: { color: "#07353b" },
        handler: async (response) => {
          try {
            const { data } = await api.post("/orders/verify-payment", { ...response, shopKartOrderId });
            navigate((data.order.status === "REVIEW" ? "/orders/" : "/order-success/") + shopKartOrderId, {
              replace: true,
            });
            cart.reload();
            saved.reload();
          } catch {
            navigate("/orders/" + shopKartOrderId, { replace: true, state: { unconfirmed: true } });
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setError(
              "Checkout closed. Your cart is saved. If you completed payment, check My orders before trying again.",
            );
          },
        },
      });
      checkout.on("payment.failed", () => setError("Payment failed. Your cart is saved."));
      checkout.open();
    } catch (error) {
      if (error.response?.status === 409) setChanged(true);
      setError(error.isAxiosError ? errorText(error) : error.message);
      setBusy(false);
    }
  }
  return (
    <div className="wrap page">
      <div className="heading">
        <h1>Checkout</h1>
        <Link className="text" to="/cart" onClick={cart.reload}>
          Review cart
        </Link>
      </div>
      {!cart.data ? (
        <LoadState resource={cart} />
      ) : !cartItems.length ? (
        <Empty title="Your cart is empty" />
      ) : (
        <div className="split">
          <form onSubmit={pay} className="panel block fields">
            <h2>Delivery address</h2>
            <fieldset className="address" disabled={busy}>
              <label>
                Full name
                <input
                  autoComplete="name"
                  name="fullName"
                  defaultValue={customer.fullName}
                  required
                  pattern=".*\S.*"
                  maxLength={100}
                />
              </label>
              <label>
                Mobile number
                <input
                  name="phone"
                  type="tel"
                  autoComplete="tel-national"
                  defaultValue={customer.phone}
                  pattern="[6-9][0-9]{9}"
                  required
                  maxLength={10}
                  title="Enter a 10-digit Indian mobile number"
                />
              </label>
              <label className="full">
                House number, street and area
                <input
                  autoComplete="street-address"
                  name="addressLine1"
                  required
                  pattern=".*\S.*"
                  maxLength={200}
                />
              </label>
              <label>
                City
                <input
                  name="city"
                  autoComplete="address-level2"
                  required
                  pattern=".*\S.*"
                  maxLength={100}
                />
              </label>
              <label>
                State or union territory
                <input
                  name="state"
                  autoComplete="address-level1"
                  required
                  pattern=".*\S.*"
                  maxLength={100}
                />
              </label>
              <label>
                PIN code
                <input
                  name="pincode"
                  autoComplete="postal-code"
                  required
                  inputMode="numeric"
                  pattern="[1-9][0-9]{5}"
                  maxLength={6}
                  title="Enter a 6-digit PIN code"
                />
              </label>
            </fieldset>
            <p className="note">
              <Icon>lock</Icon>Razorpay test mode. No real payment will be taken.
            </p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {changed ? (
              <Link className="btn primary" to="/cart" onClick={cart.reload}>
                Review updated cart
              </Link>
            ) : (
              <button disabled={busy} className="btn primary">
                {busy ? "Waiting for payment…" : "Pay " + money(subtotal)}
              </button>
            )}
          </form>
          <Summary checkout />
        </div>
      )}
    </div>
  );
}
