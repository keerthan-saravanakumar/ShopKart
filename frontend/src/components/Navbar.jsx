import { Link, NavLink } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { Icon } from "./UI";
import SearchBar from "./SearchBar";

export default function Navbar() {
  const { customer, cartCount } = useCart();
  return (
    <header>
      <div className="wrap masthead">
        <Link className="brand" to="/products">
          <img src="/media/bag.png" alt="" />
          ShopKart
        </Link>
        <SearchBar />
        <nav aria-label="Account and shopping">
          {customer?.preview ? (
            <NavLink to="/home">
              <Icon>person</Icon>
              <span>Guest demo</span>
            </NavLink>
          ) : (
            <>
              <NavLink to={customer ? "/home" : "/login"} aria-label={customer ? "My account" : "Sign in"}>
                <Icon>person</Icon>
                <span>{customer ? customer.fullName.split(" ")[0] : "Sign in"}</span>
              </NavLink>
              <NavLink to="/orders" aria-label="My orders">
                <Icon>inventory_2</Icon>
                <span>Orders</span>
              </NavLink>
            </>
          )}
          <NavLink to="/wishlist" aria-label="Wishlist">
            <Icon>favorite</Icon>
            <span>Wishlist</span>
          </NavLink>
          <NavLink to="/cart" aria-label={"Cart, " + cartCount + " items"}>
            <Icon>shopping_cart</Icon>
            <span>Cart</span>
            {cartCount > 0 && <b>{cartCount}</b>}
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
