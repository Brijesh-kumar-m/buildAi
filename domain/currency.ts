// Reuse the formatter across long project lists and ledger tables.
const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export const rupees = (n: number) => currency.format(n);
