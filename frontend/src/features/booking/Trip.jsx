import React, { useState } from "react";
import {
  useParams,
  useNavigate,
  Link,
  useSearchParams,
} from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useData, api, act, money, preview } from "../../lib/api";
import {
  Skeleton,
  Empty,
  Dates,
  Modal,
  Stars,
  date,
} from "../../components/ui";
import { Card } from "../vehicles/Home";
export function Bill({ bill }) {
  return (
    <div>
      {Object.entries(bill).map(([k, v]) => (
        <div
          key={k}
          className="spread"
          style={{
            paddingBlock: 5,
            borderTop: k === "Total" ? "1px solid #ccc" : "",
          }}
        >
          <span>{k}</span>
          <strong>{money(v)}</strong>
        </div>
      ))}
    </div>
  );
}
export default function Trip({ user, path }) {
  const { id } = useParams(),
    nav = useNavigate(),
    [q] = useSearchParams(),
    { data: v, isLoading } = useData("vehicles/" + id + "/"),
    { data: f = [] } = useData("vehicles/");
  const [d, set] = useState({
      start: q.get("start") || date(1),
      end: q.get("end") || date(3),
      extras: [],
      method: "UPI",
      address: user?.addresses || "",
      driver: user?.first_name || "",
    }),
    [open, show] = useState(false),
    [index, pick] = useState(0),
    [processing, pay] = useState(false);
  const checkout = path === "checkout",
    update = (k, x) => set({ ...d, [k]: x });
  const {
    data: bill,
    error,
    isFetching,
  } = useQuery({
    enabled: !preview,
    queryKey: [
      "quote",
      id,
      d.start,
      d.end,
      d.delivery,
      d.address,
      d.extras,
      d.promo,
    ],
    queryFn: () => api.post("quote/" + id + "/", d, { silent: true }),
  });
  if (isLoading) return <Skeleton />;
  if (!v) return <Empty>This vehicle isn’t available.</Empty>;
  return (
    <section>
      <div className="eyebrow">
        {checkout ? "Checkout · Demo Mode" : v.city + " · " + v.category}
      </div>
      <h1>
        {v.brand} {v.model}
      </h1>
      <div className="split">
        <div>
          <button
            className="icon"
            aria-label="Enlarge photo"
            onClick={() => show(true)}
          >
            <img className="gallery" src={v.images[index]} alt={v.model} />
          </button>
          {v.images.length > 1 && (
            <div className="actions">
              {v.images.map((x, i) => (
                <button className="icon" key={x} onClick={() => pick(i)}>
                  <img className="thumb" src={x} alt={"View " + (i + 1)} />
                </button>
              ))}
            </div>
          )}
          {open && (
            <Modal close={() => show(false)}>
              <img className="gallery" src={v.images[index]} alt={v.model} />
            </Modal>
          )}
          {checkout ? (
            <>
              <h3>Pick-up & extras</h3>
              <p>
                Collect at {v.details.location}, {v.city}
              </p>
              {v.delivery && (
                <label>
                  <input
                    type="checkbox"
                    onChange={(e) => update("delivery", e.target.checked)}
                  />
                  Deliver to me
                </label>
              )}
              {d.delivery && (
                <input
                  aria-label="Delivery address"
                  placeholder="Delivery address"
                  value={d.address}
                  onChange={(e) => update("address", e.target.value)}
                />
              )}
              {["Helmet", "Child seat", "GPS", "Extra km", "Insurance"].map(
                (x) => (
                  <label key={x}>
                    <input
                      type="checkbox"
                      onChange={(e) =>
                        update(
                          "extras",
                          e.target.checked
                            ? [...d.extras, x]
                            : d.extras.filter((y) => y !== x),
                        )
                      }
                    />
                    {x}
                  </label>
                ),
              )}
              <label>
                Promo code
                <input onChange={(e) => update("promo", e.target.value)} />
              </label>
            </>
          ) : (
            <>
              <div className="spread tabs">
                <Stars n={v.rating} />
                <span>
                  {v.year} · {v.fuel} · {v.transmission} · {v.seats} seats
                </span>
              </div>
              <h3>Hosted by {v.host}</h3>
              <p>{v.details.description}</p>
              <p>
                {v.details.engine} · {v.details.mileage} · Registered in{" "}
                {v.city}
              </p>
              <p>{v.details.features}</p>
              <h3>House rules</h3>
              {v.details.rules ||
                "Return with the same fuel level. No smoking."}
              <p>
                {v.details.limit} km/day · {money(v.details.extra)} per extra km
              </p>
              <Link className="plain" to="/cancellation">
                Cancellation & deposit policy
              </Link>
              <hr />
              <h3>Guest reviews</h3>
              {[5, 4, 3, 2, 1].map((n) => (
                <span key={n}>
                  {n}★ ({v.reviews.filter((r) => r.stars === n).length})　
                </span>
              ))}
              {v.reviews.map((r, i) => (
                <article key={i}>
                  <p>
                    <strong>{r.booking__renter__first_name}</strong> ·{" "}
                    {r.comment}
                  </p>
                  {r.reply && <blockquote>{r.reply}</blockquote>}
                </article>
              ))}
            </>
          )}
        </div>
        <form
          className="sticky panel"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!checkout)
              return nav(
                "/checkout/" +
                  id +
                  "?" +
                  new URLSearchParams({ start: d.start, end: d.end }),
              );
            pay(true);
            await new Promise((r) => setTimeout(r, 1000));
            const res = await act("bookings/", { ...d, vehicle: v.id });
            pay(false);
            if (res) nav("/bookings/" + res.id);
          }}
        >
          <h3>{money(v.daily)} / day</h3>
          {money(v.hourly)} / hour ·{" "}
          {v.instant ? "Instant booking" : "Host approval"}
          <Dates value={d} set={set} busy={v.busy} blocked={v.blocked} />
          <hr />
          {preview && <p>Quotes are unavailable in preview mode.</p>}{" "}
          {bill && <Bill bill={bill} />}
          {error && (
            <p role="alert">
              {String(error.response?.data || "Check your dates")}
            </p>
          )}
          {checkout && (
            <>
              <label>
                Driver name
                <input
                  required
                  value={d.driver}
                  onChange={(e) => update("driver", e.target.value)}
                />
              </label>
              {!user.approved && (
                <Link className="plain" to="/profile">
                  Verify your licence before paying
                </Link>
              )}
              <h3>Demo Mode</h3>No real money or payment details.
              <label>
                Payment method
                <select onChange={(e) => update("method", e.target.value)}>
                  {["UPI", "Card", "Netbanking", "Wallet"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <p>
                {
                  {
                    Card: "Demo Visa •••• 4242",
                    UPI: "demo@veyra",
                    Netbanking: "Veyra Test Bank",
                    Wallet: "Demo Wallet",
                  }[d.method]
                }
              </p>
              <label>
                <input
                  type="checkbox"
                  onChange={(e) => update("fail", e.target.checked)}
                />
                Simulate decline
              </label>
              <label>
                <input
                  type="checkbox"
                  required
                  onChange={(e) => update("terms", e.target.checked)}
                />
                I accept the{" "}
                <Link className="plain" to="/terms">
                  terms
                </Link>
              </label>
            </>
          )}
          <button
            style={{ marginTop: 14, width: "100%" }}
            disabled={
              !bill || isFetching || processing || (checkout && !user.approved)
            }
          >
            {processing
              ? "Processing…"
              : checkout
                ? "Pay in Demo Mode"
                : "Continue to checkout"}
          </button>
        </form>
      </div>
      {!checkout && (
        <>
          <hr />
          <h2>More {v.kind.toLowerCase()}s</h2>
          <div className="grid">
            {f
              .filter((x) => x.kind === v.kind && x.id !== v.id)
              .slice(0, 3)
              .map((x) => (
                <Card key={x.id} v={x} user={user} />
              ))}
          </div>
        </>
      )}
    </section>
  );
}
