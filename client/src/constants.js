// Must match PAYMENT_MODES in server/src/models.js
export const PAY_MODES = ['Cash', 'Bank', 'UPI', 'Hawala', 'Cheque', 'Other'];

export const modeNotePlaceholder = (mode) => {
  if (mode === 'Cheque') return 'Cheque number and bank name';
  if (mode === 'Hawala') return 'Hawala agent or reference';
  if (mode === 'UPI') return 'UPI reference (optional)';
  return 'Optional';
};
