import React from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { api, session, client, act, toast, preview } from "../../lib/api";
import { FAQ } from "../vehicles/Home";
const pages = {
  about: [
    "About Veyra",
    "Veyra connects drivers and riders across India with local owners. Our portfolio marketplace lets you try every step of a rental using fictional accounts and simulated payments.",
  ],
  privacy: [
    "Privacy",
    "This demonstration stores the information you submit, including profile details, trip history and uploaded files. Listing photos are public. Use fictional data only. Saved vehicles and drafts stay in this browser.",
  ],
  terms: [
    "Rental terms",
    "Use a valid driving licence and inspect the vehicle together before departure. Only the booked driver may drive. Follow the host’s mileage and fuel rules. All bookings and payments here are simulations.",
  ],
  cancellation: [
    "Cancellation policy",
    "Pending reservations and confirmed trips cancelled at least 24 hours before pick-up receive a full refund. Later cancellations before handover return the deposit and half the other charges. Active trips cannot be cancelled.",
  ],
};
export default function Account({ path, user, next, content }) {
  const { register, handleSubmit, watch } = useForm(),
    nav = useNavigate(),
    loc = useLocation();
  if (pages[path])
    return (
      <section className="narrow">
        <h1>{pages[path][0]}</h1>
        <p>{pages[path][1]}</p>
        <Link to="/support" className="plain">
          Contact the trip desk
        </Link>
      </section>
    );
  if (path === "support")
    return (
      <>
        <section className="narrow">
          <h1>Trip support</h1>
          {user ? (
            <form
              onSubmit={handleSubmit(async (d) => {
                if (await act("inbox/", d, "Ticket opened.")) nav("/bookings");
              })}
            >
              <label>
                How can we help?
                <textarea
                  required
                  rows={5}
                  defaultValue={
                    new URLSearchParams(loc.search).get("trip")
                      ? "Booking #" +
                        new URLSearchParams(loc.search).get("trip") +
                        " — "
                      : ""
                  }
                  {...register("text")}
                />
              </label>
              <button>Open ticket</button>
            </form>
          ) : (
            <Link className="btn" to="/login">
              Sign in to open a ticket
            </Link>
          )}
        </section>
        <FAQ content={content} />
      </>
    );
  if (path === "profile")
    return (
      <section className="narrow">
        <h1>Your profile</h1>
        {user.avatar && (
          <img className="thumb" src={user.avatar} alt="Avatar" />
        )}
        <p>
          {user.email} ·{" "}
          {user.verified ? "Verified" : "Check your verification email"}
        </p>
        <p>Licence · {user.approved ? "Approved" : "Awaiting verification"}</p>
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            const d = new FormData(e.target);
            for (const k of ["document", "avatar"])
              if (!d.get(k).size) d.delete(k);
            d.set("alerts", e.target.alerts.checked);
            try {
              client.setQueryData(["me/"], await api.patch("me/", d));
              toast("Profile saved");
            } catch {}
          }}
        >
          {[
            "first_name",
            "phone",
            "licence",
            "addresses",
            "avatar",
            "document",
          ].map((k, i) => (
            <label key={k}>
              {
                [
                  "Full name",
                  "Phone",
                  "Licence number",
                  "Saved addresses",
                  "Avatar",
                  "Driving licence upload",
                ][i]
              }
              <input
                name={k}
                type={i > 3 ? "file" : "text"}
                defaultValue={i > 3 ? undefined : user[k]}
              />
            </label>
          ))}
          <label>
            <input name="alerts" type="checkbox" defaultChecked={user.alerts} />
            Email notifications
          </label>
          <button>Save changes</button>
        </form>
        <form
          onSubmit={handleSubmit(async (d) => {
            try {
              await api.patch("me/", d);
              toast("Password changed");
            } catch {}
          })}
        >
          <label>
            Current password
            <input required type="password" {...register("current")} />
          </label>
          <label>
            New password
            <input
              required
              minLength={8}
              type="password"
              {...register("password")}
            />
          </label>
          <button>Change password</button>
        </form>
      </section>
    );
  if (preview)
    return (
      <section className="narrow">
        <h1>Preview mode</h1>
        <p>
          Sign-in and vehicle listing are offline while the booking service is
          being connected.
        </p>
        <Link className="btn" to="/vehicles">
          Explore vehicles
        </Link>
      </section>
    );
  const title = {
    login: "Welcome back",
    register: "Create an account",
    forgot: "Recover access",
    reset: "New password",
    verify: "Verify your email",
  }[path];
  if (!title)
    return (
      <section>
        <small>404</small>
        <h1>Off the map</h1>
        <Link className="btn" to="/">
          Return home
        </Link>
      </section>
    );
  const pass = watch("password") || "";
  return (
    <section className="narrow">
      <div className="eyebrow">Veyra membership</div>
      <h1>{title}</h1>
      <form
        className="panel"
        onSubmit={handleSubmit(async (d) => {
          if (d.email && !z.string().email().safeParse(d.email).success)
            return toast("Enter a complete email address.");
          const res = await act("auth/" + path + "/", {
            ...d,
            token: new URLSearchParams(loc.search).get("token"),
          });
          if (!res) return;
          if (res.access) {
            session(res.access);
            client.setQueryData(["me/"], await api.get("me/"));
            nav(next || (path === "register" ? "/profile" : "/vehicles"));
          } else {
            toast(
              path === "forgot"
                ? "If registered, a reset link is in the dev console."
                : "All set. Please sign in.",
            );
            nav("/login");
          }
        })}
      >
        {path === "register" && (
          <>
            <label>
              Full name
              <input required {...register("first_name")} />
            </label>
            <label>
              Phone
              <input
                required
                type="tel"
                pattern="[0-9+ ]{10,16}"
                {...register("phone")}
              />
            </label>
          </>
        )}
        {!["reset", "verify"].includes(path) && (
          <label>
            Email
            <input required type="email" {...register("email")} />
          </label>
        )}
        {!["forgot", "verify"].includes(path) && (
          <label>
            Password
            <input
              required
              type="password"
              minLength={8}
              {...register("password")}
            />
            {path === "register" && (
              <meter
                max="4"
                value={
                  Number(pass.length >= 8) +
                  Number(/[A-Z]/.test(pass)) +
                  Number(/\d/.test(pass)) +
                  Number(/\W/.test(pass))
                }
              />
            )}
          </label>
        )}
        <button>
          {path === "login"
            ? "Log in"
            : path === "forgot"
              ? "Send link"
              : title}
        </button>
      </form>
      <div className="spread">
        <Link className="plain" to={path === "login" ? "/register" : "/login"}>
          {path === "login" ? "Create an account" : "Log in"}
        </Link>
        <Link to="/forgot">Forgot password?</Link>
      </div>
    </section>
  );
}
