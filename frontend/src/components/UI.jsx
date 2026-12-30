import { useState } from "react";
import { Link } from "react-router-dom";

const formatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export const money = (value) => formatter.format(value);

export function Icon({ children }) {
  return (
    <span className="icon" aria-hidden="true">
      {children}
    </span>
  );
}

export function Photo({ product, eager = false }) {
  const [failed, setFailed] = useState("");
  return product.image && failed !== product.image ? (
    <img
      loading={eager ? "eager" : "lazy"}
      src={product.image}
      onError={() => setFailed(product.image)}
      alt={product.name}
    />
  ) : (
    <span className="placeholder">
      <Icon>inventory_2</Icon>Image unavailable
    </span>
  );
}

export function LoadState({ resource }) {
  return (
    <div className="panel state" role="status">
      {resource.error ? (
        <>
          <p className="error">{resource.error}</p>
          <button className="btn" onClick={resource.reload}>
            Try again
          </button>
        </>
      ) : (
        <p>Loading…</p>
      )}
    </div>
  );
}

export function Empty({ title, children, action = "Browse products" }) {
  return (
    <section className="panel state">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      <Link className="btn primary" to="/products">
        {action}
        <Icon>arrow_forward</Icon>
      </Link>
    </section>
  );
}

export function Password({ label = "Password", name = "password", create = false }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={name}>{label}</label>
      <div className="password">
        <input
          id={name}
          type={visible ? "text" : "password"}
          name={name}
          autoComplete={create ? "new-password" : "current-password"}
          required
          minLength={create ? 6 : undefined}
          maxLength={create ? 72 : undefined}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
        >
          <Icon>{visible ? "visibility_off" : "visibility"}</Icon>
        </button>
      </div>
      {create && <small>Use at least 6 characters.</small>}
    </div>
  );
}
