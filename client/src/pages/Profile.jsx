import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import PasswordInput from '../components/PasswordInput';
import { useToast } from '../components/Toast';

function ProfileForm() {
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    companyName: user.companyName,
    ownerName: user.ownerName,
    phone: user.phone || '',
    address: user.address || '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      updateUser(await api.put('/auth/profile', form));
      toast('Profile saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <div className="card-head"><h2>Company profile</h2></div>

      <label className="field">
        <span>Username</span>
        <input value={user.username} disabled />
        <small className="field-hint">This is your sign-in name. It cannot be changed.</small>
      </label>
      <label className="field">
        <span>Company name *</span>
        <input value={form.companyName} onChange={set('companyName')} required maxLength={80} />
        <small className="field-hint">Shown at the top of the app and at the end of WhatsApp reminders.</small>
      </label>
      <label className="field">
        <span>Your name *</span>
        <input value={form.ownerName} onChange={set('ownerName')} required maxLength={60} />
      </label>
      <label className="field">
        <span>Phone number</span>
        <input value={form.phone} onChange={set('phone')} type="tel" inputMode="tel" maxLength={30} />
      </label>
      <label className="field">
        <span>Address</span>
        <input value={form.address} onChange={set('address')} maxLength={200} />
      </label>

      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
    </form>
  );
}

function PasswordForm() {
  const toast = useToast();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (next.length < 6) return setError('The new password must be at least 6 characters.');
    if (next !== again) return setError('The two new passwords do not match. Please type them again.');
    setBusy(true);
    try {
      await api.put('/auth/password', { currentPassword: current, newPassword: next });
      setCurrent('');
      setNext('');
      setAgain('');
      toast('Password changed. Use the new password next time you sign in.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <div className="card-head"><h2>Change password</h2></div>
      <PasswordInput label="Current password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      <PasswordInput label="New password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" hint="At least 6 characters." />
      <PasswordInput label="Type the new password again" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
    </form>
  );
}

export default function Profile() {
  const { logout } = useAuth();
  return (
    <div>
      <div className="page-head">
        <div>
          <h1>My profile</h1>
          <p className="muted">Your company details and sign-in password.</p>
        </div>
      </div>

      <div className="profile-grid">
        <ProfileForm />
        <div className="profile-side">
          <PasswordForm />
          <button className="btn btn-ghost btn-block" onClick={logout}>
            <LogOut size={20} /> Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
