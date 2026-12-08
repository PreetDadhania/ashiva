const nf = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const mf = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export const fmtKg = (n) => `${nf.format(Number(n) || 0)} kg`;
export const fmtNum = (n) => nf.format(Number(n) || 0);
export const fmtMoney = (n) => mf.format(Number(n) || 0);

export const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export const monthLabel = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
};

export const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};
