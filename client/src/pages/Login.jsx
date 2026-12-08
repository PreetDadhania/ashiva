import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Recycle } from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import PasswordInput from '../components/PasswordInput';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [signupOpen, setSignupOpen] = useState(true);

  useEffect(() => {
    api.get('/auth/config').then((c) => setSignupOpen(c.signupOpen)).catch(() => {});
  }, []);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="login-logo">
          <Recycle size={30} />
        </div>
        <h1>Ashiva</h1>
        <p className="muted">Sign in to manage your plastic stock, sales and customer payments.</p>

        <label className="field">
          <span>Username</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            required
            autoFocus
          />
        </label>

        <PasswordInput label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />

        {error && <div className="alert alert-error" role="alert">{error}</div>}

        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>

        {signupOpen && (
          <p className="auth-switch">
            New company? <Link to="/signup">Create your account</Link>
          </p>
        )}
      </form>
    </div>
  );
}
