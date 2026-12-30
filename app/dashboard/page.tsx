'use client';

import { useState, useEffect } from 'react';
import Upload from '../components/Upload';
import dynamic from 'next/dynamic';
import 'react-quill/dist/quill.snow.css';
import { ChevronDownIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import ExportToExcel from '../components/ExportToExcel';
import { extractSku, onHold } from '../utils/sku';

const ReactQuill = dynamic(() => import('react-quill'), { ssr: false });

const LOW_STOCK = 3; // fewer pieces than this is low stock

// Bootstrap is loaded too and overrides some Tailwind classes (border, bg-white,
// px-3, p-4...), so this page uses ring-* and sizes such as px-3.5 instead.
const FIELD = 'w-full rounded-md py-2.5 ring-1 ring-inset ring-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ab695d]';
const TH = 'sticky top-0 z-10 whitespace-nowrap bg-gray-50 px-3.5 py-2.5 font-semibold shadow-[inset_0_-1px_0_#e5e7eb]';
const TD = 'px-3.5 py-2.5 align-middle';
const BADGE = 'whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium';
const BUTTON = 'rounded-md px-2.5 py-1.5 text-xs font-medium ring-1 ring-inset';
const LINK = 'ml-2 font-medium text-[#924f48] underline';

// Lower case, no accents, straight apostrophes: "hermes" finds "Hermès".
const plain = (text) =>
  String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’]/g, "'");

// Matches a title that has every word typed, in any order, or an SDI code: "SDIG023",
// "sdig 023" and "023" all find it. Letters alone must be the start of the code:
// otherwise the "di" of "dior" would match every SDI code.
function matchesSearch(product, query) {
  const words = plain(query).split(/\s+/).filter(Boolean);
  const title = plain(product.title);
  if (words.every((word) => title.includes(word))) return true;
  const code = plain(extractSku(product));
  const typed = words.join('').replace(/-/g, '');
  return code.startsWith(typed) || (/\d/.test(typed) && code.includes(typed));
}

const colorsOf = (product) => (Array.isArray(product.color) ? product.color : []);

// Pieces in stock: the product's own stock, or the total of a collection's colors and sizes.
function stockOf(product) {
  if (product.type !== 'collection') return parseInt(product.stock) || 0;
  return colorsOf(product)
    .flatMap((c) => (c.sizes?.length ? c.sizes : [c]))
    .reduce((sum, item) => sum + (parseInt(item.qty) || 0), 0);
}

// The discount price, or the price range of a collection's sizes.
function priceOf(product) {
  const prices = product.type === 'collection'
    ? colorsOf(product).flatMap((c) => c.sizes || []).map((s) => Number(s.price))
    : [];
  if (prices.length === 0) return product.discount ? `$${product.discount}` : '—';
  const min = Math.min(...prices).toFixed(2);
  const max = Math.max(...prices).toFixed(2);
  return min === max ? `$${min}` : `$${min} – $${max}`;
}

