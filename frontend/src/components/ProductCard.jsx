import { Link, useLocation } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { Icon, money, Photo } from "./UI";

export function Save({ product, showLabel = false }) {
  const { busy, checking, saved, wishlist, change } = useCart();
  const active = wishlist.some((item) => item._id === product._id);
  const label = active ? "Remove from wishlist" : "Save to wishlist";
  return (
    <button
      disabled={busy || checking || saved.loading}
      type="button"
      className={"save " + (showLabel ? "btn " : "") + (active ? "selected" : "")}
      aria-pressed={active}
      aria-label={label + " · " + product.name}
      title={label}
      onClick={() => change("wishlist", product, active ? "delete" : "post")}
    >
      <Icon>favorite</Icon>
      {showLabel && (active ? "Saved" : "Save to wishlist")}
    </button>
  );
}

export function Add({ product }) {
  const { busy, checking, cart, cartItems, change } = useCart();
  const count = cartItems.find((line) => line.product._id === product._id)?.quantity;
  if (!product.stock)
    return (
      <button disabled className="btn">
        Out of stock
      </button>
    );
  if (count)
    return (
      <Link className="btn in-cart" to="/cart">
        <Icon>check</Icon>View cart ({count})
      </Link>
    );
  return (
    <button
      className="btn primary"
      disabled={checking || busy || cart.loading}
      onClick={() => change("cart", product)}
    >
      <Icon>shopping_cart</Icon>Add to cart
    </button>
  );
}

export default function ProductCard({ product, index }) {
  const location = useLocation();
  const link = "/products/" + product._id;
  const from = location.pathname + location.search;
  return (
    <article className="product">
      <Save product={product} />
      <Link className="product-link" to={link} state={{ from }}>
        <div className="photo">
          <Photo product={product} eager={index < 5} />
        </div>
        <div className="category">{product.category}</div>
        <h2>{product.name}</h2>
      </Link>
      <div className="price">
        {money(product.price)}
        {product.stock > 0 && product.stock <= 3 && <small>Only {product.stock} left</small>}
      </div>
      <Add product={product} />
    </article>
  );
}
