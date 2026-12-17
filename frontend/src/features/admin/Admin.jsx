import React from "react";
import { BarChart, Bar, Tooltip, XAxis, ResponsiveContainer } from "recharts";
import { useData, money, act } from "../../lib/api";
import { Skeleton } from "../../components/ui";
export default function Admin({ user }) {
  const { data } = useData("stats/", user.is_staff);
  if (!user.is_staff) return <section>Staff access required.</section>;
  if (!data) return <Skeleton />;
  return (
    <section>
      <small>Veyra operations</small>
      <h1>{money(data.revenue)} · Completed volume</h1>
      <a
        className="plain"
        href={
          new URL(
            "/admin/",
            new URL(import.meta.env.VITE_API_URL, location.origin),
          ).href
        }
      >
        Open Django administration
      </a>
      <div className="grid">
        {["days", "users", "cities", "vehicles"].map((k, i) => (
          <article className="panel" key={k}>
            <h3>
              {
                [
                  "Bookings per day",
                  "New members",
                  "Top cities",
                  "Popular models",
                ][i]
              }
            </h3>
            <ResponsiveContainer width="100%" height={210}>
              <BarChart data={data[k]}>
                <XAxis
                  dataKey={["day", "day", "vehicle__city", "vehicle__model"][i]}
                />
                <Tooltip />
                <Bar dataKey="total" fill="#1f3a2e" />
              </BarChart>
            </ResponsiveContainer>
          </article>
        ))}
      </div>
      <h2>Pending review · {data.pending.length}</h2>
      {data.pending.map((v) => (
        <article className="panel spread" key={v.id}>
          {v.brand} {v.model} · {v.city}
          <button onClick={() => act("stats/", { id: v.id })}>Approve</button>
          <button
            onClick={() => {
              const reason = prompt("Reason for rejection");
              if (reason) act("stats/", { id: v.id, reason });
            }}
          >
            Reject
          </button>
        </article>
      ))}
    </section>
  );
}
