import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, addDoc, deleteDoc, doc, updateDoc, setDoc } from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { db } from '../firebase';
import { auth } from '../firebaseAuth';
import '../Admin.css';

const CATEGORIAS_PERMITIDAS = ["Audífonos", "Diademas", "Bafles", "Accesorios", "Cargadores", "Smartwatches", "Power-Bank"];

export default function AdminPanel() {
  // Estado de Autenticación
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Estados para Ajustes de Tienda
  const [settings, setSettings] = useState({ wa: '573112490110', shipBaq: 8000, shipNac: 18000 });

  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ name: '', cat: 'Audífonos', price: '', image: '', tag: '', desc: '', features: '', stock: true, discount: 0 });
  const [editingId, setEditingId] = useState(null);

  const [combos, setCombos] = useState([]);
  const [comboForm, setComboForm] = useState({ name: '', price: '', desc: '', items: [], image: '', stock: true });
  const [editingComboId, setEditingComboId] = useState(null);

  useEffect(() => {
    // Escuchar si el usuario está logueado
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!user) return; // Solo carga datos si está logueado

    const unsubProducts = onSnapshot(collection(db, "products"), (snapshot) => {
      const prods = snapshot.docs.map(doc => {
        const data = doc.data();
        const basePrice = Number(data.price) || 0;
        const discount = Number(data.discount) || 0;
        const finalPrice = discount > 0 ? basePrice - (basePrice * (discount / 100)) : basePrice;
        return { id: doc.id, ...data, basePrice, finalPrice };
      });
      setProducts(prods);
    });

    const unsubCombos = onSnapshot(collection(db, "combos"), (snapshot) => {
      const cmbs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setCombos(cmbs);
    });

    // Cargar Ajustes dinámicos
    const unsubSettings = onSnapshot(doc(db, "settings", "global"), (docSnap) => {
      if (docSnap.exists()) setSettings(docSnap.data());
    });

    return () => { unsubProducts(); unsubCombos(); unsubSettings(); };
  }, [user]);

  // --- LÓGICA DE LOGIN ---
  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      alert("Error: Correo o contraseña incorrectos.");
    }
  };

  const handleLogout = () => signOut(auth);

  // --- LÓGICA DE AJUSTES ---
  const saveSettings = async () => {
    await setDoc(doc(db, "settings", "global"), {
      wa: settings.wa,
      shipBaq: Number(settings.shipBaq),
      shipNac: Number(settings.shipNac)
    });
    alert("Ajustes de la tienda guardados correctamente.");
  };

  // --- LÓGICA DE PRODUCTOS ---
  const saveProduct = async () => {
    if (!form.name || !form.cat || !form.price) return alert('Escribe nombre, categoría y precio.');
    const featuresArray = typeof form.features === 'string' ? form.features.split('\n').map(f => f.trim()).filter(Boolean) : (form.features || []);
    
    const productData = { 
      name: form.name.trim(), cat: form.cat, price: Number(form.price), discount: Number(form.discount) || 0, 
      image: form.image.trim(), tag: form.tag.trim(), desc: form.desc.trim(), f: featuresArray, stock: form.stock ? 1 : 0 
    };

    if (editingId) updateDoc(doc(db, "products", editingId), productData);
    else addDoc(collection(db, "products"), productData);
    
    clearForm();
  };

  const deleteProduct = (id, name) => { if(window.confirm(`¿Eliminar producto "${name}"?`)) deleteDoc(doc(db, "products", id)); };
  const editProduct = (p) => { setEditingId(p.id); setForm({ name: p.name, cat: p.cat, price: p.basePrice, discount: p.discount || 0, image: p.image || '', tag: p.tag || '', desc: p.desc || '', features: p.f ? p.f.join('\n') : '', stock: p.stock === 1 }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const toggleStock = (p) => updateDoc(doc(db, "products", p.id), { stock: p.stock === 1 ? 0 : 1 });
  const clearForm = () => { setEditingId(null); setForm({ name: '', cat: 'Audífonos', price: '', image: '', tag: '', desc: '', features: '', stock: true, discount: 0 }); };

  // --- LÓGICA DE COMBOS ---
  const handleComboItemToggle = (productId) => { setComboForm(prev => { const isSelected = prev.items.includes(productId); return { ...prev, items: isSelected ? prev.items.filter(id => id !== productId) : [...prev.items, productId] }; }); };
  
  const saveCombo = async () => {
    if (!comboForm.name || !comboForm.price || comboForm.items.length < 2) return alert('Un combo necesita nombre, precio y al menos 2 productos.');
    const comboData = { name: comboForm.name.trim(), price: Number(comboForm.price), desc: comboForm.desc.trim(), items: comboForm.items, image: comboForm.image.trim(), stock: comboForm.stock ? 1 : 0, isCombo: true };

    if (editingComboId) updateDoc(doc(db, "combos", editingComboId), comboData);
    else addDoc(collection(db, "combos"), comboData);
    
    clearComboForm();
  };

  const deleteCombo = (id, name) => { if(window.confirm(`¿Eliminar combo "${name}"?`)) deleteDoc(doc(db, "combos", id)); };
  const editCombo = (c) => { setEditingComboId(c.id); setComboForm({ name: c.name, price: c.price, desc: c.desc || '', items: c.items || [], image: c.image || '', stock: c.stock === 1 }); window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }); };
  const toggleComboStock = (c) => updateDoc(doc(db, "combos", c.id), { stock: c.stock === 1 ? 0 : 1 });
  const clearComboForm = () => { setEditingComboId(null); setComboForm({ name: '', price: '', desc: '', items: [], image: '', stock: true }); };

  const comboOriginalSum = comboForm.items.reduce((sum, itemId) => { const p = products.find(prod => prod.id === itemId); return sum + (p ? p.basePrice : 0); }, 0);

  // --- PANTALLA DE LOGIN PROTEGIDA ---
  if (!user) {
    return (
      <div style={{ display: 'flex', height: '100vh', justifyContent: 'center', alignItems: 'center', background: '#04101a' }}>
        <form onSubmit={handleLogin} style={{ background: '#0b1220', padding: '40px', borderRadius: '15px', border: '1px solid var(--c1)', width: '100%', maxWidth: '400px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <h2 style={{ textAlign: 'center', color: 'var(--tx)', marginBottom: '10px' }}>Acceso Administrativo</h2>
          <label style={{ color: 'var(--mut)' }}>Correo electrónico
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} style={{ width: '100%', marginTop: '8px', padding: '10px', background: 'transparent', border: '1px solid var(--ln)', color: 'var(--tx)', borderRadius: '8px' }} />
          </label>
          <label style={{ color: 'var(--mut)' }}>Contraseña
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)} style={{ width: '100%', marginTop: '8px', padding: '10px', background: 'transparent', border: '1px solid var(--ln)', color: 'var(--tx)', borderRadius: '8px' }} />
          </label>
          <button type="submit" className="p" style={{ width: '100%', padding: '12px', marginTop: '10px' }}>Entrar al Panel</button>
          <a href="/" style={{ textAlign: 'center', color: 'var(--c1)', textDecoration: 'none', fontSize: '0.9rem' }}>Volver a la tienda</a>
        </form>
      </div>
    );
  }

  // --- PANEL ADMINISTRATIVO ---
  return (
    <main id="ap">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <h1>Panel de J&G Store</h1>
        <span><a href="/" target="_blank" rel="noreferrer" style={{ color: 'var(--c1)' }}>Ver tienda</a> · <button onClick={handleLogout}>Salir</button></span>
      </div>
      
      <div className="bn">Los cambios se guardan directamente en Firebase y se actualizan en tiempo real sin recargar.</div>

      {/* AJUSTES DE LA TIENDA */}
      <div className="c" style={{ marginTop: '20px', border: '1px solid var(--ln)' }}>
        <h2>Ajustes de la tienda</h2>
        <div className="g" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <label>WhatsApp de pedidos (con 57)<input type="text" value={settings.wa} onChange={e => setSettings({...settings, wa: e.target.value})} /></label>
          <label>Envío en Barranquilla (COP)<input type="number" value={settings.shipBaq} onChange={e => setSettings({...settings, shipBaq: e.target.value})} /></label>
          <label>Envío nacional (COP)<input type="number" value={settings.shipNac} onChange={e => setSettings({...settings, shipNac: e.target.value})} /></label>
        </div>
        <button className="p" style={{ marginTop: '15px' }} onClick={saveSettings}>Guardar ajustes</button>
      </div>
      
      {/* SECCIÓN DE PRODUCTOS */}
      <div className="c" style={{ marginTop: '20px' }}>
        <h2>Productos ({products.length})</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '10px 8px', borderBottom: '1px solid var(--ln)' }}>Producto</th>
              <th style={{ textAlign: 'left', padding: '10px 8px', borderBottom: '1px solid var(--ln)' }}>Categoría</th>
              <th style={{ textAlign: 'left', padding: '10px 8px', borderBottom: '1px solid var(--ln)' }}>Precio (COP)</th>
              <th style={{ textAlign: 'center', padding: '10px 8px', borderBottom: '1px solid var(--ln)' }}>Disponible</th>
              <th style={{ textAlign: 'right', padding: '10px 8px', borderBottom: '1px solid var(--ln)' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {products.length > 0 ? products.map(p => (
              <tr key={p.id}>
                <td style={{ padding: '10px 8px', borderBottom: '1px solid var(--ln)', verticalAlign: 'middle' }}>
                  <b>{p.name}</b>{p.tag && <><br/><small className="mut">{p.tag}</small></>}
                </td>
                <td style={{ padding: '10px 8px', borderBottom: '1px solid var(--ln)', verticalAlign: 'middle', color: 'var(--mut)' }}>{p.cat}</td>
                <td style={{ padding: '10px 8px', borderBottom: '1px solid var(--ln)', verticalAlign: 'middle' }}>
                  {p.discount > 0 ? (
                    <><span style={{ textDecoration: 'line-through', color: 'var(--mut)', marginRight: '8px' }}>${p.basePrice.toLocaleString('es-CO')}</span>
                    <b style={{ color: 'var(--c1)' }}>${p.finalPrice.toLocaleString('es-CO')}</b><br/><small style={{ color: '#ff8a9b' }}>-{p.discount}%</small></>
                  ) : `$${p.basePrice.toLocaleString('es-CO')}`}
                </td>
                <td style={{ textAlign: 'center', padding: '10px 8px', borderBottom: '1px solid var(--ln)', verticalAlign: 'middle' }}>
                  <input type="checkbox" checked={p.stock === 1} onChange={() => toggleStock(p)} style={{ width: 'auto' }} />
                </td>
                <td style={{ padding: '10px 8px', borderBottom: '1px solid var(--ln)', verticalAlign: 'middle' }}>
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button onClick={() => editProduct(p)}>Editar</button> 
                    <button className="dn" onClick={() => deleteProduct(p.id, p.name)}>Eliminar</button>
                  </div>
                </td>
              </tr>
            )) : <tr><td colSpan="5" className="mut" style={{ padding: '10px 8px' }}>No hay productos.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="c">
        <h2 id="ft">{editingId ? 'Editar producto' : 'Agregar producto'}</h2>
        <div className="g">
          <label>Nombre<input value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></label>
          <label>Categoría
            <select value={form.cat} onChange={e => setForm({...form, cat: e.target.value})}>
              {CATEGORIAS_PERMITIDAS.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>Precio (COP)<input type="number" min="0" value={form.price} onChange={e => setForm({...form, price: e.target.value})} /></label>
          <label>Ruta de la imagen<input placeholder="/images/audifonos/foto.jpg" value={form.image} onChange={e => setForm({...form, image: e.target.value})} /></label>
          <label>Etiqueta (Opcional)<input placeholder="Nuevo..." value={form.tag} onChange={e => setForm({...form, tag: e.target.value})} /></label>
          {editingId && <label style={{ color: 'var(--c1)' }}>Descuento (%) <input type="number" min="0" max="100" value={form.discount} onChange={e => setForm({...form, discount: e.target.value})} style={{ borderColor: 'var(--c1)' }} /></label>}
        </div>
        <label style={{ marginTop: '12px' }}>Descripción<textarea rows="2" value={form.desc} onChange={e => setForm({...form, desc: e.target.value})}></textarea></label>
        <label style={{ marginTop: '12px' }}>Características (una por línea)<textarea rows="4" value={form.features} onChange={e => setForm({...form, features: e.target.value})}></textarea></label>
        <label style={{ marginTop: '12px', display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input type="checkbox" checked={form.stock} onChange={e => setForm({...form, stock: e.target.checked})} style={{ width: 'auto' }} /> Disponible en stock
        </label>
        <div style={{ marginTop: '14px', display: 'flex', gap: '10px' }}>
          <button className="p" onClick={saveProduct}>{editingId ? 'Actualizar producto' : 'Guardar producto'}</button>
          <button onClick={clearForm}>Limpiar</button>
        </div>
      </div>

      {/* SECCIÓN DE COMBOS */}
      <div className="c" style={{ marginTop: '20px', border: '1px solid var(--c1)' }}>
        <h2>Gestor de Combos y Promociones ({combos.length})</h2>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '700px', marginBottom: '24px' }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', padding: '10px 8px', borderBottom: '1px solid rgba(0,242,254,0.3)' }}>Nombre del Combo</th>
              <th style={{ textAlign: 'left', padding: '10px 8px', borderBottom: '1px solid rgba(0,242,254,0.3)' }}>Precio Oferta (COP)</th>
              <th style={{ textAlign: 'center', padding: '10px 8px', borderBottom: '1px solid rgba(0,242,254,0.3)' }}>Activo</th>
              <th style={{ textAlign: 'right', padding: '10px 8px', borderBottom: '1px solid rgba(0,242,254,0.3)' }}>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {combos.length > 0 ? combos.map(c => {
              const outOfStock = c.items.some(itemId => {
                const p = products.find(prod => prod.id === itemId);
                return !p || p.stock === 0;
              });
              return (
              <tr key={c.id}>
                <td style={{ padding: '10px 8px', borderBottom: '1px solid var(--ln)', verticalAlign: 'middle' }}>
                  <b style={{ color: 'var(--c1)' }}>{c.name}</b><br/>
                  <small className="mut">{c.items.map(itemId => products.find(p => p.id === itemId)?.name || 'Producto eliminado').join(' + ')}</small>
                </td>
                <td style={{ padding: '10px 8px', borderBottom: '1px solid var(--ln)', verticalAlign: 'middle' }}><b style={{ color: 'var(--tx)' }}>${c.price.toLocaleString('es-CO')}</b></td>
                <td style={{ textAlign: 'center', padding: '10px 8px', borderBottom: '1px solid var(--ln)', verticalAlign: 'middle' }}>
                  {outOfStock ? <span style={{ color: '#ff8a9b', fontSize: '0.85rem', fontWeight: 'bold' }}>Falta Stock</span> : <input type="checkbox" checked={c.stock === 1} onChange={() => toggleComboStock(c)} style={{ width: 'auto' }} />}
                </td>
                <td style={{ padding: '10px 8px', borderBottom: '1px solid var(--ln)', verticalAlign: 'middle' }}>
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                    <button onClick={() => editCombo(c)}>Editar</button> 
                    <button className="dn" onClick={() => deleteCombo(c.id, c.name)}>Eliminar</button>
                  </div>
                </td>
              </tr>
            )}) : <tr><td colSpan="4" className="mut" style={{ padding: '10px 8px' }}>No hay combos creados.</td></tr>}
          </tbody>
        </table>

        <h3 style={{ marginBottom: '15px' }}>{editingComboId ? 'Editar Combo' : 'Crear Nuevo Combo'}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px' }}>
          <div style={{ background: '#0b1220', padding: '15px', borderRadius: '10px', border: '1px solid var(--ln)', maxHeight: '300px', overflowY: 'auto' }}>
            <h4 style={{ marginBottom: '10px', color: 'var(--mut)' }}>Selecciona los productos (Mín. 2)</h4>
            {products.map(p => (
              <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', cursor: 'pointer', color: p.stock === 0 ? 'var(--mut)' : 'var(--tx)' }}>
                <input type="checkbox" checked={comboForm.items.includes(p.id)} onChange={() => handleComboItemToggle(p.id)} style={{ width: 'auto' }} />
                <span>{p.name} {p.stock === 0 && <small style={{ color: '#ff8a9b' }}>(Agotado)</small>}</span>
              </label>
            ))}
          </div>
          <div>
            <div className="g">
              <label>Nombre del Combo<input placeholder="Ej: Combo Viajero" value={comboForm.name} onChange={e => setComboForm({...comboForm, name: e.target.value})} /></label>
              <label>Precio Oferta (COP) <span style={{ fontSize: '0.75rem', color: 'var(--mut)' }}>Suma normal: ${comboOriginalSum.toLocaleString('es-CO')}</span>
                <input type="number" value={comboForm.price} onChange={e => setComboForm({...comboForm, price: e.target.value})} />
              </label>
              <label style={{ gridColumn: '1 / -1' }}>Ruta de la imagen (Opcional)<input placeholder="Ej: /images/combos/promo1.jpg" value={comboForm.image} onChange={e => setComboForm({...comboForm, image: e.target.value})} /></label>
            </div>
            <label style={{ marginTop: '12px' }}>Descripción corta<textarea rows="2" value={comboForm.desc} onChange={e => setComboForm({...comboForm, desc: e.target.value})}></textarea></label>
            <label style={{ marginTop: '12px', display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input type="checkbox" checked={comboForm.stock} onChange={e => setComboForm({...comboForm, stock: e.target.checked})} style={{ width: 'auto' }} /> Activar Combo
            </label>
            <div style={{ marginTop: '14px', display: 'flex', gap: '10px' }}>
              <button className="p" onClick={saveCombo}>{editingComboId ? 'Actualizar Combo' : 'Guardar Combo'}</button>
              <button onClick={clearComboForm}>Limpiar</button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}