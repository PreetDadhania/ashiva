const pad = (n) => String(n).padStart(2, '0');

export const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

// Today as YYYY-MM-DD in the user's own timezone (for <input type="date">)
export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Stored dates are UTC midnight of the chosen day, so read them back in UTC
export const toInputDate = (v) => (v ? new Date(v).toISOString().slice(0, 10) : todayISO());

export const fmtDate = (v) =>
  new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

// WhatsApp link with a ready-made reminder message (assumes India if only 10 digits are saved)
export const whatsappLink = (phone, text) => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const full = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`;
};
