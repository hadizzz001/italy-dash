
"use client"
import Link from "next/link";
import ExportButton from "../components/ExportExcel";
import { useState, useEffect } from "react";
import { SALE_STATUS, statusClass, moneyRange, when, scentoOneOrderUrl } from "../utils/scentoOneView";
import { customerName, lineMark } from "../utils/orderLines";
import { redirect, useRouter } from 'next/navigation';

/** A click anywhere on a row opens it; buttons, fields and links in the row keep their own job. Ctrl/⌘-click opens a new tab. */
const openRow = (e, href) => {
  if (e.target.closest("a, button, input, select, textarea, label")) return;
  if (window.getSelection()?.toString()) return;
  if (e.ctrlKey || e.metaKey || e.shiftKey) window.open(href, "_blank");
  else window.location.href = href;
};





const page = () => {
  const [allTemp, setTemp] = useState<any>()
  const [updatedNums, setUpdatedNums] = useState({});
  const [submittedPosts, setSubmittedPosts] = useState({});
  const [filterClientName, setFilterClientName] = useState("");
  const [filterReceiptNum, setFilterReceiptNum] = useState("");
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [totals, setTotals] = useState({});
  // SCENTO ONE orders: same database, shown here read-only (app/utils/scentoOne.js).
  const [view, setView] = useState("website");
  const [oneOrders, setOneOrders] = useState<any[] | null>(null);
  const [oneLimit, setOneLimit] = useState(0);
  const [oneError, setOneError] = useState("");
  // The order being cancelled or deleted (its buttons wait).
  const [busy, setBusy] = useState(null);


  const filteredData = allTemp?.filter((post) => {
    const clientMatch = filterClientName
      ? post.cartItems?.fname?.toLowerCase().includes(filterClientName.toLowerCase())
      : true;

    const receiptMatch = filterReceiptNum
      ? post.num?.toLowerCase().includes(filterReceiptNum.toLowerCase())
      : true;

    const postDate = new Date(post.date);
    const from = fromDate ? new Date(fromDate) : null;
    const to = toDate ? new Date(toDate) : null;

    const dateInRange =
      (!from || postDate >= from) &&
      (!to || postDate <= to);

    return clientMatch && receiptMatch && dateInRange;
  });

  // The same filters for SCENTO ONE orders: client name, order number, and whole days from / to.
  const oneFiltered = oneOrders?.filter((o) => {
    const at = new Date(o.createdAt);
    const from = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
    const to = toDate ? new Date(`${toDate}T23:59:59.999`) : null;
    return (
      (!filterClientName || (o.customer?.name || "").toLowerCase().includes(filterClientName.toLowerCase())) &&
      (!filterReceiptNum || (o.number || "").toLowerCase().includes(filterReceiptNum.toLowerCase())) &&
      (!from || at >= from) &&
      (!to || at <= to)
    );
  });
  const onePending = oneOrders ? oneOrders.filter((o) => o.status === "PENDING").length : 0;



  console.log("filteredData", filteredData);



  // Load submitted state from localStorage on mount
  useEffect(() => {
    const storedSubmittedPosts = JSON.parse(localStorage.getItem("submittedPosts")) || {};
    setSubmittedPosts(storedSubmittedPosts);
  }, []);

  const handleInputChange = (id, value) => {
    setUpdatedNums((prev) => ({ ...prev, [id]: value }));
  };

  // Refused because the order was cancelled or deleted meanwhile (for example in
  // SCENTO ONE): it is in the Archive, so it leaves this list.
  const leftForArchive = (status, data, id) => {
    if (status !== 409 || !data?.archived) return false;
    alert(data.error);
    setTemp((prev) => prev.filter((order) => order.id !== id));
    return true;
  };

  const handleUpdate = async (id) => {
    const numToUpdate = updatedNums[id]; // Get the updated number

    if (!numToUpdate) return; // Prevent empty submission

    try {
      const response = await fetch(`/api/order1/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ num: numToUpdate }),
      });

      const result = await response.json();

      if (response.ok) {
        console.log("Receipt number updated:", result);

        // Update state and save to localStorage
        setSubmittedPosts((prev) => {
          const updatedState = { ...prev, [id]: true };
          localStorage.setItem("submittedPosts", JSON.stringify(updatedState));
          return updatedState;
        });
      } else if (!leftForArchive(response.status, result, id)) {
        console.error("Failed to update receipt number:", result);
      }
    } catch (error) {
      console.error("Error updating receipt number:", error);
    }
  };





  // Fetch products and categories on load
  useEffect(() => {
    fetchProducts();
    fetchScentoOne();
    if (new URLSearchParams(window.location.search).get("tab") === "one") setView("one");
  }, []);

  const fetchScentoOne = async () => {
    try {
      const response = await fetch("/api/scento-one-orders", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load the SCENTO ONE orders.");
      setOneOrders(data.orders);
      setOneLimit(data.limit);
      setOneError("");
    } catch (e: any) {
      setOneError(e.message);
    }
  };

  const showView = (v) => {
    setView(v);
    window.history.replaceState(null, "", v === "one" ? "/reservation?tab=one" : "/reservation");
  };

  const fetchProducts = async () => {
    const response = await fetch('/api/order');
    if (response.ok) {
      const data = await response.json();
      setTemp(data);
    } else {
      console.error('Failed to fetch products');
    }
  };




  const handlePaymentUpdate = async (id) => {
    try {
      const response = await fetch(`/api/order/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paid: true }),
      });

      if (response.ok) {
        setTemp((prevOrders) =>
          prevOrders.map((order) =>
            order.id === id ? { ...order, paid: true } : order
          )
        );
      } else if (!leftForArchive(response.status, await response.json().catch(() => ({})), id)) {
        console.error("Failed to update payment status.");
      }
    } catch (error) {
      console.error("Error updating order:", error);
    }
  };

  const handlePaymentUpdate1 = async (id) => {
    try {
      const response = await fetch(`/api/order/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fulfillment: true }),
      });

      if (response.ok) {
        setTemp((prevOrders) =>
          prevOrders.map((order) =>
            order.id === id ? { ...order, fulfillment: true } : order
          )
        );
      } else if (!leftForArchive(response.status, await response.json().catch(() => ({})), id)) {
        console.error("Failed to update fulfillment status.");
      }
    } catch (error) {
      console.error("Error updating order:", error);
    }
  };






  // Cancel or delete: nothing is erased. The order moves to the Archive (shared with
  // SCENTO ONE) and its pieces go back to the stock, once, on the server.
  const archiveOrder = async (post, reason) => {
    const name = customerName(post);
    const question =
      reason === "cancelled"
        ? `Cancel order #${post.oid}${name ? ` of ${name}` : ""}?\n\nIts pieces go back to the stock and the order moves to the Archive.\n\nReason (optional):`
        : `Delete order #${post.oid}${name ? ` of ${name}` : ""}?\n\nFor a test or a double order. Its pieces go back to the stock, and the order is kept in the Archive, marked "Deleted".\n\nReason (optional):`;
    const note = window.prompt(question, "");
    if (note === null) return; // "Cancel" in the box: nothing happens

    setBusy(post.id);
    try {
      const response = await fetch(`/api/order/${post.id}/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, note, seen: (post.userInfo || []).map(lineMark) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        alert(data.error || "It could not be done. Please try again.");
        return;
      }
      setTemp((prev) => prev.filter((order) => order.id !== post.id));
      if (data.stockNote) alert(data.stockNote);
    } catch (error) {
      alert("No connection. Please try again.");
    } finally {
      setBusy(null);
    }
  };









const calculateOrderTotal = async (order) => {
  let orderTotal = 0;

  for (const item of order.userInfo) {
    let price = 0;

    if (item.type === "single" || (item.type === "collection" && !item.selectedSize)) {
      // Single type or collection without size (flat price)
      price = parseFloat(item.discount);
    } else if (item.type === "collection" && item.selectedColor && item.selectedSize) {
      // Collection with size: find price based on selectedColor and selectedSize
      const selectedColor = item.color?.find(c => c.color === item.selectedColor);
      const selectedSize = selectedColor?.sizes?.find(s => s.size === item.selectedSize);
      price = parseFloat(selectedSize?.price || "0");
    }

    const qty = parseInt(item.quantity || 1, 10);
    orderTotal += price * qty;
  }

  const delivery = parseFloat(order.delivery || "0");
  orderTotal += delivery;

  let discountPercent = 0;

  if (order.code) {
    try {
      const res = await fetch(`/api/offer/${order.code}`);
      const data = await res.json();
      discountPercent = data?.per || 0;
    } catch (err) {
      console.error("Discount API failed", err);
    }
  }

  const discountAmount = (orderTotal * discountPercent) / 100;
  return (orderTotal - discountAmount).toFixed(2);
};



  useEffect(() => {
    const fetchTotals = async () => {
      if (!Array.isArray(allTemp)) return;
      const result = {};
      for (const order of allTemp) {
        const total = await calculateOrderTotal(order);
        result[order.oid] = total;
      }
      setTotals(result);
    };

    fetchTotals();
  }, [allTemp]);


  return (
    <div className="container text-[12px]">
      <div className="flex items-center space-x-2 mb-3">
        <button
          type="button"
          onClick={() => showView("website")}
          className={`px-3 py-2 text-sm ${view === "website" ? "bg-black text-white" : "border bg-white"}`}
        >
          Website orders{Array.isArray(allTemp) ? ` (${allTemp.length})` : ""}
        </button>
        <button
          type="button"
          onClick={() => showView("one")}
          className={`px-3 py-2 text-sm ${view === "one" ? "bg-black text-white" : "border bg-white"}`}
        >
          SCENTO ONE orders{oneOrders ? ` (${oneOrders.length})` : ""}
          {onePending > 0 && <span className="ml-2 px-2 rounded bg-yellow-300 text-black">{onePending} pending</span>}
        </button>
        <a href="/archive" className="bg-gray-700 px-3 py-2 text-sm" title="Cancelled and deleted orders, and products removed from orders">
          Archive
        </a>
      </div>
      <div className="flex justify-end items-center space-x-2 mb-4">
        <input
          type="text"
          value={filterClientName}
          onChange={(e) => setFilterClientName(e.target.value)}
          placeholder="Filter by Client Name"
          className="border p-1 text-xs"
        />
        <input
          type="text"
          value={filterReceiptNum}
          onChange={(e) => setFilterReceiptNum(e.target.value)}
          placeholder={view === "one" ? "Filter by Order #" : "Filter by Receipt #"}
          className="border p-1 text-xs"
        />
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="border p-1 text-xs"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="border p-1 text-xs"
        />

        {view === "website" && (
          <div className="text-xs">
            <ExportButton allTemp={allTemp} />
          </div>
        )}
      </div>
      {view === "website" ? (
      <table className="table table-striped table-hover">
        <thead>
          <tr>
            <th scope="col">Order #</th>
            <th scope="col">Receipt #</th>
            <th scope="col">Image</th>
            <th scope="col">Client Name</th>
            <th scope="col">Total Amount</th>
            <th scope="col">Total Items</th>
            <th scope="col">Code</th>
            <th scope="col">Date</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {filteredData?.length > 0 ? (
            filteredData.map((post) => (
              <tr key={post.id} onClick={(e) => openRow(e, `/order?id=${post.id}`)} style={{ cursor: "pointer" }} title="Open this order">
                <td>{post.oid}</td>
                <td>
                  {submittedPosts[post.id] ? (
                    <p>{updatedNums[post.id] || post.num}</p>
                  ) : (
                    <>
                      <input
                        type="text"
                        value={updatedNums[post.id] || post.num || ""}
                        onChange={(e) => handleInputChange(post.id, e.target.value)}
                        placeholder="Enter receipt number"
                        className="border p-1"
                      />
                      <button
                        onClick={() => handleUpdate(post.id)}
                        className="bg-blue-500 text-white p-1 ml-2"
                      >
                        Submit
                      </button>
                    </>
                  )}
                </td>

                <td>
                  <img src={post.userInfo[0].img[0]} width={40} height={40} />
                </td>
                <td>{post.cartItems.fname}</td>
                <td>{totals[post.oid] ? `$${totals[post.oid]}` : "..."}</td>
                <td>
                  {post.userInfo?.reduce(
                    (acc, item) =>
                      acc + (isNaN(item.quantity) ? 0 : Number(item.quantity)),
                    0
                  )}
                </td>
                <td>{post.code}</td>
                <td>{post.date}</td>
                <td className="flex space-x-2">
                  <a
                    className="text-blue-700 bg-black p-1 w-14 h-8 flex items-center justify-center "
                    href={`/order?id=${post.id}`}
                  >
                    View
                  </a>
                  <button
                    onClick={() => archiveOrder(post, "cancelled")}
                    disabled={busy === post.id}
                    className="bg-yellow-500 text-black p-1 w-14 h-8 "
                    title="Cancel the order: its pieces go back to the stock, the order moves to the Archive"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => archiveOrder(post, "deleted")}
                    disabled={busy === post.id}
                    className="bg-red-500 text-white p-1 w-14 h-8 "
                    title="Delete (a test or double order): its pieces go back to the stock, the order is kept in the Archive"
                  >
                    Delete
                  </button>
                  <button
                    className={`p-1 w-14 h-8 ${post.paid ? "bg-blue-500 text-white" : "bg-black text-white"}`}
                    onClick={() => !post.paid && handlePaymentUpdate(post.id)}
                    disabled={post.paid}
                  >
                    {post.paid ? "Paid" : "Unpaid"}
                  </button>
                  <button
                    className={`p-1 w-20 h-8 ${post.fulfillment ? "bg-blue-500 text-white" : "bg-black text-white"}`}
                    onClick={() => !post.fulfillment && handlePaymentUpdate1(post.id)}
                    disabled={post.fulfillment}
                  >
                    {post.fulfillment ? "Fulfilled" : "Unfulfilled"}
                  </button>
                </td>

              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={9} className="text-center">
                No matching records found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      ) : (
        <>
          <p className="text-gray-600 mb-2">
            Orders made in SCENTO ONE, read from the same database. They are only shown here: to approve, reject or cancel one,
            open it in SCENTO ONE. Rejecting or cancelling an order gives its website stock back by itself.
          </p>
          {oneError ? (
            <p className="text-red-600 font-bold">{oneError}</p>
          ) : (
            <table className="table table-striped table-hover">
              <thead>
                <tr>
                  <th scope="col">Order #</th>
                  <th scope="col">Status</th>
                  <th scope="col">Client Name</th>
                  <th scope="col">Salesperson</th>
                  <th scope="col">Total (net)</th>
                  <th scope="col">Total Items</th>
                  <th scope="col">Date</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {!oneOrders ? (
                  <tr>
                    <td colSpan={8} className="text-center">Loading…</td>
                  </tr>
                ) : oneFiltered.length > 0 ? (
                  oneFiltered.map((o) => (
                    <tr key={o.id} onClick={(e) => openRow(e, `/scento-one-order?id=${o.id}`)} style={{ cursor: "pointer" }} title="Open this order">
                      <td className="font-mono">{o.number}</td>
                      <td>
                        <span className={`px-2 py-1 rounded whitespace-nowrap ${statusClass(o.status)}`}>
                          {SALE_STATUS[o.status] || o.status}
                        </span>
                        {o.flags?.length > 0 && (
                          <div className="text-yellow-800 mt-1">
                            {o.flags.length} review note{o.flags.length > 1 ? "s" : ""}
                          </div>
                        )}
                      </td>
                      <td>
                        {o.customer?.name}
                        <div className="text-gray-500">{o.customer?.customerCode ? `ID ${o.customer.customerCode}` : "new customer"}</div>
                      </td>
                      <td>
                        {o.repName}
                        <div className="text-gray-500">{o.repCode}</div>
                      </td>
                      <td>{moneyRange(o.net, o.netHigh)}</td>
                      <td>{o.totalQty}</td>
                      <td>{when(o.createdAt)}</td>
                      <td className="flex space-x-2">
                        <a className="bg-black p-1 w-14 h-8 flex items-center justify-center" href={`/scento-one-order?id=${o.id}`}>
                          View
                        </a>
                        <a
                          className="bg-blue-600 px-2 h-8 flex items-center justify-center whitespace-nowrap"
                          href={scentoOneOrderUrl(o.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open in SCENTO ONE
                        </a>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="text-center">
                      {oneOrders.length ? "No matching records found." : "No SCENTO ONE orders yet."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
          {oneOrders && oneLimit > 0 && oneOrders.length >= oneLimit && (
            <p className="text-gray-600">Showing the newest {oneLimit}. Older orders are in SCENTO ONE.</p>
          )}
        </>
      )}
    </div>

  )
}

export default page