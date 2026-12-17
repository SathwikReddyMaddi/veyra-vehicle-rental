import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useData, money } from "../../lib/api";
import { Skeleton, Empty } from "../../components/ui";
import { Card, saved } from "./Home";
export default function Fleet({ user }) {
  const [params, set] = useSearchParams(),
    q = Object.fromEntries(params),
    [limit, more] = useState(9);
  const { data: all = [] } = useData("vehicles/"),
    { data: f, isLoading } = useData(
      "vehicles/" +
        (q.start && q.end
          ? "?" + new URLSearchParams({ start: q.start, end: q.end })
          : ""),
    );
  function change(k, x) {
    if (x) params.set(k, x);
    else params.delete(k);
    set(params, { replace: true });
  }
  const fields = "city kind brand category fuel transmission seats year".split(
    " ",
  );
  const results = f
    ?.filter(
      (v) =>
        fields.every((k) => !q[k] || String(v[k]) === q[k]) &&
        v.daily <= Number(q.max || 50000) &&
        v.daily >= Number(q.min || 0) &&
        (v.rating || 0) >= Number(q.rating || 0) &&
        (!q.instant || v.instant) &&
        (!q.delivery || v.delivery) &&
        (!q.saved || saved(user).includes(v.id)),
    )
    .sort((a, b) =>
      q.sort === "daily"
        ? a.daily - b.daily
        : q.sort === "expensive"
          ? b.daily - a.daily
          : q.sort
            ? b[q.sort] - a[q.sort]
            : 0,
    );
  return (
    <section>
      <div className="eyebrow">The collection</div>
      <h1>{q.saved ? "Saved rides" : "Explore vehicles"}</h1>
      <div className="panel">
        <div className="filters">
          {fields.map((k) => (
            <label key={k}>
              {k === "kind" ? "Type" : k}
              <select
                value={q[k] || ""}
                onChange={(e) => change(k, e.target.value)}
              >
                <option value="">All</option>
                {[...new Set(all.map((v) => v[k]))].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
          {["start", "end"].map((k) => (
            <label key={k}>
              {k} · IST
              <input
                type="datetime-local"
                value={q[k] || ""}
                onChange={(e) => change(k, e.target.value)}
              />
            </label>
          ))}
        </div>
        <div className="spread">
          {["instant", "delivery", "saved"].map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={!!q[k]}
                onChange={(e) => change(k, e.target.checked ? "yes" : "")}
              />
              {k}
            </label>
          ))}
          <label>
            Minimum
            <input
              type="number"
              min="0"
              value={q.min || ""}
              onChange={(e) => change("min", e.target.value)}
            />
          </label>
          <label>
            Up to {money(q.max || 50000)}
            <input
              type="range"
              min="500"
              max="50000"
              step="100"
              value={q.max || 50000}
              onChange={(e) => change("max", e.target.value)}
            />
          </label>
          <label>
            Rating
            <select
              value={q.rating || 0}
              onChange={(e) => change("rating", e.target.value)}
            >
              {[0, 3, 4, 4.5, 5].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <button className="plain" onClick={() => set({})}>
            Clear filters
          </button>
        </div>
      </div>
      <div className="spread tabs">
        <strong>{results?.length || 0} vehicles</strong>
        <div className="actions">
          <label>
            Sort
            <select
              value={q.sort || ""}
              onChange={(e) => change("sort", e.target.value)}
            >
              {Object.entries({
                "": "Featured",
                daily: "Lowest price",
                expensive: "Highest price",
                rating: "Rating",
                id: "Newest",
                popularity: "Popularity",
              }).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <button onClick={() => change("list", q.list ? "" : "yes")}>
            {q.list ? "Grid" : "List"} view
          </button>
        </div>
      </div>
      {isLoading ? (
        <Skeleton />
      ) : results?.length ? (
        <div className={q.list ? "list" : "grid"}>
          {results.slice(0, limit).map((v) => (
            <Card v={v} user={user} key={v.id} />
          ))}
        </div>
      ) : (
        <Empty>Try different dates or clear the filters.</Empty>
      )}
      {results?.length > limit && (
        <button onClick={() => more(limit + 9)}>Show more</button>
      )}
    </section>
  );
}
