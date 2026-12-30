import { Link, useLocation, useParams } from "react-router-dom";
import { useResource } from "../services/api";
import { Icon, LoadState, Photo, money } from "../components/UI";
import { Add, Save } from "../components/ProductCard";

export default function ProductDetails() {
  const { id } = useParams();
  const { state } = useLocation();
  const result = useResource("/products/" + encodeURIComponent(id));
  const product = result.data?.product;
  const from = state?.from || "/products";
  return (
    <div className="wrap page">
      <Link className="back" to={from}>
        <Icon>chevron_left</Icon>
        {from === "/wishlist" ? "Wishlist" : "Back to products"}
      </Link>
      {!product ? (
        <LoadState resource={result} />
      ) : (
        <article className="detail panel">
          <div className="photo">
            <Photo product={product} eager />
          </div>
          <div className="description">
            <Link className="text" to={"/products?category=" + encodeURIComponent(product.category)}>
              {product.category}
            </Link>
            <h1>{product.name}</h1>
            <div className="price">{money(product.price)}</div>
            <p className={product.stock ? "positive" : "error"}>
              {product.stock
                ? product.stock <= 3
                  ? "Only " + product.stock + " left"
                  : product.stock + " in stock"
                : "Out of stock"}
            </p>
            <div className="actions">
              <Add product={product} />
              <Save product={product} showLabel />
            </div>
            <h2>Product details</h2>
            <p>{product.description}</p>
          </div>
        </article>
      )}
    </div>
  );
}
