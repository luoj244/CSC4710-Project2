import { useState } from 'react';
import { CATEGORIES, PRICING_UNITS } from '../constants.js';

const EMPTY = {
  name: '', category: 'hardwood', brand: '', material_style: '', color: '',
  unit_price: '', pricing_unit: 'sq_ft', dimensions: '', sqft_per_box: '', description: '',
};

export default function ProductForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(initial ? { ...EMPTY, ...nullsToEmpty(initial) } : EMPTY);
  const [error, setError] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await onSave(form);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h3>{initial ? 'Edit product' : 'Add product'}</h3>
      {error && <p className="err">{error}</p>}
      <div className="row">
        <label>Name <input value={form.name} onChange={set('name')} required /></label>
        <label>Category
          <select value={form.category} onChange={set('category')}>
            {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      <div className="row">
        <label>Brand <input value={form.brand} onChange={set('brand')} required /></label>
        <label>Material / style <input value={form.material_style} onChange={set('material_style')} required /></label>
        <label>Color <input value={form.color} onChange={set('color')} required /></label>
      </div>
      <div className="row">
        <label>Unit price ($)
          <input type="number" step="0.01" min="0" value={form.unit_price} onChange={set('unit_price')} required />
        </label>
        <label>Pricing unit
          <select value={form.pricing_unit} onChange={set('pricing_unit')}>
            {PRICING_UNITS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label>Dimensions <input placeholder='e.g. 12" x 24"' value={form.dimensions} onChange={set('dimensions')} /></label>
        <label>Sq ft per box {form.pricing_unit === 'box' && '*'}
          <input type="number" step="0.01" min="0" value={form.sqft_per_box} onChange={set('sqft_per_box')}
            required={form.pricing_unit === 'box'} />
        </label>
      </div>
      <label>Description (optional)
        <textarea rows="2" value={form.description} onChange={set('description')} />
      </label>
      <div className="row">
        <button type="submit">Save</button>
        <button type="button" className="secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// Nullable DB columns arrive as null, and React warns when an <input value> is null.
function nullsToEmpty(o) {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v ?? '']));
}
