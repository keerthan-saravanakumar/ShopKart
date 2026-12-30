import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Icon } from "./UI";

export default function SearchBar() {
  const { pathname, search } = useLocation();
  const listing = pathname === "/products";
  const query = listing ? new URLSearchParams(search).get("search") || "" : "";
  const [value, setValue] = useState(query);
  const navigate = useNavigate();
  useEffect(
    () => setValue((current) => (listing && current.trim() === query ? current : query)),
    [listing, pathname, query],
  );
  useEffect(() => {
    if (!listing || value.trim() === query) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(search);
      if (value.trim()) params.set("search", value.trim());
      else params.delete("search");
      navigate({ pathname, search: params.toString() }, { replace: true });
      window.scrollTo(0, 0);
    }, 300);
    return () => clearTimeout(timer);
  }, [listing, value, query, navigate, pathname, search]);
  function submit(event) {
    event.preventDefault();
    const params = new URLSearchParams(listing ? search : "");
    if (value.trim()) params.set("search", value.trim());
    else params.delete("search");
    navigate({ pathname: "/products", search: params.toString() });
    window.scrollTo(0, 0);
  }
  return (
    <form className="search" role="search" onSubmit={submit}>
      <input
        placeholder="Search for products and categories"
        aria-label="Search products"
        value={value}
        maxLength={180}
        onChange={(event) => setValue(event.target.value)}
      />
      {value && (
        <button type="button" onClick={() => setValue("")} aria-label="Clear search">
          <Icon>close</Icon>
        </button>
      )}
      <button aria-label="Search" type="submit">
        <Icon>search</Icon>
      </button>
    </form>
  );
}
