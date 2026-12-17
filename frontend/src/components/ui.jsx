import React, { useEffect, useState } from "react";
import { X, Star } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { format, addDays } from "date-fns";

export function Modal({ children, close }) {
  const ref = React.useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <button aria-label="Close" className="icon right" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  );
}
export function Toast() {
  let [s, set] = useState("");
  useEffect(() => {
    let t;
    function show(e) {
      set(e.detail);
      clearTimeout(t);
      t = setTimeout(() => set(""), 4000);
    }
    window.addEventListener("toast", show);
    return () => window.removeEventListener("toast", show);
  }, []);
  return (
    s && (
      <aside className="toast" role="status">
        {s}
      </aside>
    )
  );
}
export const Skeleton = () => <section className="skeleton">V E Y R A</section>;
export const Stars = ({ n }) => (
  <span>
    <Star size={15} fill="#b8965a" color="#b8965a" />{" "}
    {n ? Number(n).toFixed(1) : "New"}
  </span>
);
export const date = (i) =>
  format(addDays(new Date(), i), "yyyy-MM-dd") + "T10:00";
export function Dates({ value, set, busy = [], blocked = [] }) {
  const [open, toggle] = useState(false),
    [range, pick] = useState();
  return (
    <>
      <div className="row">
        {["start", "end"].map((k, i) => (
          <label key={k}>
            {i ? "Return" : "Pick-up"} · IST
            <input
              required
              type="datetime-local"
              value={value[k] || ""}
              onChange={(e) => set({ ...value, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <button type="button" className="plain" onClick={() => toggle(!open)}>
        {open ? "Hide" : "View"} availability calendar
      </button>
      {open && (
        <DayPicker
          mode="range"
          selected={range}
          disabled={[
            { before: new Date() },
            ...blocked.map((x) => new Date(x + "T00:00")),
            ...busy.map((x) => ({
              from: new Date(x.start),
              to: new Date(x.end),
            })),
          ]}
          onSelect={(r) => {
            pick(r);
            if (r?.to)
              set({
                ...value,
                start: format(r.from, "yyyy-MM-dd") + "T10:00",
                end: format(r.to, "yyyy-MM-dd") + "T10:00",
              });
          }}
        />
      )}
    </>
  );
}
export function Picture({ src, alt = "" }) {
  return (
    <img
      loading="lazy"
      src={src}
      alt={alt}
      onError={(e) => {
        const img = e.currentTarget;
        if (img.src.endsWith("/mark.svg")) return;
        img.src = "/mark.svg";
      }}
    />
  );
}
export function Empty({ children }) {
  return (
    <article className="empty">
      <img width="50" src="/mark.svg" alt="" />
      <p>{children}</p>
    </article>
  );
}
