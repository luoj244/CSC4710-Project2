import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

const EMPTY = {
  first_name: '', last_name: '', address: '', phone: '', email: '', password: '',
  card_holder: '', card_number: '', card_exp_month: '', card_exp_year: '',
};

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(form);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>Register</h2>
      {error && <p className="err">{error}</p>}

      <div className="row">
        <label>First name <input value={form.first_name} onChange={set('first_name')} required /></label>
        <label>Last name <input value={form.last_name} onChange={set('last_name')} required /></label>
      </div>
      <label>Address <input value={form.address} onChange={set('address')} required /></label>
      <div className="row">
        <label>Phone <input type="tel" value={form.phone} onChange={set('phone')} required /></label>
        <label>Email <input type="email" value={form.email} onChange={set('email')} required /></label>
      </div>
      <label>Password (8+ characters)
        <input type="password" minLength={8} value={form.password} onChange={set('password')} required />
      </label>

      <h3>Credit card</h3>
      <p className="muted">Only the card brand and last 4 digits are saved. Use a test number, e.g. 4111 1111 1111 1111.</p>
      <label>Name on card <input value={form.card_holder} onChange={set('card_holder')} required /></label>
      <label>Card number <input inputMode="numeric" value={form.card_number} onChange={set('card_number')} required /></label>
      <div className="row">
        <label>Exp. month
          <input type="number" min="1" max="12" value={form.card_exp_month} onChange={set('card_exp_month')} required />
        </label>
        <label>Exp. year
          <input type="number" min="2026" max="2100" value={form.card_exp_year} onChange={set('card_exp_year')} required />
        </label>
      </div>

      <button type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      <p>Already registered? <Link to="/login"><u>Log in</u></Link></p>
    </form>
  );
}
