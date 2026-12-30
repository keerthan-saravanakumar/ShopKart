import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { Icon, Photo, LoadState, Empty, money } from "../components/UI";

export function Summary({ checkout = false, children }) {
  const { cartItems, subtotal, cartCount } = useCart();
  return (
    <aside className="panel block summary">
      <h2>Order summary</h2>
      {checkout &&
        cartItems.map(({ product, quantity }) => (
          <div className="mini" key={product._id}>
            <div className="photo">
              <Photo product={product} />
            </div>
            <span>
              {product.name}
              <small>Qty {quantity}</small>
            </span>
            <strong>{money(product.price * quantity)}</strong>
          </div>
        ))}
      <div className="spread">
        <span>
          Subtotal ({cartCount} {cartCount === 1 ? "item" : "items"})
        </span>
        <span>{money(subtotal)}</span>
      </div>
      <div className="spread">
        <span>Delivery</span>
        <strong className="positive">Free</strong>
      </div>
      <div className="spread total">
        <strong>Total</strong>
        <strong>{money(subtotal)}</strong>
      </div>
      {children}
    </aside>
  );
}

export default function Cart() {
  const { customer, cart, cartItems, cartCount, busy, change } = useCart();
  const limited = cartItems.some((line) => line.quantity > line.product.stock);
  return (
    <div className="wrap page">
      <h1>
        Shopping cart{" "}
        {cartCount > 0 && (
          <small>
            {cartCount} {cartCount === 1 ? "item" : "items"}
          </small>
        )}
      </h1>
      {!cart.data ? (
        <LoadState resource={cart} />
      ) : !cartItems.length ? (
        <Empty title="Your cart is empty" />
      ) : (
        <div className="split">
          <div className="panel">
            {cartItems.map(({ product, quantity }) => {
              const { name, _id, stock, price } = product;
              const url = "/products/" + _id;
              return (
                <article key={_id} className="line">
                  <Link to={url} className="photo">
                    <Photo product={product} />
                  </Link>
                  <div>
                    <h2>
                      <Link to={url}>{name}</Link>
                    </h2>
                    <p>{money(price)} each</p>
                    {quantity > stock && (
                      <p className="error">
                        {stock
                          ? "Only " + stock + " left. Reduce the quantity."
                          : "Out of stock. Remove to continue."}
                      </p>
                    )}
                    <div className="controls">
                      <div className="quantity">
                        <button
                          disabled={busy || quantity <= 1 || !stock}
                          aria-label={"Decrease quantity of " + name}
                          onClick={() => change("cart", product, "patch", Math.min(stock, quantity - 1))}
                        >
                          <Icon>remove</Icon>
                        </button>
                        <output>{quantity}</output>
                        <button
                          disabled={busy || quantity >= stock}
                          aria-label={"Increase quantity of " + name}
                          onClick={() => change("cart", product, "patch", quantity + 1)}
                        >
                          <Icon>add</Icon>
                        </button>
                      </div>
                      <button
                        className="text"
                        disabled={busy}
                        onClick={() => change("cart", product, "delete")}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <strong>{money(price * quantity)}</strong>
                </article>
              );
            })}
          </div>
          <Summary>
            {limited && <p className="error">Review unavailable items before checkout.</p>}
            {customer?.preview ? (
              <p>Guest demo · Your cart is saved for 24 hours. Checkout is unavailable.</p>
            ) : limited || busy ? (
              <button className="btn" disabled>
                Checkout
              </button>
            ) : (
              <Link className="btn primary" to="/checkout">
                Proceed to checkout<Icon>arrow_forward</Icon>
              </Link>
            )}
            <Link className="text" to="/products">
              Continue shopping
            </Link>
          </Summary>
        </div>
      )}
    </div>
  );
}
