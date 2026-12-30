import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { Icon, LoadState, Empty, money } from "../components/UI";
import { useResource } from "../services/api";

const offers = [
  {
    category: "Audio",
    label: "Wireless audio",
    title: "Turn up the sound",
    image: "hero",
    color: "#ffcd9e",
    action: "Shop audio",
  },
  {
    category: "Fashion",
    label: "Everyday fashion",
    title: "Step into style",
    image: "fashion",
    color: "#aec5a6",
    action: "Shop fashion",
  },
  {
    category: "Home & Kitchen",
    label: "Home & kitchen",
    title: "Refresh your space",
    image: "homeBanner",
    color: "#b0cfe2",
    action: "Shop home",
  },
];
function Banner({ products }) {
  const slides = offers.filter((offer) =>
    products.some((item) => item.category === offer.category && item.stock > 0),
  );
  const [index, setIndex] = useState(0);
  if (!slides.length) return null;
  const active = index % slides.length;
  const slide = slides[active];
  const prices = products
    .filter((item) => item.category === slide.category && item.stock > 0)
    .map((item) => item.price);
  return (
    <section className="banner" aria-label="Featured categories" style={{ backgroundColor: slide.color }}>
      <img src={"/media/" + slide.image + ".webp"} fetchPriority="high" alt="" />
      <div className="offer" aria-live="polite">
        <span>{slide.label}</span>
        <h2>{slide.title}</h2>
        <p>
          Starting at <strong>{money(Math.min(...prices))}</strong>
        </p>
        <Link className="btn dark" to={"/products?category=" + encodeURIComponent(slide.category)}>
          {slide.action}
          <Icon>arrow_forward</Icon>
        </Link>
      </div>
      {slides.length > 1 && (
        <>
          <button
            className="prev"
            aria-label="Previous banner"
            onClick={() => setIndex((active + slides.length - 1) % slides.length)}
          >
            <Icon>chevron_left</Icon>
          </button>
          <button
            className="next"
            aria-label="Next banner"
            onClick={() => setIndex((active + 1) % slides.length)}
          >
            <Icon>chevron_right</Icon>
          </button>
          <div className="dots">
            {slides.map(({ category }, i) => (
              <button
                key={category}
                aria-label={"Show " + category}
                aria-pressed={active === i}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export default function Products() {
  const [params, setParams] = useSearchParams();
  const search = params.get("search") || "";
  const sort = params.get("sort") || "";
  const category = params.get("category") || "";
  const available = params.get("available") === "1";
  const result = useResource("/products?" + params);
  const { products = [], count } = result.data || {};
  const [categories, setCategories] = useState([]);
  const activeLink = useRef(null);
  // Keep the category strip mounted during filtering so its scroll position is stable.
  useEffect(() => {
    if (result.data) setCategories(result.data.categories);
  }, [result.data]);
  useEffect(() => {
    activeLink.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [category, categories.length]);
  function filter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }
  const filtered = category || search || available || sort;
  return (
    <>
      <div className="nav-strip">
        <nav className="wrap categories" aria-label="Product categories">
          <Link
            to="/products"
            ref={!category ? activeLink : null}
            aria-current={!category ? "page" : undefined}
          >
            <Icon>menu</Icon>All products
          </Link>
          {categories.map((name) => (
            <Link
              key={name}
              ref={category === name ? activeLink : null}
              aria-current={category === name ? "page" : undefined}
              to={"/products?category=" + encodeURIComponent(name)}
            >
              {name}
            </Link>
          ))}
        </nav>
      </div>
      <div className="wrap catalogue">
        {!filtered && <Banner products={products} />}
        <div className="toolbar">
          <h1>
            {search
              ? "Results for “" + search + "”" + (category ? " in " + category : "")
              : category || "All products"}{" "}
            {count !== undefined && (
              <small aria-live="polite">
                {count} {count === 1 ? "item" : "items"}
              </small>
            )}
          </h1>
          <div className="filters">
            {filtered && (
              <Link className="text" to="/products">
                Clear all
              </Link>
            )}
            <label>
              <input
                type="checkbox"
                checked={available}
                onChange={() => filter("available", available ? "" : "1")}
              />
              In stock only
            </label>
            <label className="sort">
              <span>Sort by</span>
              <select
                aria-label="Sort by"
                value={sort}
                onChange={(event) => filter("sort", event.target.value)}
              >
                <option value="">Featured</option>
                <option value="price_asc">Price low to high</option>
                <option value="price_desc">Price high to low</option>
              </select>
            </label>
          </div>
        </div>
        {!result.data ? (
          <LoadState resource={result} />
        ) : products.length ? (
          <div className="grid">
            {products.map((product, index) => (
              <ProductCard key={product._id} product={product} index={index} />
            ))}
          </div>
        ) : (
          <Empty
            title={filtered ? "No products found" : "No products available"}
            action={filtered ? "Clear filters" : "Browse products"}
          >
            {filtered ? "Try a different search or remove a filter." : "Check back for new arrivals."}
          </Empty>
        )}
      </div>
    </>
  );
}
