"use client"

// Archive: website orders that were cancelled or deleted, and products removed
// from orders. Nothing is erased (app/utils/orderLines.js); SCENTO ONE shows the
// same archive. A click on a row opens the order.
import { useEffect, useMemo, useState } from "react";
import { ARCHIVE_WORDS, archiveRows, customerName } from "../utils/orderLines";
import { when } from "../utils/scentoOneView";
import { extractSku } from "../utils/sku";

const BADGE = {
  cancelled: "bg-red-100 text-red-800",
  deleted: "bg-gray-200 text-gray-800",
  line: "bg-yellow-200 text-yellow-900",
};

/** A click anywhere on a row opens it; Ctrl/⌘-click opens a new tab. */
const openRow = (e, href) => {
  if (e.target.closest("a, button, input, select, textarea, label")) return;
  if (window.getSelection()?.toString()) return;
  if (e.ctrlKey || e.metaKey || e.shiftKey) window.open(href, "_blank");
  else window.location.href = href;
};

export default function Archive() {
  const [orders, setOrders] = useState(null);
  const [limit, setLimit] = useState(0);
  const [error, setError] = useState("");
  const [show, setShow] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    fetch("/api/archive", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not load the archive. Please try again.");
        setOrders(data.orders);
        setLimit(data.limit);
      })
      .catch((e) => setError(e.message));
  }, []);

  const rows = useMemo(() => archiveRows(orders || []), [orders]);
  const words = q.trim().toLowerCase();
  const shown = rows.filter((r) => {
    if (show && r.kind !== show) return false;
    if (!words) return true;
    const o = r.order;
    const lines = r.line ? [r.line] : o.userInfo || [];
    return [customerName(o), o.cartItems?.phone, String(o.oid), o.num, r.by, r.note, ...lines.flatMap((l) => [l?.title, extractSku(l)])].some((s) =>
      String(s || "").toLowerCase().includes(words),
    );
  });
  const count = (kind) => rows.filter((r) => r.kind === kind).length;
  const tab = (kind, label) => (
    <button type="button" onClick={() => setShow(kind)} className={`px-3 py-2 text-sm ${show === kind ? "bg-black text-white" : "border bg-white"}`}>
      {label}
    </button>
  );

  return (
    <div className="container text-[12px] pt-10">
      <h1 className="text-xl font-bold mb-1">Archive</h1>
      <p className="text-gray-600 mb-3">
        Website orders that were cancelled or deleted, and products removed from orders. Nothing is erased, and their pieces went back to the stock. SCENTO ONE shows the same archive.
      </p>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        {tab("", `Everything (${rows.length})`)}
        {tab("cancelled", `Cancelled orders (${count("cancelled")})`)}
        {tab("deleted", `Deleted orders (${count("deleted")})`)}
        {tab("line", `Removed products (${count("line")})`)}
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Client, phone, order #, product, reason"
          className="border p-1 text-xs ml-auto"
          style={{ minWidth: 240 }}
        />
      </div>

      {error ? (
        <p className="text-red-600 font-bold">{error}</p>
      ) : (
        <table className="table table-striped table-hover">
          <thead>
            <tr>
              <th scope="col">When</th>
              <th scope="col">What</th>
              <th scope="col">Order #</th>
              <th scope="col">Client Name</th>
              <th scope="col">Products</th>
              <th scope="col">Reason</th>
            </tr>
          </thead>
          <tbody>
            {!orders ? (
              <tr>
                <td colSpan={6} className="text-center">Loading…</td>
              </tr>
            ) : shown.length > 0 ? (
              shown.map((r) => {
                const o = r.order;
                return (
                  <tr key={r.key} onClick={(e) => openRow(e, `/order?id=${o.id}`)} style={{ cursor: "pointer" }} title="Open this order">
                    <td className="whitespace-nowrap">
                      {when(r.at)}
                      <div className="text-gray-500">{r.by}</div>
                    </td>
                    <td>
                      <span className={`px-2 py-1 rounded whitespace-nowrap ${BADGE[r.kind]}`}>{ARCHIVE_WORDS[r.kind]}</span>
                    </td>
                    <td>
                      {o.oid}
                      <div className="text-gray-500">{o.date}</div>
                    </td>
                    <td>
                      {customerName(o) || "—"}
                      <div className="text-gray-500">{o.cartItems?.phone}</div>
                    </td>
                    <td>
                      {r.line ? (
                        <>
                          <span className="font-mono font-bold mr-2 px-1 bg-yellow-200 rounded">{extractSku(r.line) || "NO CODE"}</span>
                          {r.line.quantity} × {r.line.title}
                          {(r.line.selectedColor || r.line.selectedSize) && (
                            <div className="text-gray-500">{[r.line.selectedColor, r.line.selectedSize].filter(Boolean).join(" · ")}</div>
                          )}
                        </>
                      ) : (
                        <>
                          {(o.userInfo || []).map((l) => `${l.quantity} × ${l.title}`).join(", ")}
                          <div className="text-gray-500">Total ${o.total}</div>
                        </>
                      )}
                    </td>
                    <td>
                      {r.note || "—"}
                      {r.kind !== "line" && o.archived?.stockNote && <div className="text-red-700">{o.archived.stockNote}</div>}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} className="text-center">
                  {rows.length ? "No matching records found." : "Cancelled and deleted orders, and products removed from orders, appear here."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
      {orders && limit > 0 && orders.length >= limit && <p className="text-gray-600">Showing the newest {limit} orders. Older ones are in the Backup.</p>}
    </div>
  );
}
