import { Checkout } from "../../pages/Account";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBasket,
  Trash2,
  Truck,
} from "lucide-react";
import { useBasket } from "../../BasketContext";
import { money, freeAt } from "./cart";
import Photo from "./Photo";
import "./basket.css";

function BasketLine({ line, review }) {
  const { change, available } = useBasket();
  const { id, name, unit, qty, price, original, amount } = line;
  return (
    <li className="cartRow">
      <div className="cartImage">
        <Photo i={id} />
      </div>
      <div className="cartInfo">
        <h3>{name}</h3>
        <p>
          {unit} · {money(price)} each{" "}
          {original > price && <del>{money(original)}</del>}
        </p>
        {!review && (
          <button
            className="cartRemove"
            aria-label={"Remove " + name}
            onClick={() => change(id, -qty)}
          >
            <Trash2 size={15} /> Remove
          </button>
        )}
      </div>
      {review ? (
        <strong>× {qty}</strong>
      ) : (
        <div className="cartStep">
          <button
            aria-label={"Decrease " + name}
            disabled={qty === 1}
            onClick={() => change(id, -1)}
          >
            <Minus size={16} />
          </button>
          <output aria-label={name + " quantity"}>{qty}</output>
          <button
            aria-label={"Increase " + name}
            disabled={!available(id)}
            onClick={() => change(id, 1)}
          >
            <Plus size={16} />
          </button>
          {!available(id) && <small>Stock limit</small>}
        </div>
      )}
      <strong className="cartAmount">{money(amount)}</strong>
    </li>
  );
}
function Summary({ review }) {
  const { mrp, discount, total, delivery, payable } = useBasket();
  return (
    <aside className="cartSummary">
      <h2>Order summary</h2>
      <div aria-live="polite">
        <p>
          List price <b>{money(mrp)}</b>
        </p>
        <p className="cartSavings">
          Discounts{" "}
          <b>
            {discount ? "−" : ""}
            {money(discount)}
          </b>
        </p>
        <p>
          Subtotal <b>{money(total)}</b>
        </p>
        <p>
          Delivery <b>{delivery ? money(delivery) : "Free"}</b>
        </p>
        <p className="cartTotal">
          Total <b>{money(payable)}</b>
        </p>
      </div>
      <div className="cartDelivery">
        <Truck size={19} />
        {delivery
          ? "Add " + money(freeAt - total) + " more for free delivery."
          : "Your basket qualifies for free delivery."}
      </div>
      {review ? (
        <>
          <Checkout />
          <Link className="btn outline" to="/basket">
            Edit basket
          </Link>
        </>
      ) : (
        <Link className="btn" to="/checkout">
          Proceed to Checkout <ArrowRight size={18} />
        </Link>
      )}
    </aside>
  );
}
export default function BasketPage({ review = false }) {
  const { rows, count, saved } = useBasket();
  if (!count)
    return (
      <div className="wrap cartPage emptyCart">
        <ShoppingBasket size={54} strokeWidth={1.5} />
        <h1>Your basket is empty</h1>
        <p>Explore the aisles or browse products to get started.</p>
        <Link className="btn" to="/products">
          Continue Shopping <ArrowRight size={17} />
        </Link>
        <Link to="/virtual-store">Enter Virtual Store</Link>
      </div>
    );
  return (
    <div className="wrap cartPage">
      <div className="cartHead">
        <h1>{review ? "Checkout" : "My Basket"}</h1>
        <span>
          {count} {count === 1 ? "item" : "items"}
        </span>
      </div>
      {!saved && (
        <p role="alert">
          Browser storage is unavailable. Your basket may be lost on refresh.
        </p>
      )}
      <div className="cartLayout">
        <div>
          <ul aria-label="Basket items">
            {rows.map((line) => (
              <BasketLine key={line.id} line={line} review={review} />
            ))}
          </ul>
          <div className="cartLinks">
            <Link to="/products">
              <ArrowLeft size={17} /> Continue Shopping
            </Link>
            <Link to="/virtual-store">Return to 3D store</Link>
          </div>
        </div>
        <Summary review={review} />
      </div>
    </div>
  );
}