export default function ProductTable() {
  const [products, setProducts] = useState([]);
  const [status, setStatus] = useState('loading'); // 'loading', 'ready' or 'error'
  const [categories, setCategories] = useState([]);
  const [editingProduct, setEditingProduct] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');  


  // Fetch products and categories on load
  useEffect(() => {
    fetchProducts();
    fetchCategories(); 
  }, []);

  // The stock is shared with website and SCENTO ONE portal orders, so keep this
  // list current while it is open: refresh when you come back to the tab, and
  // every 2 minutes while it is on screen (nothing runs in a hidden tab).
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') fetchProducts();
    };
    const timer = setInterval(refresh, 120000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

 

  const fetchProducts = async () => {
    try {
      const response = await fetch('/api/products');
      if (!response.ok) throw new Error(`status ${response.status}`);
      setProducts(await response.json());
      setStatus('ready');
    } catch (error) {
      console.error('Failed to fetch products:', error);
      // If only a refresh failed, keep the list that is already on screen.
      setStatus((s) => (s === 'ready' ? s : 'error'));
    }
  };

  const fetchCategories = async () => {
    const response = await fetch('/api/category');
    if (response.ok) {
      const data = await response.json();
      setCategories(data);
    } else {
      console.error('Failed to fetch categories');
    }
  };

  const handleDelete = async (id) => {
    if (confirm('Are you sure you want to delete this product?')) {
      try {
        const response = await fetch(`/api/products/${id}`, {
          method: 'DELETE',
        });
        if (response.ok) {
          alert('Product deleted successfully');
          fetchProducts();
        } else {
          console.error('Failed to delete product');
        }
      } catch (error) {
        console.error('Error:', error);
      }
    }
  };

  const handleEdit = (product) => {
    setEditingProduct(product);
    window.scrollTo(0, 0); // the form opens above the list
  };

  const handleUpdate = async (updatedProduct) => {
    try {
      const response = await fetch(`/api/products/${updatedProduct.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedProduct),
      });

      if (response.ok) {
        alert('Product updated successfully');
        setEditingProduct(null);
        fetchProducts();
      } else if (response.status === 409) {
        // An order changed the stock while the form was open. Nothing was saved.
        const { stock } = await response.json().catch(() => ({ stock: null }));
        alert(`Not saved: the stock changed to ${stock} while you were editing (an order came in). Check the stock in the form, then save again.`);
        setEditingProduct((p) => (p ? { ...p, stock } : p));
        fetchProducts();
      } else {
        console.error('Failed to update product');
      }
    } catch (error) {
      console.error('Error:', error);
    }
  };

  const filteredProducts = products.filter(
    (product) => (!selectedCategory || product.category === selectedCategory) && matchesSearch(product, searchQuery)
  );

  // What the table says when it has no product to show.
  let emptyText = 'No products match your search.';
  if (status === 'loading') emptyText = 'Loading products…';
  else if (status === 'error') emptyText = 'The products could not be loaded.';
  else if (products.length === 0) emptyText = 'No products yet.';

  return (
    <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-10 text-[13px] text-gray-900">
      {editingProduct && (
        <EditProductForm
          key={editingProduct.id} // a fresh form per product, so one product is never saved over another
          product={editingProduct}
          onCancel={() => setEditingProduct(null)}
          onSave={handleUpdate}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m-0 text-2xl font-bold">Product List</h1>
          <p className="mb-0 mt-1 text-gray-500" aria-live="polite">
            {status === 'ready' ? `Showing ${filteredProducts.length} of ${products.length} products` : '\u00a0'}
          </p>
        </div>
        <ExportToExcel products={products} />
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-[min(220px,100%)] flex-1">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`${FIELD} pl-9 pr-2.5`}
            placeholder="Search by title or SDI code"
            aria-label="Search by title or SDI code"
          />
        </div>
        <div className="relative w-52 max-w-full">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className={`${FIELD} appearance-none bg-transparent pl-3.5 pr-9`}
            aria-label="Category"
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.name}>
                {category.name}
              </option>
            ))}
          </select>
          <ChevronDownIcon className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        </div>
      </div>

      <div className="rounded-xl ring-1 ring-gray-200 max-xl:overflow-x-auto xl:overflow-clip">
        <table className="w-full min-w-[860px] text-left">
          <thead>
            <tr className="text-[11px] uppercase tracking-wide text-gray-500">
              <th className={TH}>Title</th>
              <th className={TH}>SDI code</th>
              <th className={`${TH} text-right`}>Discount (USD)</th>
              <th className={TH}>Category</th>
              <th className={TH}>Type</th>
              <th className={`${TH} text-right`}>Stock</th>
              <th className={TH}>Colors & Qty</th>
              <th className={`${TH} text-right`}>Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {filteredProducts.map((product) => {
              const code = extractSku(product);
              const hold = onHold(product);
              const colors = product.type === 'single' ? [] : colorsOf(product);
              const stock = stockOf(product);
              const isOut = stock <= 0;
              const isLow = !isOut && stock < LOW_STOCK;

              return (
                <tr key={product.id} className={`text-[13px] ${isOut ? 'bg-red-50' : isLow ? 'bg-amber-50' : 'hover:bg-gray-50'}`}>
                  <td className={`${TD} font-medium`}>
                    {product.title}
                    {hold && <span className={`${BADGE} ml-2 bg-gray-700 text-white`}>{hold} on the shop, not for sale</span>}
                  </td>
                  <td className={`${TD} whitespace-nowrap font-mono`}>
                    {code || <span className={`${BADGE} bg-red-100 font-sans text-red-700`}>Missing</span>}
                  </td>
                  <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>{priceOf(product)}</td>
                  <td className={TD}>{product.category}</td>
                  <td className={`${TD} capitalize`}>{product.type}</td>
                  <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>
                    {isOut && <span className={`${BADGE} mr-1 bg-red-100 text-red-700`}>Out of stock</span>}
                    {isLow && <span className={`${BADGE} mr-1 bg-amber-100 text-amber-800`}>Low stock</span>}
                    {' '}{stock}
                  </td>
                  <td className={TD}>
                    {colors.length > 0 ? (
                      <ul className="m-0 list-none space-y-1 p-0">
                        {colors.map((c, index) => (
                          <li key={index}>
                            <span className="font-medium capitalize">{c.color}</span>
                            {': '}
                            {c.sizes?.length ? c.sizes.map((s) => `${s.size} (${s.qty})`).join(', ') : c.qty}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-gray-400">{product.type === 'collection' ? 'No colors' : '—'}</span>
                    )}
                  </td>
                  <td className={`${TD} whitespace-nowrap text-right`}>
                    <button type="button" onClick={() => handleEdit(product)} className={`${BUTTON} text-gray-700 ring-gray-300 hover:bg-gray-200`}>
                      Edit
                    </button>
                    <button type="button" onClick={() => handleDelete(product.id)} className={`${BUTTON} ml-2 text-red-700 ring-red-200 hover:bg-red-100`}>
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}

            {filteredProducts.length === 0 && (
              <tr className="text-[13px]">
                <td colSpan={8} className="px-3.5 py-12 text-center text-gray-500">
                  {emptyText}
                  {status === 'error' && (
                    <button type="button" onClick={() => { setStatus('loading'); fetchProducts(); }} className={LINK}>
                      Try again
                    </button>
                  )}
                  {status === 'ready' && products.length > 0 && (
                    <button type="button" onClick={() => { setSearchQuery(''); setSelectedCategory(''); }} className={LINK}>
                      Clear filters
                    </button>
                  )}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}




function EditProductForm({ product, onCancel, onSave }) {
  const [title, setTitle] = useState(product.title);
  const [stock, setStock] = useState(String(parseInt(product.stock) || 0));
  const [img, setImg] = useState(product.img || []);
  const [description, setDescription] = useState(product.description);
  const [categories, setCategories] = useState([]);
  const [type, setType] = useState(product.type || "single");
  const [price, setPrice] = useState(product.price);
  const [discount, setDiscount] = useState(product.discount);
  const [sku, setSku] = useState(extractSku(product));
  const [selectedCategory, setSelectedCategory] = useState(product.category || ""); 

 

  const availableColors = ["black", "white", "red", "yellow", "blue", "green", "orange", "purple", "brown", "gray", "pink"];

  const [selectedColors, setSelectedColors] = useState(() => {
    const initial = {};
    (product.color || []).forEach(c => {
      initial[c.color] = {
        qty: c.qty || 1,
        sizes: c.sizes || {} // { M: { qty: 2, price: 15 } }
      };
    });
    return initial;
  });

  useEffect(() => {
    const fetchOptions = async () => {
      try {
        const categoriesRes = await fetch("/api/category");
        setCategories(await categoriesRes.json());
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };

    fetchOptions();
  }, []);


 



  const handleSubmit = (e) => {
    e.preventDefault();

    onSave({
      ...product,
      title,
      sku: sku.trim().toUpperCase(),
      description,
      price: Number(price).toFixed(2),
      discount: Number(discount).toFixed(2),
      img,
      category: selectedCategory,
      type,
      stockWas: product.stock ?? null, // the stock when this form was opened
      ...(type === 'single' && { stock: stock }),
      ...(type === 'collection' && {
        color: Object.entries(selectedColors).map(([colorName, data]) => {
          const { qty, sizes } = data;
          const hasSizes = sizes && Object.keys(sizes).length > 0;
          return hasSizes
            ? {
              color: colorName,
              sizes: Object.entries(sizes).map(([size, values]) => ({
                size: values.size,
                price: Number(values.price),
                qty: Number(values.qty)
              }))
            }
            : {
              color: colorName,
              qty: Number(qty)
            };
        })
      })
    });
  };






  const toggleColor = (color) => {
    setSelectedColors((prev) => {
      if (prev[color]) {
        const updated = { ...prev };
        delete updated[color];
        return updated;
      } else {
        return {
          ...prev,
          [color]: { qty: 1, sizes: {} }
        };
      }
    });
  };

  const updateQty = (color, qty) => {
    setSelectedColors((prev) => ({
      ...prev,
      [color]: {
        ...prev[color],
        qty,
      }
    }));
  };

  const updateSize = (color, size, valueObj, remove = false) => {
    setSelectedColors((prev) => {
      const prevColor = prev[color] || { qty: 1, sizes: {} };
      const updatedSizes = { ...prevColor.sizes };

      if (remove) {
        delete updatedSizes[size];
      } else {
        updatedSizes[size] = valueObj;
      }

      return {
        ...prev,
        [color]: {
          ...prevColor,
          qty: undefined, // hide color-level qty when using sizes
          sizes: updatedSizes
        }
      };
    });
  };






  return (
    <form onSubmit={handleSubmit} className="text-[12px] border p-4 bg-gray-100 rounded">
      <h2 className="text-xl font-bold mb-4">Edit Product</h2>

      {/* Title */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700">Title</label>
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full border p-2" required />
      </div>




      <select className="w-full p-2 border mb-2" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} required>
        <option value="">Select Category</option>
        {categories.map((cat) => <option key={cat.id} value={cat.name}>{cat.name}</option>)}
      </select>
 









      <div className="mt-4">
        <label className="text-sm font-bold">SDI code (staff only, never shown to customers). Products in the SCENTO ONE list always use their SCENTO ONE code.</label>
        <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. SDIG023" className="w-full border p-2 mb-2 font-mono" />
      </div>
      <div className="mt-4">
        <label className="text-sm font-bold">Price</label>
        <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full border p-2 mb-2" />

      </div>
      <div className="mt-4">
        <label className="text-sm font-bold">Discount</label>
        <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} className="w-full border p-2 mb-2" />

      </div>




      <div className="mb-4">
        <label className="block text-sm font-medium text-gray-700 mb-1">Product Type</label>
        <div className="flex gap-4">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="type"
              value="single"
              checked={type === "single"}
              onChange={() => setType("single")}
            />
            Single
          </label>
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="type"
              value="collection"
              checked={type === "collection"}
              onChange={() => setType("collection")}
            />
            Collection
          </label>
        </div>
      </div>






      {/* Price, Discount, Stock */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">

        {type === "single" && (
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700">Stock</label>
            {/* Opening the box selects the number, so typing replaces it. A stock saved as
                "0150" is sold by the shop as 150 pieces. */}
            <input
              type="number"
              min={0}
              value={stock}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setStock(e.target.value.replace(/^0+(?=\d)/, ''))}
              className="w-full border p-2"
              required
            />
          </div>
        )}

      </div>


      {type === "collection" && (
        <div className="mb-6">
          <label className="block text-lg font-bold mb-2">Choose Colors</label>
          <div className="flex flex-col gap-4">
            {availableColors.map((color) => {
              const isSelected = selectedColors[color];
              const hasSizes = isSelected && Object.keys(isSelected.sizes || {}).length > 0;

              return (
                <div key={color} className="p-3 border rounded-md">
                  <div className="flex items-center space-x-2 mb-2">
                    <div
                      className={`w-6 h-6 rounded-full cursor-pointer border-2 ${isSelected ? 'ring-2 ring-offset-2 ring-black' : ''
                        }`}
                      style={{ backgroundColor: color }}
                      onClick={() => toggleColor(color)}
                      title={color}
                    ></div>
                    <span className="capitalize font-medium">{color}</span>
                  </div>

                  {isSelected && (
                    <div className="ml-6 space-y-2">
                      {/* Show quantity input if no sizes */}
                      {!hasSizes && (
                        <input
                          type="number"
                          min={0}
                          placeholder="Qty"
                          className="border px-2 py-1 w-20"
                          value={isSelected.qty}
                          onChange={(e) => updateQty(color, e.target.value)}
                        />
                      )}

                      {/* Add Size Button */}
                      <button
                        type="button"
                        className="bg-blue-500 text-white px-2 py-1 text-sm rounded"
                        onClick={() => {
                          const size = prompt('Enter size name (e.g., S, M, L)');
                          if (!size || size.includes(',')) {
                            alert('Commas are not allowed in the size name.');
                            return;
                          }
                          updateSize(color, size, { size, qty: 1, price: '' });
                        }}

                      >
                        + Add Size
                      </button>

                      {/* Render Sizes */}
                      {hasSizes &&
                        Object.entries(isSelected.sizes).map(([sizeName, sizeData]) => (
                          <div key={sizeName} className="flex items-center gap-2 ml-4 mt-2">
                            <span className="font-semibold">{sizeData.size}</span>

                            <span>Price</span>
                            <input
                              type="number"
                              placeholder="Price"
                              value={sizeData.price}
                              onChange={(e) =>
                                updateSize(color, sizeName, {
                                  ...sizeData,
                                  price: e.target.value,
                                })
                              }
                              className="border px-2 py-1 w-20"
                            />

                            <span>Qty</span>
                            <input
                              type="number"
                              placeholder="Qty"
                              value={sizeData.qty}
                              onChange={(e) =>
                                updateSize(color, sizeName, {
                                  ...sizeData,
                                  qty: e.target.value,
                                })
                              }
                              className="border px-2 py-1 w-20"
                            />

                            <button
                              type="button"
                              className="text-red-500 font-bold"
                              onClick={() => updateSize(color, sizeName, null, true)} // delete
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}






      {/* Description */}
      <label className="block text-lg font-bold mb-2">Description</label>
      <ReactQuill value={description} onChange={setDescription} className="mb-4" theme="snow" placeholder="Write your product description here..." />


      {/* Image Upload */}
      <Upload onFilesUpload={(url) => setImg(url)} />

      {/* Buttons */}
      <div className="flex gap-2 mt-4">
        <button type="submit" className="bg-green-500 text-white px-4 py-2 rounded">Save</button>
        <button type="button" onClick={onCancel} className="bg-gray-500 text-white px-4 py-2 rounded">Cancel</button>
      </div>
    </form>
  );
}

