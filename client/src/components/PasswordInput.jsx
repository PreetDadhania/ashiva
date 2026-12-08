import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

// Password box with a button to show or hide what was typed (used on every password field)
export default function PasswordInput({
  label,
  value,
  onChange,
  autoComplete = 'current-password',
  required = true,
  autoFocus = false,
  hint,
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="field">
      <span>{label}</span>
      <div className="input-row">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required={required}
          autoFocus={autoFocus}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <button
          type="button"
          className="icon-btn"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          aria-pressed={show}
          title={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </div>
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}
