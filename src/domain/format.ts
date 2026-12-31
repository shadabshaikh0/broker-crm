const trim = (n: number) => String(Math.round(n * 100) / 100)

/** 8200000 -> "₹82 lakh", 12000000 -> "₹1.2 crore", 25000 -> "₹25,000" */
export function formatInr(rupees: number): string {
  if (rupees >= 1_00_00_000) return `₹${trim(rupees / 1_00_00_000)} crore`
  if (rupees >= 1_00_000) return `₹${trim(rupees / 1_00_000)} lakh`
  return `₹${rupees.toLocaleString('en-IN')}`
}

export function formatPrice(p: { price: number; transaction: 'buy' | 'rent' }) {
  return p.transaction === 'rent' ? `${formatInr(p.price)}/month` : formatInr(p.price)
}
