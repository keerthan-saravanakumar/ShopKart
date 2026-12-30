import { useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { CartProvider, useCart } from "./context/CartContext";
import Navbar from "./components/Navbar";
import { LoadState, Empty } from "./components/UI";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Home from "./pages/Home";
import Products from "./pages/Products";
import ProductDetails from "./pages/ProductDetails";
import Wishlist from "./pages/Wishlist";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Orders from "./pages/Orders";
import OrderDetails from "./pages/OrderDetails";
import OrderSuccess from "./pages/OrderSuccess";

function Protected() {
  const { customer, checking, sessionError } = useCart();
  const location = useLocation();
  if (customer?.preview && !["/wishlist", "/cart"].includes(location.pathname)) {
    return (
      <Empty title="Guest demo">
        You can browse products, save favourites and manage your cart. Accounts and checkout are unavailable
        in this demo.
      </Empty>
    );
  }
  if (checking || sessionError)
    return <LoadState resource={{ error: sessionError, reload: () => window.location.reload() }} />;
  return customer ? (
    <Outlet />
  ) : (
    <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  );
}
export default function App() {
  const { pathname } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== "POP") window.scrollTo(0, 0);
  }, [pathname, type]);
  return (
    <CartProvider>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Routes>
          <Route path="/" element={<Navigate to="/products" replace />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetails />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route element={<Protected />}>
            <Route path="/home" element={<Home />} />
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/orders/:id" element={<OrderDetails />} />
            <Route path="/order-success/:id" element={<OrderSuccess />} />
          </Route>
          <Route path="*" element={<Empty title="Page not found" />} />
        </Routes>
      </main>
      <footer>
        <div className="wrap">
          <span>© {new Date().getFullYear()} ShopKart</span>
          <span>India · INR</span>
        </div>
      </footer>
    </CartProvider>
  );
}
