import { useState } from "react";
import { useBasket } from "../../BasketContext";
export default function Photo({ i }) {
  const { items } = useBasket();
  const [, name] = items[i];
  const item = items[i];
  const [failed, setFailed] = useState(null);
  const src = item.product.imageUri;
  if (src && src !== failed)
    return (
      <img
        className="photo"
        style={{ objectFit: "contain", background: "none" }}
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(src)}
      />
    );
  i = /^VM-\d+$/.test(item.product.sku)
    ? Number(item.product.sku.slice(3))
    : 100;
  if (i < 8)
    return (
      <div
        className="photo"
        role="img"
        aria-label={name}
        style={{
          backgroundPosition:
            ((i % 4) * 100) / 3 + "% " + Math.floor(i / 4) * 100 + "%",
        }}
      />
    );
  const color =
    [
      "#337294",
      "#da6928",
      "#903452",
      "#2189ac",
      "#287763",
      "#77a52e",
      "#883034",
      "#e7a128",
      "#d78520",
      "#d95842",
      "#cb8822",
      "#158382",
      "#4c88ab",
      "#c54e84",
      "#f58b15",
      "#84af32",
      "#f3cb24",
      "#bf2537",
      "#ed4d38",
      "#419146",
      "#eab920",
      "#84b033",
    ][i - 8] || ["#006748", "#ee922c", "#b53446", "#87b442"][i % 4];
  const bottle = [
    "dairy",
    "personal-care",
    "beverages",
    "household-essentials",
  ].includes(item.slug);
  return (
    <svg
      className="photo"
      role="img"
      aria-label={name}
      viewBox="0 0 120 120"
      style={{ background: "none" }}
    >
      <ellipse cx="60" cy="108" rx="37" ry="5" fill="#223a2818" />
      {["fruits", "vegetables"].includes(item.slug) ? (
        <g>
          <circle cx="60" cy="66" r="41" fill={color} />
          <path d="M60 29 Q55 7 93 9 Q80 33 60 29" fill="#277043" />
          <path
            d="M31 62 Q32 45 47 41"
            stroke="#fff7"
            strokeWidth="7"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      ) : (
        <g>
          {bottle ? (
            <>
              <rect x="49" y="7" width="22" height="14" rx="3" fill="#163f35" />
              <path
                d="M50 21H70Q71 31 86 39V99Q86 107 78 107H42Q34 107 34 99V39Q49 31 50 21"
                fill={color}
              />
            </>
          ) : (
            <rect x="23" y="13" width="74" height="94" rx="6" fill={color} />
          )}
          <rect
            x={bottle ? 38 : 27}
            y="46"
            width={bottle ? 44 : 66}
            height="35"
            rx="4"
            fill="#fff9e7"
          />
          <text x="60" y="58" textAnchor="middle" fontSize="7" fill="#116249">
            VirtualMart
          </text>
          <text
            x="60"
            y="72"
            textAnchor="middle"
            textLength={bottle ? 39 : 53}
            lengthAdjust="spacingAndGlyphs"
            fontWeight="bold"
            fontSize="11"
          >
            {name}
          </text>
        </g>
      )}
    </svg>
  );
}
