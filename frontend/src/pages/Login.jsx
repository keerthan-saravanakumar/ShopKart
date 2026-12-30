import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import api, { errorText } from "../services/api";
import { Password } from "../components/UI";

export default function Login({ register = false }) {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { checking, customer, signIn } = useCart();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const title = register ? "Create account" : "Sign in";
  const from = state?.from;
  const destination = /^\/(products|wishlist|cart|checkout|orders|order-success|home)([/?]|$)/.test(from)
    ? from
    : "/home";
  if (customer && !busy) return <Navigate to={destination} replace />;
  async function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setBusy(true);
    try {
      if (register) {
        await api.post("/customers/register", values);
        navigate("/login", { replace: true, state: { ...state, registered: values.email } });
      } else {
        await signIn(values, state?.intent);
        navigate(destination, { replace: true });
      }
    } catch (error) {
      setError(errorText(error));
      setBusy(false);
    }
  }
  return (
    <div className="wrap auth">
      <div className="panel block">
        <h1>{title}</h1>
        {!register && state?.registered && (
          <p className="positive">Account created. Sign in to continue.</p>
        )}
        {!register && state?.intent && (
          <p>
            Sign in to{" "}
            {state.intent.kind === "cart"
              ? "add this item to your cart"
              : "save this item to your wishlist"}
            .
          </p>
        )}
        <form className="fields" onSubmit={submit}>
          {register && (
            <label>
              Full name
              <input required name="fullName" maxLength={100} autoComplete="name" pattern=".*\S.*" />
            </label>
          )}
          <label>
            Email address
            <input
              type="email"
              name="email"
              autoComplete="email"
              defaultValue={register ? "" : state?.registered}
              required
              maxLength={254}
            />
          </label>
          {register && (
            <label>
              Mobile number
              <input
                type="tel"
                name="phone"
                autoComplete="tel-national"
                placeholder="10-digit Indian mobile number"
                pattern="[6-9][0-9]{9}"
                title="Enter a 10-digit Indian mobile number"
                required
                maxLength={10}
              />
            </label>
          )}
          <Password create={register} />
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn primary" disabled={busy || checking}>
            {busy ? "Please wait…" : title}
          </button>
        </form>
        <p className="switch">
          {register ? "Already have an account?" : "New to ShopKart?"}{" "}
          <Link className="text" to={register ? "/login" : "/register"} state={state}>
            {register ? "Sign in" : "Create account"}
          </Link>
        </p>
      </div>
    </div>
  );
}
