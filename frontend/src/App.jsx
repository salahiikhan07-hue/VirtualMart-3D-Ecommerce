import Delivery, { Notices } from "./pages/Delivery";
import { Account } from "./pages/Account";
import BasketPage from "./features/basket/BasketPage";
import Photo from "./features/basket/Photo";
import { BasketProvider, useBasket } from "./BasketContext";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
  useSearchParams,
} from "react-router-dom";
import {
  ShoppingBasket,
  Box,
  ArrowRight,
  Menu,
  X,
  UserRound,
  Plus,
  Minus,
  ReceiptText,
  ScanLine,
  Store,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "./styles/site.css";

const links = [
  "Home",
  "Virtual Store",
  "Products",
  "Categories",
  "My Basket",
  "My Orders",
  "Login",
  "Profile",
];
const paths = [
  "/",
  "/virtual-store",
  "/products",
  "/categories",
  "/basket",
  "/orders",
  "/login",
  "/profile",
];
function Brand() {
  return (
    <Link className="brand" to="/">
      <span>
        <ShoppingBasket size={26} />
      </span>
      VirtualMart
    </Link>
  );
}
const adminUrl = import.meta.env.VITE_ADMIN_URL || "/admin";
function Header({ count }) {
  const { user } = useBasket();
  const [open, toggle] = useState(false);
  const location = useLocation();
  useEffect(() => {
    toggle(false);
    window.scrollTo(0, 0);
  }, [location]);
  return (
    <header onKeyDown={(e) => e.key === "Escape" && toggle(false)}>
      <div className="wrap bar">
        <Brand />
        <nav className={open ? "open" : ""}>
          {links.slice(0, 6).map((label, i) => (
            <NavLink key={label} to={paths[i]}>
              {i === 4 && <ShoppingBasket size={19} />}
              {label}
              {i === 4 && !!count && <small>{count}</small>}
            </NavLink>
          ))}
        </nav>
        <div className="actions">
          <a className="adminEntry" href={adminUrl}>
            <ShieldCheck size={17} /> Admin login
          </a>
          <Link className="mobile" aria-label={"Basket, " + count} to="/basket">
            <ShoppingBasket />
            {count || ""}
          </Link>
          <Link className="login" to={user ? "/profile" : "/login"}>
            {user ? user.fullName.split(" ")[0] : "Login"}
          </Link>
          <Link
            aria-label="Profile"
            title="Profile"
            className="profile"
            to="/profile"
          >
            <UserRound size={20} />
          </Link>
          <button
            className="mobile"
            aria-label="Menu"
            aria-expanded={open}
            onClick={() => toggle(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
function Hero({ preview = false }) {
  return (
    <div className="hero">
      <div className="wrap split">
        <div>
          <span className="badge">
            <Box size={17} />
            Immersive 3D shopping
          </span>
          <h1>
            {preview ? "Virtual store" : "Grocery shopping,"}
            <br />
            <em>{preview ? "coming soon." : "reimagined."}</em>
          </h1>
          <p>
            {preview
              ? "The walkable aisles are still in development. Explore the product collection in the meantime."
              : "Step into a 3D supermarket, explore the aisles and fill your basket with everyday favourites."}
          </p>
          <div className="buttons">
            {!preview && (
              <Link className="btn" to="/virtual-store">
                <Box size={20} />
                Enter Virtual Store
              </Link>
            )}
            <Link className={preview ? "btn" : "btn outline"} to="/products">
              Browse Products <ArrowRight size={18} />
            </Link>
          </div>
        </div>
        <img
          src="/store.png"
          alt="Miniature supermarket with fresh produce, stocked shelves and a checkout counter"
        />
      </div>
    </div>
  );
}
function Section({ title, to, children }) {
  return (
    <section className="wrap">
      <div className="heading">
        <h2>{title}</h2>
        {to && (
          <Link to={to}>
            View all <ArrowRight size={17} />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
function Categories({ home }) {
  const { departments, items } = useBasket();
  return (
    <Section title="Shop by category" to={home && "/categories"}>
      <div className="categories">
        {departments.map(({ name, index: i }) => (
          <Link
            key={name}
            to={"/products?category=" + encodeURIComponent(name)}
            style={{ background: items[i][4] }}
          >
            <Photo i={i} />
            {name}
          </Link>
        ))}
      </div>
    </Section>
  );
}
function Products({ mode }) {
  const [query, search] = useState("");
  const { items, basket, change, available } = useBasket();
  const [params] = useSearchParams();
  const category = mode === "products" && params.get("category");
  const ids = items
    .map((_, i) => i)
    .filter((i) =>
      mode === "featured"
        ? items.length >= 5
          ? [0, 2, 3, 4].includes(i)
          : i < 4
        : (!category || items[i][0] === category) &&
          (
            items[i][1] +
            " " +
            items[i].product.description +
            " " +
            items[i].product.sku
          )
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
    );
  return (
    <Section
      title={mode === "featured" ? "Featured products" : category || "Products"}
      to={mode === "featured" || category ? "/products" : null}
    >
      {mode === "products" && (
        <input
          className="catalogSearch"
          type="search"
          placeholder="Search products"
          aria-label="Search products"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      <div className="grid">
        {ids.map((i) => {
          const [, name, unit, price, , old] = items[i];
          return (
            <article key={name}>
              <Photo i={i} />
              <h3>{name}</h3>
              <p>
                {unit} · {available(i)} in stock
              </p>
              <div className="price">
                <strong>
                  ₹{price} {old && <del>₹{old}</del>}
                </strong>
                <div className="qty">
                  {basket[i] > 0 && (
                    <>
                      <button
                        aria-label={"Remove " + name}
                        onClick={() => change(i, -1)}
                      >
                        <Minus size={17} />
                      </button>
                      {basket[i]}
                    </>
                  )}
                  <button
                    disabled={!available(i)}
                    aria-label={"Add " + name}
                    onClick={() => change(i, 1)}
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      {!ids.length && <p>No products here yet.</p>}
    </Section>
  );
}
function Details() {
  const { items } = useBasket();
  const offers = items
    .map((item, i) => (item[5] ? i : null))
    .filter((i) => i !== null);
  return (
    <>
      {!!offers.length && (
        <Section title="Special offers">
          <div className="offers">
            {offers.map((i) => (
              <Link key={i} to={"/products?category=" + items[i][0]}>
                <div>
                  <b>Save ₹{items[i][5] - items[i][3]}</b>
                  <h2>{items[i][1]}</h2>Shop offer →
                </div>
                <Photo i={i} />
              </Link>
            ))}
          </div>
        </Section>
      )}
      <Section title="Why VirtualMart?">
        <div className="steps">
          {[
            [
              Store,
              "Two ways to shop",
              "Explore the store or jump straight to a category.",
            ],
            [
              ScanLine,
              "Clear pricing",
              "Compare pack sizes, prices and savings at a glance.",
            ],
            [
              ShoppingBasket,
              "A basket that remembers",
              "Come back to your picks on this device.",
            ],
          ].map(([Icon, title, text]) => (
            <div key={title}>
              <Icon />
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          ))}
        </div>
      </Section>
      <Section title="How it works">
        <div className="steps">
          {[
            "Choose a category",
            "Add your favourites",
            "Review your basket",
          ].map((title, i) => (
            <Link key={title} to={["/categories", "/products", "/basket"][i]}>
              0{i + 1}
              <h3>{title} →</h3>
            </Link>
          ))}
        </div>
      </Section>
    </>
  );
}
const StorePage = lazy(() => import("./three/StorePage"));
const Admin = lazy(() => import("./pages/Admin"));
export default function App() {
  const path = useLocation().pathname;
  if (/^\/delivery\/?$/.test(path)) return <Delivery />;
  if (/^\/admin\/?$/.test(path))
    return (
      <Suspense fallback={<p>Loading administration…</p>}>
        <Admin />
      </Suspense>
    );
  return (
    <BasketProvider>
      <Shop />
    </BasketProvider>
  );
}
function Shop() {
  const location = useLocation();
  const { count } = useBasket();
  if (location.pathname.replace(/\/$/, "") === "/virtual-store")
    return (
      <Suspense fallback={<div role="status">Loading VirtualMart…</div>}>
        <StorePage />
      </Suspense>
    );
  return (
    <>
      <Header count={count} />
      <Notices />
      <main>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <Hero />
                <Categories home />
                <Products mode="featured" />
                <Details />
              </>
            }
          />

          <Route path="/categories" element={<Categories />} />
          <Route path="/products" element={<Products mode="products" />} />
          <Route path="/basket" element={<BasketPage />} />
          <Route path="/checkout" element={<BasketPage review />} />
          {[5, 6, 7].map((i) => (
            <Route key={i} path={paths[i]} element={<Account i={i} />} />
          ))}
          <Route
            path="*"
            element={
              <Section title="Page not found">
                <Link to="/">Return home</Link>
              </Section>
            }
          />
        </Routes>
      </main>
      <footer>
        <div className="wrap">
          <Brand />
          <div>
            {links.map((name, i) => (
              <Link key={name} to={paths[i]}>
                {name}
              </Link>
            ))}
          </div>
          <a href={adminUrl}>Administration</a>{" "}
          <a href="/delivery">Delivery partner</a>
          <hr />© 2026 VirtualMart · Demo storefront
        </div>
      </footer>
    </>
  );
}
