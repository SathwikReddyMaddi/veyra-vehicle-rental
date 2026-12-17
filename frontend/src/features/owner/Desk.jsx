import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { BarChart, Bar, Tooltip, XAxis, ResponsiveContainer } from "recharts";
import { DayPicker } from "react-day-picker";
import { act, api, client, money, useData, toast } from "../../lib/api";
import { Empty, Skeleton, Dates, Modal } from "../../components/ui";
import { Bill } from "../booking/Trip";
import { format } from "date-fns";
const stamp = (x) => format(new Date(x), "dd MMM yyyy, HH:mm");
function Detail({ b, user }) {
  const host = b.owner === user.id,
    url = "bookings/" + b.id + "/",
    [d, set] = useState({
      start: format(new Date(b.start), "yyyy-MM-dd'T'HH:mm"),
      end: format(new Date(b.end), "yyyy-MM-dd'T'HH:mm"),
    }),
    [confirm, toggle] = useState(false);
  const send = (action, data = {}) =>
    act(url + action + "/", data, "Trip updated");
  function textForm(action) {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          let form = e.target;
          if (
            await send(action, {
              text: form.text.value,
              stars: Number(form.stars?.value),
              owner_rating: Number(form.owner_rating?.value),
            })
          )
            form.reset();
        }}
      >
        {action === "review" &&
          ["stars", "owner_rating"].map((k) => (
            <label key={k}>
              {k.replace("_", " ")}
              <select name={k}>
                {[5, 4, 3, 2, 1].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
        <textarea
          required
          name="text"
          aria-label={action}
          placeholder="Write here"
        />
        <button>
          {action === "review" ? "Publish review" : "Send " + action}
        </button>
      </form>
    );
  }
  return (
    <section className="narrow">
      <div className="eyebrow">
        Booking #{b.id} · {b.status}
      </div>
      <h1>{b.title}</h1>
      <div className="panel">
        <QRCodeSVG value={"VEYRA-" + b.id} size={100} />
        <p>
          {b.city} · {b.name}
        </p>
        <p>
          {stamp(b.start)} — {stamp(b.end)}
        </p>
        <p>{b.options.delivery ? b.options.address : "Self pick-up"}</p>
        <Bill bill={b.bill} />
        <p>Refund · {money(b.refund)}</p>
        <div className="actions">
          <button
            onClick={async () => {
              const file = await api.get(url + "invoice/", {
                responseType: "blob",
              });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(file);
              a.download = "Veyra-" + b.id + ".pdf";
              a.click();
            }}
          >
            Download invoice
          </button>
          <Link to={"/support?trip=" + b.id}>Get help</Link>
        </div>
      </div>
      {host
        ? (
            {
              Pending: ["Confirmed", "Rejected"],
              Confirmed: ["Active"],
              Active: ["Completed"],
            }[b.status] || []
          ).map((x) => (
            <button key={x} onClick={() => send(x)}>
              {
                {
                  Confirmed: "Accept",
                  Rejected: "Decline",
                  Active: "Mark picked up",
                  Completed: "Complete trip",
                }[x]
              }
            </button>
          ))
        : ["Pending", "Confirmed", "Active"].includes(b.status) && (
            <details>
              <summary>Change your trip</summary>
              <Dates value={d} set={set} />
              <p>
                Changes automatically adjust your demo payment. For extensions,
                change only the return.
              </p>
              <div className="actions">
                <button onClick={() => send("modify", d)}>Update dates</button>
                {b.status !== "Active" && (
                  <button className="plain" onClick={() => toggle(true)}>
                    Cancel booking
                  </button>
                )}
              </div>
            </details>
          )}
      {confirm && (
        <Modal close={() => toggle(false)}>
          <h3>Cancel this trip?</h3>
          <p>
            Confirmed trips within 24 hours of pick-up receive the deposit and
            half the remaining amount. Otherwise you receive a full refund.
          </p>
          <button
            onClick={() => {
              send("cancel");
              toggle(false);
            }}
          >
            Confirm cancellation
          </button>
        </Modal>
      )}
      {b.review ? (
        <article>
          <h3>{b.review.stars} ★ · Review</h3>
          {b.review.comment}
          <p>{b.review.reply}</p>
          {host && !b.review.reply && textForm("reply")}
        </article>
      ) : (
        !host && b.status === "Completed" && textForm("review")
      )}
      <hr />
      <h3>Trip messages</h3>
      {b.messages.map((m, i) => (
        <p key={i}>
          {m.sender === user.id ? "You" : host ? "Guest" : "Host"} · {m.text}
        </p>
      ))}
      {textForm("message")}
    </section>
  );
}
function Garage({ v, rows }) {
  async function update(d) {
    try {
      if (d) await api.patch("vehicles/" + v.id + "/", d);
      else await api.delete("vehicles/" + v.id + "/");
      client.invalidateQueries();
      toast("Garage updated");
    } catch {}
  }
  return (
    <article className="panel">
      <small>
        {v.status} · {rows.length} trips
      </small>
      <h3>
        {v.brand} {v.model}
      </h3>
      {v.reason}
      <p>
        {money(v.daily)} / day ·{" "}
        {money(rows.reduce((s, x) => s + (x.payout || 0), 0))} earned
      </p>
      <details>
        <summary>Edit & calendar</summary>
        <DayPicker
          disabled={[
            ...v.blocked.map((x) => new Date(x)),
            ...rows
              .filter((b) =>
                ["Pending", "Confirmed", "Active"].includes(b.status),
              )
              .map((b) => ({ from: new Date(b.start), to: new Date(b.end) })),
          ]}
        />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            update({
              daily: e.target.daily.value,
              blocked: e.target.blocked.value
                .split(",")
                .map((x) => x.trim())
                .filter(Boolean),
            });
          }}
        >
          <label>
            Daily price
            <input
              required
              min="1"
              type="number"
              name="daily"
              defaultValue={v.daily}
            />
          </label>
          <label>
            Blocked dates (YYYY-MM-DD, comma separated)
            <input name="blocked" defaultValue={v.blocked.join(",")} />
          </label>
          <button>Resubmit for review</button>
        </form>
      </details>
      <div className="spread">
        <button onClick={() => update({ pause: true })}>Pause</button>
        <button
          className="plain"
          onClick={() => {
            if (window.confirm("Delete this listing?")) update();
          }}
        >
          Delete
        </button>
      </div>
    </article>
  );
}
export default function Desk({ user, path }) {
  const { id } = useParams(),
    host = path === "owner",
    [tab, set] = useState("Upcoming"),
    { data: trips, isLoading } = useData("bookings/", true, 10000),
    { data: vehicles = [] } = useData("vehicles/?mine=1", host);
  if (isLoading) return <Skeleton />;
  if (id) {
    const b = trips?.find((x) => x.id === Number(id));
    return b ? <Detail b={b} user={user} /> : <Empty>Trip unavailable</Empty>;
  }
  const rows =
      trips?.filter((b) => (host ? b.owner : b.renter) === user.id) || [],
    list = rows.filter((b) =>
      tab === "Upcoming"
        ? ["Confirmed", "Pending"].includes(b.status)
        : tab === "Cancelled"
          ? ["Cancelled", "Rejected"].includes(b.status)
          : tab === b.status,
    );
  return (
    <section>
      <h1>{host ? "Host desk" : "My trips"}</h1>
      {host && (
        <>
          <h3>
            {money(rows.reduce((s, b) => s + (b.payout || 0), 0))} · Demo
            payouts
          </h3>
          <ResponsiveContainer width="100%" height={170}>
            <BarChart data={rows.filter((x) => x.payout)}>
              <XAxis dataKey="id" />
              <Tooltip />
              <Bar dataKey="payout" fill="#b8965a" />
            </BarChart>
          </ResponsiveContainer>
          <div className="grid">
            {vehicles.map((v) => (
              <Garage
                key={v.id}
                v={v}
                rows={rows.filter((b) => b.vehicle === v.id)}
              />
            ))}
          </div>
          <Link className="plain" to="/list">
            List another vehicle
          </Link>
        </>
      )}
      <div className="actions tabs">
        {["Upcoming", "Active", "Completed", "Cancelled"].map((x) => (
          <button
            className={tab === x ? "" : "outline"}
            key={x}
            onClick={() => set(x)}
          >
            {x}
          </button>
        ))}
      </div>
      {!list.length && <Empty>No trips in this view.</Empty>}
      {list.map((b) => (
        <Link key={b.id} className="panel spread" to={"/bookings/" + b.id}>
          <div>
            <small>
              #{b.id} · {b.status}
            </small>
            <h3>{b.title}</h3>
            {stamp(b.start)} · {b.city}
          </div>
          <strong>{money(host && b.payout ? b.payout : b.bill.Total)} →</strong>
        </Link>
      ))}
    </section>
  );
}
