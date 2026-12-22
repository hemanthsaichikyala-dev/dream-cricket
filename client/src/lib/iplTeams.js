// Original city-inspired franchise names & custom color palettes (not affiliated with BCCI/IPL)
export const IPL_TEAMS = [
  { code: 'CHE', name: 'Chennai Mavericks', primary: '#f59e0b', secondary: '#1e3a8a', accent: '#fef08a', city: 'Chennai' },
  { code: 'MUM', name: 'Mumbai Mariners', primary: '#1d4ed8', secondary: '#0ea5e9', accent: '#facc15', city: 'Mumbai' },
  { code: 'BLR', name: 'Bengaluru Strikers', primary: '#b91c1c', secondary: '#18181b', accent: '#fbbf24', city: 'Bengaluru' },
  { code: 'KOL', name: 'Kolkata Riders', primary: '#5b21b6', secondary: '#3b0764', accent: '#f59e0b', city: 'Kolkata' },
  { code: 'HYD', name: 'Hyderabad Blazers', primary: '#ea580c', secondary: '#18181b', accent: '#fdba74', city: 'Hyderabad' },
  { code: 'JAI', name: 'Jaipur Monarchs', primary: '#db2777', secondary: '#1e3a8a', accent: '#fbcfe8', city: 'Jaipur' },
  { code: 'DEL', name: 'Delhi Falcons', primary: '#2563eb', secondary: '#dc2626', accent: '#bfdbfe', city: 'Delhi' },
  { code: 'PUN', name: 'Punjab Lions', primary: '#dc2626', secondary: '#991b1b', accent: '#e5e7eb', city: 'Mohali' },
  { code: 'GUJ', name: 'Gujarat Guardians', primary: '#0f172a', secondary: '#1e293b', accent: '#eab308', city: 'Ahmedabad' },
  { code: 'LKO', name: 'Lucknow Hurricanes', primary: '#0284c7', secondary: '#0f766e', accent: '#f97316', city: 'Lucknow' },
];

export function findIplTeam(nameOrCode = '') {
  const q = String(nameOrCode).trim().toLowerCase();
  return (
    IPL_TEAMS.find((t) => t.name.toLowerCase() === q || t.code.toLowerCase() === q) ||
    IPL_TEAMS.find((t) => q.includes(t.code.toLowerCase())) ||
    null
  );
}

export function formatPrice(amountCr = 0) {
  const val = Number(amountCr) || 0;
  if (val > 0 && val < 1) {
    return `₹${Math.round(val * 100)} L`;
  }
  return `₹${val.toFixed(2).replace(/\.00$/, '')} Cr`;
}

export function formatPriceDetailed(amountCr = 0) {
  const val = Number(amountCr) || 0;
  const crores = Math.floor(val);
  const lakhs = Math.round((val - crores) * 100);
  if (crores === 0) return `₹${lakhs} Lakhs`;
  if (lakhs === 0) return `₹${crores} Cr`;
  return `₹${crores}.${String(lakhs).padStart(2, '0')} Cr`;
}

// Tiered auction bid increments: <3 Cr -> +10L, 3-4.99 Cr -> +20L, >=5 Cr -> +25L
export function getBidIncrement(currentBidCr = 0) {
  const v = Number(currentBidCr) || 0;
  if (v >= 5) return 0.25;
  if (v >= 3) return 0.20;
  return 0.10;
}

export function getBidIncrementLabel(currentBidCr = 0) {
  return `+${Math.round(getBidIncrement(currentBidCr) * 100)}L`;
}
