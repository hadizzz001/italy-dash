"use client"

// One SCENTO ONE sales order, view only. It is managed in SCENTO ONE (approve,
// reject, cancel), which also takes and gives back its website stock.
import { useEffect, useState } from "react";
import { SALE_STATUS, statusClass, money, moneyRange, when, perTeCode, describeMix, scentoOneOrderUrl } from "../utils/scentoOneView";

function Row({ label, value, bold }) {
  return (
    <div className="flex justify-between gap-3 mb-1">
      <span className="text-gray-600">{label}</span>
      <span className={`text-right ${bold ? "font-bold" : ""}`}>{value}</span>
    </div>
  );
}

export default function ScentoOneOrder() {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id") || "";
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      setError("This SCENTO ONE order was not found.");
      return;
    }
    fetch(`/api/scento-one-orders/${id}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not load this order. Please try again.");
        setOrder(data);
      })
      .catch((e) => setError(e.message));
  }, []);

  const back = (
    <a href="/reservation?tab=one" className="inline-block bg-black px-3 py-2 mb-4">
      ← SCENTO ONE orders
    </a>
  );

  if (!order) {
    return (
      <div className="container py-8 text-[14px]">
        {back}
        {error ? <p className="text-red-600 font-bold">{error}</p> : <p>Loading…</p>}
      </div>
    );
  }

  const c = order.customer || {};
  const lines = order.lines || [];
  const mixes = order.mixes || [];
  const flags = order.flags || [];
  const taken = order.stockTaken || [];
  const history = order.statusHistory || [];

  return (
    <div className="bg-gray-100 min-h-screen py-8 text-[14px]">
      <div className="container mx-auto px-4">
        {back}

        <div className="flex flex-wrap items-center gap-3 mb-2">
          <h1 className="text-xl font-bold font-mono m-0">{order.number}</h1>
          <span className={`px-2 py-1 rounded ${statusClass(order.status)}`}>{SALE_STATUS[order.status] || order.status}</span>
          <a href={scentoOneOrderUrl(order.id)} target="_blank" rel="noopener noreferrer" className="bg-blue-600 px-3 py-2 rounded">
            Open in SCENTO ONE
          </a>
        </div>
        <p className="text-gray-600 mb-4">
          SCENTO ONE sales order · requested {order.requestDate} by {order.repCode} — {order.repName} · received {when(order.createdAt)}.
          To approve, reject or cancel it, open it in SCENTO ONE.
        </p>

        {flags.length > 0 && (
          <div className="bg-yellow-100 border border-yellow-300 rounded p-3 mb-4">
            <b>Review notes</b>
            <ul className="list-disc ml-5 mb-0">
              {flags.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-4">
          <div className="col-md-8">
            <div className="bg-white rounded-lg shadow-md p-6 mb-4">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="text-left font-semibold">SDI code</th>
                    <th className="text-left font-semibold">Product</th>
                    <th className="text-right font-semibold">Qty</th>
                    <th className="text-right font-semibold">Price</th>
                    <th className="text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l, i) => (
                    <tr key={`l${i}`} className="border-t">
                      <td className="py-3">
                        <span className="font-mono font-bold px-2 py-1 bg-yellow-200 rounded whitespace-nowrap">
                          {l.sku}
                          {l.perTeRef ? ` / ${perTeCode(l.perTeRef)}` : ""}
                        </span>
                      </td>
                      <td className="py-3">
                        {l.description}
                        {l.comment && <div className="text-gray-500">Comment: {l.comment}</div>}
                      </td>
                      <td className="py-3 text-right">{l.quantity}</td>
                      <td className="py-3 text-right">{money(l.unitPrice)}</td>
                      <td className="py-3 text-right">{money(l.quantity * l.unitPrice)}</td>
                    </tr>
                  ))}
                  {mixes.map((m, i) => (
                    <tr key={`m${i}`} className="border-t">
                      <td className="py-3">
                        <span className="px-2 py-1 bg-gray-200 rounded">Mixed</span>
                      </td>
                      <td className="py-3">
                        {m.brand} · {m.collection} — {describeMix(m)}
                        {m.comments && <div className="text-gray-500">Comments: {m.comments}</div>}
                        <div className="text-gray-500">Office to choose the SKUs</div>
                      </td>
                      <td className="py-3 text-right">{m.quantity}</td>
                      <td className="py-3 text-right">{moneyRange(m.unitLow, m.unitHigh)}</td>
                      <td className="py-3 text-right">{moneyRange(m.quantity * m.unitLow, m.quantity * m.unitHigh)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-4 border-t pt-3">
                <Row label="Ordered quantity" value={`${order.totalQty} pcs`} />
                <Row label="Gross" value={moneyRange(order.gross, order.grossHigh)} />
                <Row label={`Discount (${order.discountPct}%)`} value={moneyRange(order.discount, order.discountHigh)} />
                <Row label="Net" value={moneyRange(order.net, order.netHigh)} bold />
              </div>

              <p className="text-gray-600 mt-3 mb-0">
                {taken.length
                  ? `Website stock taken: ${taken.map((t) => `${t.sku} × ${t.quantity}`).join(", ")}${
                      order.stockReturnedAt ? ` · given back on ${when(order.stockReturnedAt)}` : ""
                    }.`
                  : "This order took no website stock."}
                {mixes.length > 0 && " Mixed assortments take no website stock: lower it in All Products when the SKUs are chosen."}
              </p>
            </div>
          </div>

          <div className="col-md-4">
            <div className="bg-white rounded-lg shadow-md p-6 mb-4">
              <h2 className="text-lg font-semibold mb-3">Customer</h2>
              <Row label="Name" value={c.name || "—"} />
              <Row label="Customer ID" value={c.customerCode || "new customer (typed by hand)"} />
              <Row label="Mobile" value={c.mobile || "—"} />
              <Row label="Contact" value={c.contact || "—"} />
              <Row label="Area" value={c.territory || "—"} />
              <Row label="Address" value={c.address || "—"} />
            </div>

            <div className="bg-white rounded-lg shadow-md p-6 mb-4">
              <h2 className="text-lg font-semibold mb-3">Order</h2>
              <Row label="Payment" value={order.paymentRequest || "—"} />
              <Row label="Stand" value={order.standQuantity ? `${order.standQuantity} × ${order.standCapacity}-piece stand` : "None"} />
              <div className="mt-2">
                <span className="text-gray-600">Delivery instructions</span>
                <p className="whitespace-pre-wrap mb-0">{order.notes || "—"}</p>
              </div>
            </div>

            {history.length > 0 && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-lg font-semibold mb-3">History</h2>
                <ul className="mb-0 pl-0 list-none">
                  {history.map((h, i) => (
                    <li key={i} className="mb-2">
                      <b>{SALE_STATUS[h.status] || h.status}</b> · {when(h.at)} · {h.byName}
                      {h.note && <div className="text-gray-600">{h.note}</div>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
