import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import ProductForm from '../components/ProductForm.jsx';
import { CATEGORIES, PRICING_UNITS, labelOf, money } from '../constants.js';

export default function Products() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [products, setProducts] = useState([]);
  const [category, setCategory] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | product row
  const [error, setError] = useState('');

  const load = () =>
    api.get(isAdmin ? '/products?all=1' : '/products')
      .then((d) => setProducts(d.products))
      .catch((e) => setError(e.message));

  // Reload when the role changes: after Anna logs in, the list must include retired products.
  useEffect(() => { load(); }, [isAdmin]);

  const save = async (form) => {
    if (editing === 'new') await api.post('/products', form);
    else await api.put(`/products/${editing.product_id}`, form);
    setEditing(null);
    load();
  };

  const toggleActive = async (p) => {
    try {
      await api.patch(`/products/${p.product_id}/active`, { is_active: !p.is_active });
      load();
    } catch (e) { setError(e.message); }
  };

  const shown = products.filter((p) => !category || p.category === category);

  return (
    <div>
      <div className="row between">
        <h1>Flooring products</h1>
        {isAdmin && !editing && <button onClick={() => setEditing('new')}>+ Add product</button>}
      </div>

      {error && <p className="err">{error}</p>}

      {editing && (
        <ProductForm
          initial={editing === 'new' ? null : editing}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      )}

      <label>Filter by category{' '}
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All</option>
          {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>

      <table>
        <thead>
          <tr>
            <th>Product</th><th>Category</th><th>Brand</th><th>Style</th><th>Color</th>
            <th>Size</th><th>Price</th><th>Coverage / box</th>
            {isAdmin && <th>Status</th>}
            {isAdmin && <th></th>}
          </tr>
        </thead>
        <tbody>
          {shown.map((p) => (
            <tr key={p.product_id} className={p.is_active ? '' : 'retired'}>
              <td title={p.description || ''}>{p.name}</td>
              <td>{labelOf(CATEGORIES, p.category)}</td>
              <td>{p.brand}</td>
              <td>{p.material_style}</td>
              <td>{p.color}</td>
              <td>{p.dimensions || '—'}</td>
              <td>{money(p.unit_price)} {labelOf(PRICING_UNITS, p.pricing_unit)}</td>
              <td>{p.sqft_per_box ? `${p.sqft_per_box} sq ft` : '—'}</td>
              {isAdmin && <td>{p.is_active ? 'Active' : 'Retired'}</td>}
              {isAdmin && (
                <td className="actions">
                  <button className="secondary" onClick={() => setEditing(p)}>Edit</button>{' '}
                  <button className="secondary" onClick={() => toggleActive(p)}>
                    {p.is_active ? 'Retire' : 'Reactivate'}
                  </button>
                </td>
              )}
            </tr>
          ))}
          {!shown.length && <tr><td colSpan={isAdmin ? 10 : 8}>No products found.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
