// The shop's price change of 1 January 2027 (the same rule as its app/lib/money.js): from
// midnight in Beirut, what is saved at $6.60 is sold at $7.00. The list, the product form and
// "Add New Product" on an order then show and use $7.00; saving a product writes it for good.
const NEW_PRICE = { from: Date.parse('2027-01-01T00:00:00+02:00'), was: 6.6, now: '7.00' };

export const withPriceNow = (product) =>
  Date.now() >= NEW_PRICE.from && Number(product.discount) === NEW_PRICE.was
    ? { ...product, discount: NEW_PRICE.now }
    : product;
