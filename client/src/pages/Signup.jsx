import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Recycle } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import PasswordInput from '../components/PasswordInput';

export default function Signup() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ companyName: '', ownerName: '', phone: '', username: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [signupOpen, setSignupOpen] = useState(true);

  useEffect(() => {
    api.get('/auth/config').then((c) => setSignupOpen(c.signupOpen)).catch(() => {});
  }, []);

  if (user) return <Navigate to="/" replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const username = form.username.trim().toLowerCase();
    if (!/^[a-z0-9._]{3,30}$/.test(username)) {
      return setError('Username must be 3 to 30 characters: small letters, numbers, dot (.) or underscore (_) only.');
    }
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.password !== form.confirm) return setError('The two passwords do not match. Please type them again.');

    setBusy(true);
    try {
      await register({
        companyName: form.companyName,
        ownerName: form.ownerName,
        phone: form.phone,
        username,
        password: form.password,
      });
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card signup-card" onSubmit={submit}>
        <div className="login-logo">
          <Recycle size={30} />
        </div>
        <h1>Create your account</h1>
        <p className="muted">Set up your company in a minute. Your data stays private to your company.</p>

        {!signupOpen && <div className="alert alert-warn">New sign-ups are turned off right now. Please contact the administrator.</div>}

        <label className="field">
          <span>Company name *</span>
          <input value={form.companyName} onChange={set('companyName')} required autoFocus placeholder="e.g. Ashirwad Industries" maxLength={80} />
        </label>
        <label className="field">
          <span>Your name *</span>
          <input value={form.ownerName} onChange={set('ownerName')} required autoComplete="name" maxLength={60} />
        </label>
        <label className="field">
          <span>Phone number</span>
          <input value={form.phone} onChange={set('phone')} type="tel" inputMode="tel" autoComplete="tel" placeholder="Optional" maxLength={30} />
        </label>

        <label className="field">
          <span>Choose a username *</span>
          <input
            value={form.username}
            onChange={set('username')}
            required
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            maxLength={30}
          />
          <small className="field-hint">You will use this to sign in. Small letters, numbers, dot or underscore.</small>
        </label>

        <PasswordInput label="Choose a password *" value={form.password} onChange={set('password')} autoComplete="new-password" hint="At least 6 characters." />
        <PasswordInput label="Type the password again *" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <button className="btn btn-primary btn-block" disabled={busy || !signupOpen}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>

        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </div>
  );
}
