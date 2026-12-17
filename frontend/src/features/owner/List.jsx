import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { act, money } from "../../lib/api";
import { options } from "../vehicles/Home";
const steps = ["Vehicle", "Rates & location", "Photos & papers", "Preview"];
export default function List({ user, content }) {
  const key = "draft" + user.id,
    nav = useNavigate(),
    [step, go] = useState(0),
    [photos, set] = useState([]),
    [files, docs] = useState({}),
    [busy, save] = useState(false);
  const [d, change] = useState(
    JSON.parse(localStorage.getItem(key) || "null") || {
      kind: "Car",
      fuel: "Petrol",
      transmission: "Manual",
      year: 2024,
      seats: 5,
      category: "SUV",
      city: "Bengaluru",
      limit: 250,
      extra: 12,
      instant: true,
      delivery: false,
      blocked: "",
    },
  );
  function update(k, x) {
    const next = { ...d, [k]: x };
    change(next);
    localStorage.setItem(key, JSON.stringify(next));
  }
  function field(k, values) {
    return (
      <label key={k}>
        {k}
        {values ? (
          <select value={d[k]} onChange={(e) => update(k, e.target.value)}>
            {values.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        ) : (
          <input
            required={k !== "blocked"}
            type={
              "year seats hourly daily weekly deposit limit extra"
                .split(" ")
                .includes(k)
                ? "number"
                : "text"
            }
            min={k === "year" ? 1980 : 1}
            value={d[k] || ""}
            onChange={(e) => update(k, e.target.value)}
          />
        )}
      </label>
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (step === 2 && (photos.length < 3 || Object.keys(files).length < 3))
      return;
    if (step < 3) return go(step + 1);
    const form = new FormData();
    for (const k of "kind brand model year registration fuel transmission seats category city hourly daily weekly deposit instant delivery".split(
      " ",
    ))
      form.append(k, d[k]);
    form.append(
      "blocked",
      JSON.stringify(
        d.blocked
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    );
    form.append(
      "details",
      JSON.stringify(
        Object.fromEntries(
          "location features description mileage engine rules limit extra"
            .split(" ")
            .map((k) => [k, d[k]]),
        ),
      ),
    );
    photos.forEach((p) => form.append("photos", p));
    Object.entries(files).forEach(([k, x]) => form.append(k, x));
    save(true);
    const res = await act("vehicles/", form, "Submitted for review");
    save(false);
    if (res) {
      localStorage.removeItem(key);
      nav("/owner");
    }
  }
  return (
    <section className="narrow">
      <small>Host with Veyra · {step + 1} / 4</small>
      <h1>{steps[step]}</h1>
      <p>Text is saved on this device. Reattach files after reopening.</p>
      <form className="panel" onSubmit={submit}>
        {step === 0 && (
          <>
            {field("kind", ["Car", "Bike"])}
            {field("category", options(content, "Category"))}
            {[
              "brand",
              "model",
              "registration",
              "year",
              "seats",
              "engine",
              "mileage",
              "features",
              "description",
            ].map((k) => field(k))}
            {field("fuel", ["Petrol", "Diesel", "Electric", "Hybrid"])}
            {field("transmission", ["Manual", "Automatic"])}
          </>
        )}
        {step === 1 && (
          <>
            {field("city", options(content, "City"))}
            <p>Rates in INR. Limit in km per day, extra charge per km.</p>
            {[
              "location",
              "hourly",
              "daily",
              "weekly",
              "deposit",
              "limit",
              "extra",
              "rules",
            ].map((k) => field(k))}
            <p>
              Available daily except blocked dates (YYYY-MM-DD, comma
              separated). Veyra’s standard cancellation policy applies.
            </p>
            {field("blocked")}
            {["instant", "delivery"].map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={d[k]}
                  onChange={(e) => update(k, e.target.checked)}
                />
                {k}
              </label>
            ))}
          </>
        )}
        {step === 2 && (
          <>
            <label>
              At least three photos · select a photo to move it first
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => set([...photos, ...e.target.files])}
              />
            </label>
            {photos.map((p, i) => (
              <button
                type="button"
                className="icon"
                key={i}
                onClick={() => set([p, ...photos.filter((x) => x !== p)])}
              >
                <img
                  className="thumb"
                  src={URL.createObjectURL(p)}
                  alt={p.name}
                />
              </button>
            ))}
            {["rc", "insurance", "puc"].map((k) => (
              <label key={k}>
                {k} · {files[k]?.name}
                <input
                  type="file"
                  required={!files[k]}
                  onChange={(e) => docs({ ...files, [k]: e.target.files[0] })}
                />
              </label>
            ))}
          </>
        )}
        {step === 3 && (
          <>
            <img
              className="gallery"
              src={URL.createObjectURL(photos[0])}
              alt={d.model}
            />
            <h3>
              {d.brand} {d.model}
            </h3>
            <p>
              {d.city} · {money(d.daily)} / day
            </p>
            <p>{d.description}</p>
            <p>{d.features}</p>
            <p>{d.rules}</p>
          </>
        )}
        <div className="spread">
          {step > 0 && (
            <button
              className="plain"
              type="button"
              onClick={() => go(step - 1)}
            >
              Back
            </button>
          )}
          <button disabled={busy || (step === 2 && photos.length < 3)}>
            {step === 3 ? "Submit for review" : "Continue"}
          </button>
        </div>
      </form>
    </section>
  );
}
