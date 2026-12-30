import { useState } from "react";
import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import api, { errorText } from "../services/api";
import { Icon, Password } from "../components/UI";

export default function Home() {
  const { customer, logout } = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function update(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setDone(false);
    setError("");
    try {
      await api.patch("/customers/change-password", Object.fromEntries(new FormData(form)));
      form.reset();
      setDone(true);
    } catch (error) {
      setError(errorText(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="wrap page compact">
      <div className="heading">
        <h1>My account</h1>
        <button onClick={logout} className="btn">
          <Icon>logout</Icon>Sign out
        </button>
      </div>
      <div className="account">
        <div className="panel block">
          <h2>{customer.fullName}</h2>
          <p>{customer.email}</p>
          <p>{customer.phone}</p>
          <nav aria-label="Shortcuts">
            <Link to="/orders">
              <Icon>inventory_2</Icon>My orders<Icon>chevron_right</Icon>
            </Link>
            <Link to="/wishlist">
              <Icon>favorite</Icon>Wishlist<Icon>chevron_right</Icon>
            </Link>
            <Link to="/cart">
              <Icon>shopping_cart</Icon>Shopping cart<Icon>chevron_right</Icon>
            </Link>
          </nav>
          <Link className="text" to="/products">
            Continue shopping <Icon>arrow_forward</Icon>
          </Link>
        </div>
        <form className="panel block fields" onSubmit={update}>
          <h2>Change password</h2>
          <Password name="oldPassword" label="Current password" />
          <Password name="newPassword" label="New password" create />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {done && (
            <p className="positive" role="status">
              Password updated. Other sessions have been signed out.
            </p>
          )}
          <button className="btn dark" disabled={busy}>
            {busy ? "Updating…" : "Update password"}
          </button>
        </form>
      </div>
    </div>
  );
}
