import { Link, useLocation, useParams } from "react-router-dom";
import { useState } from "react";
import api, { useResource, errorText } from "../services/api";
import { Icon, Photo, LoadState, money } from "../components/UI";
import { useCart } from "../context/CartContext";
import { Status, date } from "./Orders";

export default function OrderDetails({ confirmation = false }) {
  const { id } = useParams();
  const { state } = useLocation();
  const { cart, saved } = useCart();
  const url = "/orders/" + encodeURIComponent(id);
  const result = useResource(url);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const order = result.data?.order;
  async function check() {
    setError("");
    setBusy(true);
    try {
      const { data } = await api.post(url + "/check-payment");
      result.update(data);
      cart.reload();
      saved.reload();
    } catch (error) {
      setError(errorText(error));
    } finally {
      setBusy(false);
    }
  }
  const address = order?.shippingAddress;
  const success = confirmation && order?.paymentStatus === "PAID" && order.status !== "REVIEW";
  return (
    <div className="wrap page">
      <Link className="back" to="/orders">
        <Icon>chevron_left</Icon>My orders
      </Link>
      {!order ? (
        <LoadState resource={result} />
      ) : (
        <>
          {success && (
            <div className="success">
              <Icon>check_circle</Icon>
              <div>
                <h1>Order confirmed</h1>
                <p>Your test payment was successful.</p>
              </div>
            </div>
          )}
          {!success && <h1>Order details</h1>}
          <div className="split">
            <div className="panel">
              <div className="block">
                <Status order={order} />
                <p>
                  {date(order.createdAt)} · Order #{order._id}
                </p>
                {order.status === "REVIEW" && (
                  <p className="attention">
                    Payment received, but stock changed before confirmation. This order needs manual review.
                    Do not pay again.
                  </p>
                )}
                {order.paymentStatus === "PENDING" && (
                  <>
                    <p>
                      {state?.unconfirmed ? "We couldn’t verify this payment. " : ""}If you completed
                      payment, check its status before trying again.
                    </p>
                    <button className="btn dark" disabled={busy} onClick={check}>
                      {busy ? "Checking…" : "Check payment status"}
                    </button>
                    {error && (
                      <p role="alert" className="error">
                        {error}
                      </p>
                    )}
                  </>
                )}
              </div>
              {order.items.map((item, i) => (
                <div className="line" key={i}>
                  <div className="photo">
                    <Photo product={item} />
                  </div>
                  <div>
                    <h2>
                      <Link to={"/products/" + item.product}>{item.name}</Link>
                    </h2>
                    <p>
                      Qty {item.quantity} × {money(item.price)}
                    </p>
                  </div>
                  <strong>{money(item.quantity * item.price)}</strong>
                </div>
              ))}
            </div>
            <aside className="panel block summary">
              <h2>Delivery address</h2>
              <div>
                <strong>{address.fullName}</strong>
                <p>
                  {address.addressLine1}
                  <br />
                  {address.city}, {address.state} {address.pincode}
                  <br />
                  {address.phone}
                </p>
              </div>
              <div className="spread">
                <span>Payment</span>
                <strong>{order.paymentStatus}</strong>
              </div>
              <div className="spread total">
                <strong>Total</strong>
                <strong>{money(order.totalAmount)}</strong>
              </div>
              <Link className="btn primary" to="/products">
                Continue shopping
              </Link>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
