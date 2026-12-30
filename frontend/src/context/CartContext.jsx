import { createContext, useContext, useEffect, useState, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api, { errorText, useResource } from "../services/api";
import { Icon } from "../components/UI";

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

export function CartProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [checking, setChecking] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const location = useLocation();
  const previousPath = useRef(location.pathname);
  const navigate = useNavigate();
  const cart = useResource("/cart", customer?._id || null);
  const saved = useResource("/wishlist", customer?._id || null);
  const cartItems = cart.data?.cart || [];
  const wishlist = saved.data?.wishlist || [];
  const cartCount = cartItems.reduce((total, line) => total + line.quantity, 0);
  const subtotal =
    cartItems.reduce((sum, line) => sum + Math.round(line.product.price * 100) * line.quantity, 0) / 100;

  useEffect(() => {
    const controller = new AbortController();
    api
      .get("/customers/me", { signal: controller.signal })
      .then(({ data }) => setCustomer(data))
      .catch((error) => {
        if (!controller.signal.aborted && error.response?.status !== 401) setSessionError(errorText(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false);
      });
    const interceptor = api.interceptors.response.use(undefined, (error) => {
      if (
        error.response?.status === 401 &&
        error.response.data?.message === "Please sign in to continue." &&
        error.config.url !== "/customers/me"
      ) {
        setCustomer(null);
        setNotice({ message: "Your session ended. Sign in to continue." });
      }
      return Promise.reject(error);
    });
    return () => {
      controller.abort();
      api.interceptors.response.eject(interceptor);
    };
  }, []);
  useEffect(() => {
    if (!["/login", "/register"].includes(previousPath.current)) setNotice(null);
    previousPath.current = location.pathname;
  }, [location.pathname]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function signIn(credentials, intent) {
    const { data } = await api.post("/customers/login", credentials);
    if (["cart", "wishlist"].includes(intent?.kind) && /^[a-f\d]{24}$/i.test(intent.id)) {
      try {
        await api.post("/" + intent.kind + "/" + intent.id);
        setNotice(
          intent.kind === "cart"
            ? { message: "Added to cart", cart: true }
            : { message: "Saved to wishlist" },
        );
      } catch (error) {
        setNotice({ message: errorText(error) });
      }
    }
    cart.reload();
    saved.reload();
    setSessionError("");
    setCustomer(data.customer);
  }
  async function logout() {
    try {
      await api.post("/customers/logout");
      setCustomer(null);
      setNotice(null);
      navigate("/products", { replace: true });
    } catch (error) {
      setNotice({ message: errorText(error) });
    }
  }

  async function change(kind, product, method = "post", quantity) {
    if (!customer) {
      navigate("/login", {
        state: { from: location.pathname + location.search, intent: { kind, id: product._id } },
      });
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    const resource = kind === "cart" ? cart : saved;
    try {
      const { data } = await api({
        method,
        url: "/" + kind + "/" + product._id,
        data: quantity ? { quantity } : undefined,
      });
      if (kind === "cart") {
        cart.update(data);
        if (method === "post") setNotice({ message: "Added to cart", cart: true });
        if (method === "delete") setNotice({ message: "Removed from cart" });
      } else {
        const adding = method === "post";
        saved.update({
          wishlist: adding ? [...wishlist, product] : wishlist.filter((item) => item._id !== product._id),
        });
        setNotice({ message: adding ? "Saved to wishlist" : "Removed from wishlist" });
      }
    } catch (error) {
      setNotice({ message: errorText(error) });
      resource.reload();
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  return (
    <CartContext.Provider
      value={{
        customer,
        checking,
        sessionError,
        signIn,
        logout,
        cart,
        cartItems,
        cartCount,
        subtotal,
        saved,
        wishlist,
        busy,
        change,
      }}
    >
      {children}
      <div role="status" className="notifications">
        {notice && (
          <div className="toast">
            {notice.message}
            {notice.cart && location.pathname !== "/cart" && (
              <Link onClick={() => setNotice(null)} to="/cart">
                View cart
              </Link>
            )}
            <button aria-label="Dismiss" onClick={() => setNotice(null)}>
              <Icon>close</Icon>
            </button>
          </div>
        )}
      </div>
    </CartContext.Provider>
  );
}
