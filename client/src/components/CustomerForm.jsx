import { useState } from 'react';
import { api } from '../api';
import Modal from './Modal';

export default function CustomerForm({ customer, onClose, onSaved }) {
  const [form, setForm] = useState({
    name: customer?.name || '',
    phone: customer?.phone || '',
    address: customer?.address || '',
    notes: customer?.notes || '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = customer ? await api.put(`/customers/${customer._id}`, form) : await api.post('/customers', form);
      onSaved(res.customer, !!customer);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={customer ? 'Edit customer' : 'Add a customer'} onClose={onClose}>
      <form onSubmit={submit}>
        <label className="field">
          <span>Customer / party name *</span>
          <input value={form.name} onChange={set('name')} required autoFocus placeholder="e.g. Shree Plastics" />
        </label>
        <label className="field">
          <span>Phone number</span>
          <input value={form.phone} onChange={set('phone')} type="tel" inputMode="tel" placeholder="Optional. Used for WhatsApp reminders" />
        </label>
        <label className="field">
          <span>Address</span>
          <input value={form.address} onChange={set('address')} placeholder="Optional" />
        </label>
        <label className="field">
          <span>Notes</span>
          <input value={form.notes} onChange={set('notes')} placeholder="Optional" />
        </label>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <div className="btn-row end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save customer'}</button>
        </div>
      </form>
    </Modal>
  );
}
