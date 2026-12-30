"use client"

import React from 'react'
import { useSearchParams } from 'next/navigation'
import { useState, useEffect } from "react";
import { extractSku, onHold } from '../utils/sku';
import { perTeStaffLabel } from '../utils/perTeCodes';
import { ARCHIVE_WORDS, isArchived, lineMark } from '../utils/orderLines';
import { when } from '../utils/scentoOneView';




const page = () => {
  const [allTemp1, setTemp1] = useState()
  const searchParams = useSearchParams()
  const search = searchParams.get('id') 
  const [showModal, setShowModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [allProducts, setAllProducts] = useState([]);
  const [availableColors, setAvailableColors] = useState([]);
  const [availableSizes, setAvailableSizes] = useState([]);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
    const [totalAmount, setTotalAmount] = useState(null)
  const [editableData, setEditableData] = useState({
    fname: allTemp1?.cartItems?.fname || '',
    lname: allTemp1?.cartItems?.lname || '',
    phone: allTemp1?.cartItems?.phone || '',
    city: allTemp1?.cartItems?.city || '',
    address: allTemp1?.cartItems?.address || '',
    apt: allTemp1?.cartItems?.apt || '', 
  });
  const [remark, setRemark] = useState({ 
    apt: allTemp1?.remark || ''
  });
  // Cancelling, deleting or removing a product is on its way (the buttons wait).
  const [working, setWorking] = useState(false);
  // Cancelled or deleted: kept in the Archive, and no longer changed.
  const gone = isArchived(allTemp1) ? allTemp1.archived : null;




  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await fetch(`/api/order/${search}`);
        if (response.ok) {
          const data = await response.json();
          setTemp1(data); 

          setEditableData({
            fname: data?.cartItems?.fname || '',
            lname: data?.cartItems?.lname || '',
            phone: data?.cartItems?.phone || '',
            city: data?.cartItems?.city || '',
            address: data?.cartItems?.address || '',
            apt: data?.cartItems?.apt || ''
          });
          setRemark(data?.remark || '');
        } else {
          console.error('Failed to fetch products');
        }
      } catch (error) {
        console.error('Error fetching products:', error);
      }
    };

    fetchProducts();
  }, []);


  // Handle change for inputs
  const handleFieldChange = (field, value) => {
    setEditableData(prev => ({ ...prev, [field]: value }));
  };

  // Handle save of edited fields
  const handleSaveCustomerDetails = async () => {
    console.log("Saving customer details:", editableData);


    try {
      const response = await fetch(`/api/order/${search}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          cartItems: editableData,
          remark
         }),
      });

      if (response.ok) {
        console.log("Done!");

      } else {
        const data = await response.json().catch(() => ({}));
        alert(data.error || "It could not be saved. Please try again.");
        if (data.archived) window.location.replace("/order?id=" + search);
      }
    } catch (error) {
      console.error("Error updating order:", error);
    }





  };







  const handleAddProduct = async () => {
    if (!selectedProduct || qty < 1) return;

    // Still open? An order cancelled meanwhile (for example in SCENTO ONE) takes no more stock.
    const fresh = await fetch(`/api/order/${search}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!fresh) {
      alert("No connection. Please try again.");
      return;
    }
    if (isArchived(fresh)) {
      alert(`Order #${fresh.oid} was ${fresh.archived.reason === "deleted" ? "deleted" : "cancelled"} meanwhile (it is in the Archive): nothing was added.`);
      window.location.replace(`/order?id=${search}`);
      return;
    }

    const id = selectedProduct.id || selectedProduct._id;
    let stockUrl = '';
    let body = '';

    if (selectedProduct.type === "single") {
      stockUrl = `/api/stock`;
      body = `${id},${qty}`;
    } else if (selectedProduct.color && selectedProduct.color[0].sizes) {
      stockUrl = `/api/stock2`;
      body = `${id},${selectedColor},${selectedSize},${qty}`;
    } else {
      stockUrl = `/api/stock1`;
      body = `${id},${selectedColor},${qty}`;
    }

    try {
      const stockResponse = await fetch(stockUrl, {
        method: "PATCH",
        headers: {
          "Content-Type": "text/plain"
        },
        body
      });

      if (!stockResponse.ok) {
        const errorText = await stockResponse.text();
        alert(`Stock update failed: ${errorText || stockResponse.statusText}`);
        return;
      }
    } catch (error) {
      alert(`Error connecting to stock API: ${error.message}`);
      return;
    }

    // Update the order if stock update succeeded
    const newItem = {
      ...selectedProduct, // spread the product properties
      quantity: qty,
      selectedColor,
      selectedSize,
    };


    try {
      const response = await fetch(`/api/order3/${search}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ newItem }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        alert(`${data.error || "The product could not be added to the order."}\n\n${qty} piece(s) of ${selectedProduct.title} were already taken from the stock: correct the stock on the product's page.`);
      }
    } catch (error) {
      alert(`Order update failed: ${error.message}`);
    }

    setShowModal(false);
    window.location.replace(`/order?id=${search}`);
  };







  const calculateFinalTotal = () => {
    if (allTemp1 && allTemp1.userInfo) {
      const result = allTemp1.userInfo.reduce(
        (acc, post) => {
          const price = post.price;
          const qty = post.quantity;
          acc.totalPrice += isNaN(price) || isNaN(qty) ? 0 : price * qty;
          acc.totalItems += isNaN(qty) ? 0 : qty;
          return acc;
        },
        { totalPrice: 0, totalItems: 0 }
      );

      return result;
    }

    return { totalPrice: 0, totalItems: 0 };
  };
  const finalTotal = calculateFinalTotal();
 


  const fetchAvailableProducts = async () => {
    const res = await fetch('/api/products');
    const data = await res.json();

    const inStock = data.filter(product => {
      if (onHold(product)) return false; // not for sale now, whatever is left

      if (product.type === 'single') {
        return product.stock > 0;
      }

      if (product.type === 'collection') {
        return product.color.some(c => c.qty > 0 || (c.sizes && c.sizes.some(s => s.qty > 0)));
      }

      return false;
    });

    setAllProducts(inStock);
  };


  const handleProductChange = (product) => {
    setSelectedProduct(product);
    setSelectedColor('');
    setSelectedSize('');

    if (product.type === 'collection') {
      const hasSizes = product.color[0]?.sizes;
      setAvailableColors(product.color.map(c => c.color));

      if (hasSizes) {
        // wait until color is selected to fetch sizes
        setAvailableSizes([]);
      }
    } else {
      setAvailableColors([]);
      setAvailableSizes([]);
    }
  };

  const handleColorChange = (color) => {
    setSelectedColor(color);
    const colorObj = selectedProduct.color.find(c => c.color === color);

    if (colorObj?.sizes) {
      setAvailableSizes(colorObj.sizes.map(s => s.size));
    } else {
      setAvailableSizes([]);
    }
  };




  // Remove one product: on the server, its pieces go back to the stock and the line
  // is kept in the Archive (the order's "removed" list). Nothing is erased.
  const handleDeleteOrder = async (item, idx) => {
    const confirmDelete = window.confirm(`Remove ${item.quantity} × ${item.title} from this order?\n\nIts pieces go back to the stock; the line is kept in the Archive.`);
    if (!confirmDelete) return;

    setWorking(true);
    try {
      const response = await fetch(`/api/order/${search}/line`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ index: idx, seen: lineMark(item) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        alert(data.error || "It could not be removed. Please try again.");
        return;
      }
      if (data.stockNote) alert(data.stockNote);
      window.location.replace("/order?id=" + search);
    } catch (error) {
      alert("No connection. Please try again.");
    } finally {
      setWorking(false);
    }
  };

  // Cancel or delete the whole order: it moves to the Archive (shared with SCENTO ONE)
  // and its pieces go back to the stock, once, on the server.
  const handleArchive = async (reason) => {
    const question =
      reason === "cancelled"
        ? `Cancel order #${allTemp1.oid}?\n\nIts pieces go back to the stock and the order moves to the Archive.\n\nReason (optional):`
        : `Delete order #${allTemp1.oid}?\n\nFor a test or a double order. Its pieces go back to the stock, and the order is kept in the Archive, marked "Deleted".\n\nReason (optional):`;
    const note = window.prompt(question, "");
    if (note === null) return; // "Cancel" in the box: nothing happens

    setWorking(true);
    try {
      const response = await fetch(`/api/order/${search}/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason, note, seen: (allTemp1.userInfo || []).map(lineMark) }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        alert(data.error || "It could not be done. Please try again.");
        return;
      }
      if (data.stockNote) alert(data.stockNote);
      window.location.replace("/order?id=" + search);
    } catch (error) {
      alert("No connection. Please try again.");
    } finally {
      setWorking(false);
    }
  };



  const handleRemarkChange = (event) => { 
  setRemark(event.target.value);
};







const calculateOrderTotal = async (orders) => {
  let grandTotal = 0;

  for (const order of orders) {
    let orderTotal = 0;

    for (const item of order.userInfo) {
      let price = 0;

      if (item.type === "single" || (item.type === "collection" && !item.selectedSize)) {
        price = parseFloat(item.discount);
      } else if (item.type === "collection" && item.selectedColor && item.selectedSize) {
        const selectedColor = item.color.find(c => c.color === item.selectedColor);

        const selectedSize = selectedColor?.sizes?.find(
          s => s.size === item.selectedSize
        );

        price = parseFloat(selectedSize?.price || "0");
      }

      const qty = parseInt(item.quantity || 1, 10);
      orderTotal += price * qty;
    }

    // Add delivery fee
    const delivery = parseFloat(order.delivery || "0");
    orderTotal += delivery;

    // Apply discount if applicable
    let discountPercent = 0;
    if (order.code) {
      try {
        const res = await fetch(`/api/offer/${order.code}`);
        const data = await res.json();
        discountPercent = data?.per || 0;
      } catch (error) {
        console.error("Failed to fetch discount:", error);
      }
    }

    const discountAmount = (orderTotal * discountPercent) / 100;
    const finalTotal = orderTotal - discountAmount;

    grandTotal += finalTotal;
  }

  return grandTotal.toFixed(2);
};



  useEffect(() => {
    const fetchTotal = async () => {
      if (allTemp1) {
        const total = await calculateOrderTotal([allTemp1]);
        setTotalAmount(total);
      }
    };

    fetchTotal();
  }, [allTemp1]);




  return (
    <>
      <div className="bg-gray-100 h-screen py-8 text-[14px]">
        <div className="container mx-auto px-4">
          <a href={gone ? "/archive" : "/reservation"} className="inline-block bg-black px-3 py-2 mb-4">
            {gone ? "← Archive" : "← Orders"}
          </a>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <p className="font-bold m-0">Order #: {allTemp1?.oid}</p>
            {gone && <span className="px-2 py-1 rounded bg-red-100 text-red-800 font-bold">{ARCHIVE_WORDS[gone.reason] || "Cancelled"}</span>}
            {allTemp1 && !gone && (
              <>
                <button type="button" onClick={() => handleArchive("cancelled")} disabled={working} className="bg-yellow-500 text-black px-3 py-1 rounded">
                  Cancel order
                </button>
                <button type="button" onClick={() => handleArchive("deleted")} disabled={working} className="bg-red-500 text-white px-3 py-1 rounded">
                  Delete order
                </button>
              </>
            )}
          </div>
          {gone && (
            <div className="bg-red-50 border border-red-200 text-red-900 rounded p-3 mb-4">
              <b>
                {ARCHIVE_WORDS[gone.reason] || "Cancelled"} on {when(gone.at)} by {gone.by || "someone"}.
              </b>{" "}
              {gone.note ? `Reason: ${gone.note}. ` : ""}
              {gone.stockNote || "Its pieces went back to the stock."} The order is kept in the{" "}
              <a href="/archive" className="underline !text-red-800">Archive</a> and can no longer be changed.
            </div>
          )}
          <p className="font-bold mb-4">Receipt #: {allTemp1?.num}</p>
          <div className="flex flex-col md:flex-row gap-4">
            <div className="col-md-8">
              <div className="bg-white rounded-lg shadow-md p-6 mb-4">
                <table className="w-full">
                  <thead>
                    <tr>
                      <th className="text-left font-semibold">Product</th>
                      <th className="text-left font-semibold">Pic</th>
                      <th className="text-left font-semibold">Price</th>
                      <th className="text-left font-semibold">Color</th>
                      <th className="text-left font-semibold">Size</th>
                      <th className="text-left font-semibold">Quantity</th>
                      <th className="text-left font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allTemp1 && Object?.keys(allTemp1).length > 0 ? (
                      allTemp1.userInfo.map((temp, index) => (

                        <>
                          <tr>
                            <td className="py-4">
                              <div className="flex items-center">
                                <span className="font-mono font-bold mr-2 px-2 py-1 bg-yellow-200 rounded">{extractSku(temp) || 'NO CODE'}</span>
                                <span className="font-semibold">{temp.title}</span>
                              </div>
                              {((Array.isArray(temp.perTeStaff) && temp.perTeStaff.length > 0) ||
                                (Array.isArray(temp.perTeChoices) && temp.perTeChoices.length > 0)) && (
                                <ol className="mt-2 ml-5 list-decimal text-sm">
                                  {(Array.isArray(temp.perTeStaff) && temp.perTeStaff.length > 0
                                    ? temp.perTeStaff
                                    : temp.perTeChoices.map(perTeStaffLabel)
                                  ).map((line, i) => (
                                    <li key={i} className={`font-mono ${String(line).startsWith('CHECK') ? 'text-red-600 font-bold' : ''}`}>{line}</li>
                                  ))}
                                </ol>
                              )}
                            </td>
                            <td className="py-4">  <img src={temp.img[0]} width={40} height={40} /></td>
                            <td className="py-4">
                              <td>
                                {(() => {
                                  const colorObj = temp.color?.find(c => c.color === temp.selectedColor);
                                  const sizeObj = colorObj?.sizes?.find(s => s.size === temp.selectedSize);
                                  const price = sizeObj?.price ?? parseFloat(temp.discount);
                                  return `$${price}`;
                                })()}
                              </td>


                            </td>
                            <td className="py-4">{temp.selectedColor}</td>
                            <td className="py-4">{temp.selectedSize}</td>

                            <td className="py-4">
                              <div className="flex items-center">
                                <span className="text-center w-8">{temp.quantity}</span>
                              </div>
                            </td>

                            <td className="py-4">
                              {!gone && !working && allTemp1.userInfo.length > 1 && (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  className="h-5 w-5 text-red-500 cursor-pointer"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  onClick={() => handleDeleteOrder(temp, index)}
                                >
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              )}
                            </td>


                          </tr>
                        </>
                      ))

                    ) : (
                      <div className='home___error-container'>
                        <h2 className='text-black text-xl dont-bold'>...</h2>

                      </div>
                    )}
                  </tbody>
                </table>
                {!gone && (
                <button
                  onClick={() => {
                    fetchAvailableProducts();
                    setShowModal(true);
                  }}
                  className="bg-green-600 text-white px-4 py-2 rounded mb-4"
                >
                  Add New Product
                </button>
                )}


              </div>
              {Array.isArray(allTemp1?.removed) && allTemp1.removed.length > 0 && (
                <div className="bg-white rounded-lg shadow-md p-6 mb-4">
                  <h2 className="text-lg font-semibold mb-1">Removed products</h2>
                  <p className="text-gray-600 mb-3">Kept for the record; their pieces went back to the stock.</p>
                  <table className="w-full">
                    <thead>
                      <tr>
                        <th className="text-left font-semibold">Product</th>
                        <th className="text-left font-semibold">Color</th>
                        <th className="text-left font-semibold">Size</th>
                        <th className="text-left font-semibold">Quantity</th>
                        <th className="text-left font-semibold">Removed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...allTemp1.removed].reverse().map((r, i) => (
                        <tr key={i} className="border-t">
                          <td className="py-3">
                            <span className="font-mono font-bold mr-2 px-2 py-1 bg-yellow-200 rounded">{extractSku(r.line) || 'NO CODE'}</span>
                            <span className="font-semibold">{r.line?.title}</span>
                          </td>
                          <td className="py-3">{r.line?.selectedColor}</td>
                          <td className="py-3">{r.line?.selectedSize}</td>
                          <td className="py-3">{r.line?.quantity}</td>
                          <td className="py-3">
                            {when(r.at)}
                            <div className="text-gray-500">{r.by}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="col-md-4">
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-lg font-semibold mb-4">Customer Details</h2>

                {allTemp1 && Object?.keys(allTemp1).length > 0 ? (
                  <>
<div className="flex justify-between mb-2">
  <span>First Name:</span>
  <input
    type="text"
    className="border p-1 w-1/2"
    disabled={!!gone}
    value={editableData.fname}
    onChange={(e) => handleFieldChange("fname", e.target.value)}
  />
</div>
<div className="flex justify-between mb-2">
  <span>Last Name:</span>
  <input
    type="text"
    className="border p-1 w-1/2"
    disabled={!!gone}
    value={editableData.lname}
    onChange={(e) => handleFieldChange("lname", e.target.value)}
  />
</div>


                    <div className="flex justify-between mb-2">
                      <span>Phone:</span>
                      <input
                        type="text"
                        className="border p-1 w-1/2"
                        disabled={!!gone}
                        value={editableData.phone}
                        onChange={(e) => handleFieldChange("phone", e.target.value)}
                      />
                    </div>

                    <div className="flex justify-between mb-2">
                      <span>Country:</span>
                      <span>{allTemp1.cartItems.country}</span>
                    </div>

                    <div className="flex justify-between mb-2">
                      <span>City:</span>
                      <input
                        type="text"
                        className="border p-1 w-1/2"
                        disabled={!!gone}
                        value={editableData.city}
                        onChange={(e) => handleFieldChange("city", e.target.value)}
                      />
                    </div>

                    <div className="flex justify-between mb-2">
                      <span>Address:</span>
                      <input
                        type="text"
                        className="border p-1 w-1/2"
                        disabled={!!gone}
                        value={editableData.address}
                        onChange={(e) => handleFieldChange("address", e.target.value)}
                      />
                    </div>

                    <div className="flex justify-between mb-2">
                      <span>Apt-Street:</span>
                      <input
                        type="text"
                        className="border p-1 w-1/2"
                        disabled={!!gone}
                        value={editableData.apt}
                        onChange={(e) => handleFieldChange("apt", e.target.value)}
                      />
                    </div>

                    <hr className="my-2" />

                    <div className="flex justify-between mb-2">
                      <span className="font-semibold">Total Items:</span>
                      <span className="font-semibold">{finalTotal.totalItems}</span>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span className="font-semibold">Code:</span>
                      <span className="font-semibold">{allTemp1.code}</span>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span className="font-semibold">Delivery:</span>
                      <span className="font-semibold">${allTemp1.delivery}</span>
                    </div>
                    <div className="flex justify-between mb-2">
                      <span className="font-semibold">Total Amount:</span>
                      <span className="font-semibold">{totalAmount !== null ? `$${totalAmount}` : "..."}</span>
                    </div>

                    <div className="mt-4">
<textarea
  value={remark}
  disabled={!!gone}
  onChange={handleRemarkChange}
  placeholder="Enter remark"
  className="border p-1 w-full"
/>

                      {!gone && (
                      <div className="mt-2"> 
                        <button
                          onClick={handleSaveCustomerDetails}
                          className="bg-green-500 text-white p-1"
                        >
                          Save
                        </button>
                      </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className='home___error-container'>
                    <h2 className='text-black text-xl font-bold'>...</h2>
                  </div>
                )}
              </div>
            </div>


          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed top-0 left-0 w-full h-full bg-black bg-opacity-40 flex justify-center items-center z-50">
          <div className="bg-white p-6 rounded shadow-md w-[90%] max-w-md relative">
            <button onClick={() => setShowModal(false)} className="absolute top-2 right-2 text-lg">×</button>

            <h2 className="text-lg font-bold mb-4">Add New Product</h2>

            <label>Select Product:</label>
            <select
              onChange={(e) => handleProductChange(JSON.parse(e.target.value))}
              className="w-full border p-2 mb-4"
            >
              <option value="">Choose product</option>
              {allProducts.map(p => (
                <option key={p._id} value={JSON.stringify(p)}>{p.title}</option>
              ))}
            </select>

            {availableColors.length > 0 && (
              <>
                <label>Color:</label>
                <select
                  value={selectedColor}
                  onChange={(e) => handleColorChange(e.target.value)}
                  className="w-full border p-2 mb-4"
                >
                  <option value="">Choose color</option>
                  {availableColors.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </>
            )}

            {availableSizes.length > 0 && (
              <>
                <label>Size:</label>
                <select
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="w-full border p-2 mb-4"
                >
                  <option value="">Choose size</option>
                  {availableSizes.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </>
            )}

            <label>Quantity:</label>
            <input
              type="number"
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
              className="w-full border p-2 mb-4"
              min={1}
            />

            <button
              className="bg-blue-500 text-white px-4 py-2 rounded w-full"
              onClick={handleAddProduct}
            >
              Confirm Add
            </button>
          </div>
        </div>
      )}



    </>
  )
}

export default page