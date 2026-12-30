import { useCart } from "../context/CartContext";
import { LoadState, Empty } from "../components/UI";
import ProductCard from "../components/ProductCard";
export default function Wishlist() {
  const { saved, wishlist } = useCart();
  return (
    <div className="wrap page">
      <h1>Wishlist</h1>
      {!saved.data ? (
        <LoadState resource={saved} />
      ) : wishlist.length ? (
        <div className="grid">
          {wishlist.map((product, index) => (
            <ProductCard key={product._id} product={product} index={index} />
          ))}
        </div>
      ) : (
        <Empty title="Your wishlist is empty">Use the heart on a product to save it here.</Empty>
      )}
    </div>
  );
}
