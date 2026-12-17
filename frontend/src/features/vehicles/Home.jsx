import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  ArrowRight,
  ArrowLeft,
  Search,
  MapPin,
  CalendarDays,
  ChevronDown,
  CarFront,
  Heart,
  Settings2,
  Fuel,
  UsersRound,
} from "lucide-react";
import { motion } from "framer-motion";
import { useData, money, act, toast } from "../../lib/api";
import { Picture, Stars, Skeleton, date } from "../../components/ui";
import { format } from "date-fns";
export const options = (content, kind) =>
  content.filter((x) => x.kind === kind).map((x) => x.title);
export const saved = (user) =>
  JSON.parse(localStorage.getItem("saved" + user?.id) || "[]");
export function Card({ v, user, i = 0 }) {
  const nav = useNavigate(),
    [liked, set] = useState(saved(user).includes(v.id)),
    loc = useLocation();
  return (
    <motion.article
      className="card"
      initial={{ y: 12, opacity: 0 }}
      whileInView={{ y: 0, opacity: 1 }}
      viewport={{ once: true }}
      transition={{ delay: (i % 3) * 0.07 }}
    >
      <Link to={"/vehicles/" + v.id + loc.search}>
        <div className="photo">
          <Picture src={v.images[0]} alt={v.brand + " " + v.model} />
        </div>
        <div className="caption">
          <div className="spread">
            <small>
              {v.city} · {v.category}
            </small>
            <Stars n={v.rating} />
          </div>
          <h3>
            {v.brand} {v.model}
          </h3>
          <div className="actions">
            <span>
              <Settings2 size={16} /> {v.transmission}
            </span>
            <span>
              <Fuel size={16} /> {v.fuel}
            </span>
            <span>
              <UsersRound size={16} /> {v.seats}
            </span>
          </div>
          <hr />
          <div className="spread">
            <span>
              <strong>{money(v.daily)}</strong> / day
            </span>
            <ArrowRight />
          </div>
        </div>
      </Link>
      <button
        aria-label="Save vehicle"
        className="heart"
        onClick={() => {
          if (!user) return nav("/login");
          localStorage.setItem(
            "saved" + user.id,
            JSON.stringify(
              liked
                ? saved(user).filter((x) => x !== v.id)
                : [...saved(user), v.id],
            ),
          );
          set(!liked);
          toast(
            liked ? "Removed from saved vehicles" : "Saved to your collection",
          );
        }}
      >
        <Heart size={18} fill={liked ? "currentColor" : "none"} />
      </button>
    </motion.article>
  );
}
export function FAQ({ content }) {
  return (
    <section>
      <h2>Before you set off</h2>
      {content
        .filter((x) => x.kind === "FAQ")
        .map((x) => (
          <details key={x.id}>
            <summary>{x.title}</summary>
            <p>{x.body}</p>
          </details>
        ))}
    </section>
  );
}
export default function Home({ user, content }) {
  const { data: f = [] } = useData("vehicles/"),
    [n, slide] = useState(0),
    [q, set] = useState({
      city: "Bengaluru",
      start: date(1),
      end: date(3),
      kind: "",
    }),
    nav = useNavigate(),
    loc = useLocation();
  useEffect(() => {
    if (loc.hash)
      document.getElementById("how")?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }, [loc]);
  const cities = options(content, "City");
  return (
    <>
      <div className="hero">
        <div className="scene" />
        <div className="copy">
          <div className="eyebrow">Premium car & bike rentals</div>
          <h1>
            The road,
            <br />
            <em>on your terms.</em>
          </h1>
          <p>
            Rent exceptional cars and bikes from trusted
            <br className="wide" /> local hosts across India.
          </p>
          <div className="actions">
            <Link className="btn gold" to="/vehicles">
              Book a Ride <ArrowRight size={19} />
            </Link>
            <Link className="btn outline" to="/list">
              List Your Vehicle
            </Link>
          </div>
        </div>
        <div className="credit">
          Porsche 911 <i /> Sports
        </div>
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.start >= q.end) return toast("Return must follow pick-up.");
            nav("/vehicles?" + new URLSearchParams(q));
          }}
        >
          {["city", "start", "end", "kind"].map((k, i) => {
            let Icon = [MapPin, CalendarDays, CalendarDays, CarFront][i],
              change = (e) => set({ ...q, [k]: e.target.value });
            return (
              <label key={k}>
                <Icon size={21} />
                <div>
                  <small>
                    {["Location", "Pick-up", "Return", "Vehicle type"][i]}
                  </small>
                  <div className="value">
                    {i === 1 || i === 2
                      ? q[k]
                        ? format(new Date(q[k]), "dd MMM, hh:mm a")
                        : "Choose date"
                      : q[k] || "All vehicles"}{" "}
                    <ChevronDown size={15} />
                  </div>
                  {i === 1 || i === 2 ? (
                    <input
                      aria-label={k}
                      type="datetime-local"
                      required
                      value={q[k]}
                      onClick={(e) => e.target.showPicker?.()}
                      onChange={change}
                    />
                  ) : (
                    <select aria-label={k} value={q[k]} onChange={change}>
                      {(i ? ["", "Car", "Bike"] : cities).map((x) => (
                        <option key={x} value={x}>
                          {x || "All vehicles"}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </label>
            );
          })}
          <button>
            <Search size={20} /> Search
          </button>
        </form>
      </div>
      <section className="featured">
        <div className="spread">
          <div>
            <div className="eyebrow">Handpicked for you</div>
            <h2>Featured rides</h2>
          </div>
          <div className="actions">
            <Link className="plain" to="/vehicles">
              View all vehicles
            </Link>
            {[-1, 1].map((x) => (
              <button
                key={x}
                aria-label={x < 0 ? "Previous" : "Next"}
                className="circle"
                onClick={() => slide((n + x + 9) % 9)}
              >
                {x < 0 ? <ArrowLeft /> : <ArrowRight />}
              </button>
            ))}
          </div>
        </div>
        {f.length ? (
          <div className="grid">
            {[0, 1, 2].map((i) => {
              const v = f[(i + n) % Math.min(9, f.length)];
              return <Card key={v.id} v={v} i={i} user={user} />;
            })}
          </div>
        ) : (
          <Skeleton />
        )}
      </section>
      <section className="dark">
        <h2>Choose your style</h2>
        <div className="grid">
          {options(content, "Category").map((c) => (
            <Link
              key={c}
              className="tile"
              style={{
                backgroundImage:
                  "linear-gradient(90deg,#000b,#0002),url(" +
                  (f.find((x) => x.category === c)?.images[0] || "/hero.webp") +
                  ")",
              }}
              to={"/vehicles?category=" + c}
            >
              {c}
              <ArrowRight />
            </Link>
          ))}
        </div>
      </section>
      <section id="how">
        <div className="eyebrow">How it works</div>
        <h2>From search to street</h2>
        <div className="grid">
          {[
            "Pick your ride|Compare local cars and bikes for your dates.",
            "Reserve with confidence|Verify your licence and see every charge before booking.",
            "Meet your host|Collect the keys or choose delivery to your door.",
          ].map((x, i) => (
            <article key={x}>
              <small>0{i + 1}</small>
              <h3>{x.split("|")[0]}</h3>
              {x.split("|")[1]}
            </article>
          ))}
        </div>
      </section>
      <section className="dark">
        <small>From our riders</small>
        <h2>
          “The Himalayan was ready before sunrise. We were up the pass before
          the first bus.”
        </h2>
        <p>Tara · Jaipur · Demo story</p>
        <div className="actions">
          {cities.map((c) => (
            <Link className="btn outline" key={c} to={"/vehicles?city=" + c}>
              {c}
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2>Earn on the days you don’t drive.</h2>
        <Link className="btn" to="/list">
          List Your Vehicle <ArrowRight />
        </Link>
      </section>
      <FAQ content={content} />
      <section className="dark">
        <h3>Road notes by Veyra</h3>
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await act(
                "newsletter/",
                { email: e.target.email.value },
                "You’re on the list.",
              )
            )
              e.target.reset();
          }}
        >
          <input
            name="email"
            type="email"
            placeholder="Email address"
            required
          />
          <button>Subscribe</button>
        </form>
      </section>
    </>
  );
}
