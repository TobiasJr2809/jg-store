import React, { useState, useEffect } from 'react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import ProductArt from '../components/ProductArt';
import '../App.css';

const DEFAULT_IMG = '/placeholder.svg';

export default function StoreFront() {
  // Estado para los Ajustes Dinámicos (WhatsApp y Envíos)
  const [storeSettings, setStoreSettings] = useState({ wa: '573112490110', shipBaq: 8000, shipNac: 18000 });

  const [products, setProducts] = useState([]);
  const [rawCombos, setRawCombos] = useState([]); 
  const [combos, setCombos] = useState([]); 
  const [cart, setCart] = useState(() => {
    try { return JSON.parse(localStorage.getItem('jg_cart_react')) || {}; } catch { return {}; }
  });
  
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState('f');
  const [maxPrice, setMaxPrice] = useState(0); 
  const [priceLimit, setPriceLimit] = useState(0); 
  const [category, setCategory] = useState('Todos');

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  
  // El checkout form ahora solo usa las dos opciones de envío
  const [checkoutForm, setCheckoutForm] = useState({ name: '', phone: '', city: '', address: '', ship: 'Domicilio Barranquilla', pay: 'Nequi' });
  
  const [mousePos, setMousePos] = useState({ x: -260, y: -260 });
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const unsubProducts = onSnapshot(collection(db, "products"), (snapshot) => {
      const prods = snapshot.docs.map(doc => {
        const data = doc.data();
        const basePrice = Number(String(data.price || 0).replace(/\D/g, '')); 
        const discount = Number(data.discount) || 0;
        const finalPrice = discount > 0 ? basePrice - (basePrice * (discount / 100)) : basePrice;
        return { id: doc.id, ...data, basePrice, price: finalPrice };
      });
      setProducts(prods);

      if (prods.length > 0) {
        const highest = Math.max(...prods.map(p => p.price));
        setMaxPrice(highest);
        setPriceLimit(highest);
      }
    });

    const unsubCombos = onSnapshot(collection(db, "combos"), (snapshot) => {
      setRawCombos(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    // Escuchar Ajustes Dinámicos en Tiempo Real
    const unsubSettings = onSnapshot(doc(db, "settings", "global"), (docSnap) => {
      if (docSnap.exists()) {
        setStoreSettings(prev => ({ ...prev, ...docSnap.data() }));
      }
    });

    // Solo seguimos el puntero en equipos con mouse y una vez por cuadro:
    // en celular evita repintar toda la página mientras se desliza el dedo
    const hasMouse = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let frame = 0;
    const handleGlobalMove = (e) => {
      if (frame) return;
      const { clientX, clientY } = e;
      frame = requestAnimationFrame(() => { frame = 0; setMousePos({ x: clientX, y: clientY }); });
    };
    const handleScroll = () => setIsScrolled(window.scrollY > 30);
    if (hasMouse) window.addEventListener('pointermove', handleGlobalMove);
    window.addEventListener('scroll', handleScroll, { passive: true });
    
    return () => {
      unsubProducts();
      unsubCombos();
      unsubSettings();
      window.removeEventListener('pointermove', handleGlobalMove);
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    const processed = rawCombos.map(data => {
      const sumBase = (data.items || []).reduce((sum, itemId) => {
         const p = products.find(prod => prod.id === itemId);
         return sum + (p ? p.basePrice : 0);
      }, 0);
      
      const isOutOfStock = (data.items || []).some(itemId => {
         const p = products.find(prod => prod.id === itemId);
         return !p || p.stock === 0;
      });

      return { 
        ...data, basePrice: sumBase, price: Number(data.price) || 0, stock: (data.stock === 1 && !isOutOfStock) ? 1 : 0 
      };
    });
    setCombos(processed);
  }, [products, rawCombos]);

  useEffect(() => { localStorage.setItem('jg_cart_react', JSON.stringify(cart)); }, [cart]);

  // Accesibilidad: la tecla Escape cierra las ventanas abiertas
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setSelectedProduct(null);
      setIsCartOpen(false);
      setIsCheckoutOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleCardMove = (e) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    card.style.setProperty('--ry', `${(x - 0.5) * 12}deg`);
    card.style.setProperty('--rx', `${(0.5 - y) * 12}deg`);
    card.style.setProperty('--mx', `${x * 100}%`);
    card.style.setProperty('--my', `${y * 100}%`);
  };
  const handleCardLeave = (e) => {
    const card = e.currentTarget;
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
  };

  const addToCart = (id) => { setCart(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 })); setSelectedProduct(null); };
  const updateQty = (id, delta) => setCart(prev => { const newCart = { ...prev }; newCart[id] = (newCart[id] || 0) + delta; if (newCart[id] <= 0) delete newCart[id]; return newCart; });

  const fullCatalog = [...products, ...combos];
  const cartItems = Object.keys(cart).map(id => {
    const p = fullCatalog.find(prod => prod.id === id);
    return p ? { ...p, price: typeof p.price === 'number' ? p.price : Number(String(p.price).replace(/\D/g, '')) || 0, qty: cart[id] } : null;
  }).filter(Boolean);

  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0);
  const cartSubtotal = cartItems.reduce((sum, item) => sum + (item.price * item.qty), 0);
  
  // Cálculo de envío basado en los ajustes dinámicos
  const shippingCost = checkoutForm.ship === 'Domicilio Barranquilla' ? Number(storeSettings.shipBaq) : Number(storeSettings.shipNac);

  const categories = ['Todos', ...new Set(products.map(p => p.cat))];
  let filteredProducts = products.filter(p => p.price <= priceLimit && (category === 'Todos' || p.cat === category) && (p.name.toLowerCase().includes(search.toLowerCase()) || (p.desc && p.desc.toLowerCase().includes(search.toLowerCase()))));
  if (sortOrder === 'a') filteredProducts.sort((a, b) => a.price - b.price);
  if (sortOrder === 'd') filteredProducts.sort((a, b) => b.price - a.price);

  return (
    <>
      <style>{`
        @keyframes scrollText { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        .ribbon-wrap { position: absolute; bottom: 0; left: 0; width: 100%; overflow: hidden; background: rgba(11, 18, 32, 0.6); border-top: 1px solid var(--ln); padding: 12px 0; white-space: nowrap; display: flex; }
        .ribbon-track { display: inline-block; white-space: nowrap; animation: scrollText 25s linear infinite; }
        .ribbon-track span { display: inline-block; padding: 0 30px; color: var(--mut); font-size: 0.9rem; }
        .ribbon-track b { color: var(--tx); font-weight: normal; }
        .prod-img { width: 75%; height: 75%; object-fit: contain; filter: drop-shadow(0 15px 25px rgba(0, 0, 0, 0.5)); transition: transform 0.3s; }
        .card:hover .prod-img { transform: scale(1.08); }
      `}</style>
      
      <svg aria-hidden="true" focusable="false" width="0" height="0" style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}>
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#00f2fe"/><stop offset="1" stopColor="#4facfe"/></linearGradient>
          <linearGradient id="gd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2540"/><stop offset="1" stopColor="#0e1424"/></linearGradient>
        </defs>
      </svg>

      <a className="skip" href="#cat">Saltar al catálogo</a>
      <div className="aur" aria-hidden="true"><i></i><i></i><i></i></div>
      <div id="spot" aria-hidden="true" style={{ transform: `translate(${mousePos.x}px, ${mousePos.y}px)` }}></div>
      
      <header id="nav" className={isScrolled ? 'sc' : ''}>
        <a className="logo" href="/" style={{ textDecoration: 'none', color: 'inherit' }}>J&amp;G <b>Store</b></a>
        <nav className="nl" aria-label="Principal"><a href="#cat">Catálogo</a>{combos.length > 0 && <a href="#combos">Combos</a>}<a href="#gar">Garantía</a><a href="#res">Opiniones</a></nav>
        <button id="cbtn" aria-label={`Abrir carrito, ${cartCount} ${cartCount === 1 ? 'producto' : 'productos'}`} onClick={() => setIsCartOpen(true)} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <svg aria-hidden="true" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round"><path d="M6 6h15l-1.5 9h-12zM6 6L5 3H2"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg>
          <span id="cnt" aria-hidden="true" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', paddingTop: '1px' }}>{cartCount}</span>
        </button>
      </header>

      <main>
        <section className="hero" style={{ position: 'relative', paddingBottom: '90px' }}>
          <div>
            <h1 id="h1" className="rv v" translate="no">Tu tecnología, lista en Barranquilla</h1>
            <p>AirPods, relojes inteligentes, bafles y cargadores con garantía. Elige, arma tu carrito y envíanos el pedido por WhatsApp.</p>
            <div className="cta"><a className="btn mag" href="#cat">Ver catálogo</a><a className="btn gh mag" href={`https://wa.me/${storeSettings.wa}`} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a></div>
          </div>
          <div className="stage" id="stage">
            <div className="ring"></div><div className="ring"></div>
            <div className="fl" data-d="26" style={{ left: '19%', top: '22%', width: '62%', transform: `translate(${(mousePos.x/window.innerWidth - 0.5) * 26}px, ${(mousePos.y/window.innerHeight - 0.5) * 26}px)` }}>
              <div className="art" style={{ '--h': '0deg', background: 'none' }}><ProductArt type="pods" hue={0} /></div>
            </div>
            <div className="fl" data-d="50" style={{ right: '-2%', bottom: '6%', width: '30%', transform: `translate(${(mousePos.x/window.innerWidth - 0.5) * 50}px, ${(mousePos.y/window.innerHeight - 0.5) * 50}px)` }}>
              <div className="art" style={{ '--h': '0deg', background: 'none' }}><ProductArt type="watch" hue={0} /></div>
            </div>
            <div className="fl" data-d="35" style={{ left: '-5%', top: '5%', width: '25%', transform: `translate(${(mousePos.x/window.innerWidth - 0.5) * 35}px, ${(mousePos.y/window.innerHeight - 0.5) * 35}px)`, zIndex: 1, opacity: 0.9 }}>
              <div className="art" style={{ '--h': '160deg', background: 'none' }}><ProductArt type="speaker" hue={160} /></div>
            </div>
            <div className="fl" data-d="40" style={{ right: '8%', top: '-8%', width: '22%', transform: `translate(${(mousePos.x/window.innerWidth - 0.5) * 40}px, ${(mousePos.y/window.innerHeight - 0.5) * 40}px)`, zIndex: 1, opacity: 0.8 }}>
              <div className="art" style={{ '--h': '280deg', background: 'none' }}><ProductArt type="case" hue={280} /></div>
            </div>
          </div>
          <div className="ribbon-wrap">
            <div className="ribbon-track">
              <span><b>Pedido directo</b> por WhatsApp</span><span>•</span><span>Envíos en <b>Barranquilla</b> y a todo el país</span><span>•</span><span><b>Garantía</b> en tus productos</span><span>•</span><span>Nequi · Bancolombia · <b>Contraentrega</b></span><span>•</span>
              <span><b>Pedido directo</b> por WhatsApp</span><span>•</span><span>Envíos en <b>Barranquilla</b> y a todo el país</span><span>•</span><span><b>Garantía</b> en tus productos</span><span>•</span><span>Nequi · Bancolombia · <b>Contraentrega</b></span><span>•</span>
            </div>
          </div>
        </section>

        <section className="sec" id="cat">
          <h2 className="rv v">Catálogo</h2><p className="sub rv v">Busca, filtra por categoría y ordena por precio.</p>
          <div className="bar">
            <input type="search" aria-label="Buscar productos" placeholder="Buscar AirPods, bafle..." value={search} onChange={e => setSearch(e.target.value)} />
            <select aria-label="Ordenar productos" value={sortOrder} onChange={e => setSortOrder(e.target.value)} style={{ width: 'auto', flex: 'none', minWidth: '150px' }}><option value="f">Destacados</option><option value="a">Menor precio</option><option value="d">Mayor precio</option></select>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>Hasta <input type="range" aria-label="Precio máximo" min="0" max={maxPrice} value={priceLimit} onChange={e => setPriceLimit(Number(e.target.value))} /><b id="mxv">${priceLimit.toLocaleString('es-CO')}</b></label>
          </div>
          <div id="chips" role="group" aria-label="Categorías">{categories.map(c => <button key={c} type="button" aria-pressed={category === c} className={`chip ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>{c}</button>)}</div>

          <div className="grid">
            {filteredProducts.length > 0 ? filteredProducts.map((p, i) => (
              <article className="card" key={p.id} style={{ '--i': i }} onPointerMove={handleCardMove} onPointerLeave={handleCardLeave} onClick={() => setSelectedProduct(p)}>
                <div className="art">
                  <img loading="lazy" decoding="async" src={p.image || DEFAULT_IMG} alt={p.name} className="prod-img" />
                  {p.tag && <span className={p.tag === 'Agotado' ? 'tag out' : 'tag'}>{p.tag}</span>}
                  {p.stock === 0 && <span className="tag out" style={{ top: 'auto', bottom: '6px' }}>Agotado</span>}
                </div>
                <h3><button type="button" className="card-link" onClick={() => setSelectedProduct(p)}>{p.name}</button></h3><p className="cc">{p.cat}</p>
                <div className="row">
                  <b>{p.discount > 0 ? <span style={{ display: 'flex', flexDirection: 'column', lineHeight: '1.2' }}><small style={{ textDecoration: 'line-through', color: 'var(--mut)', fontSize: '0.8rem', fontWeight: 'normal' }}>${p.basePrice.toLocaleString('es-CO')}</small>${p.price.toLocaleString('es-CO')}</span> : `$${p.price.toLocaleString('es-CO')}`}</b>
                  <button className="btn sm" aria-label={`Agregar ${p.name} al carrito`} disabled={p.stock === 0} onClick={(e) => { e.stopPropagation(); addToCart(p.id); }}>Agregar</button>
                </div>
              </article>
            )) : <p className="empty">No encontramos productos con esos filtros.</p>}
          </div>
        </section>

        {combos.length > 0 && (
          <section className="sec" id="combos" style={{ paddingTop: '0' }}>
            <h2 className="rv v">Promociones y Combos</h2><p className="sub rv v">Aprovecha estos paquetes especiales pensados para ti.</p>
            <div className="grid">
              {combos.map((c, i) => (
                <article className="card" key={c.id} style={{ '--i': i, borderColor: 'var(--c1)', boxShadow: '0 0 15px rgba(0, 242, 254, 0.08)' }} onPointerMove={handleCardMove} onPointerLeave={handleCardLeave} onClick={() => setSelectedProduct(c)}>
                  <div className="art" style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                    {c.image ? (
                       <img loading="lazy" decoding="async" src={c.image} alt={c.name} className="prod-img" />
                    ) : (
                       (c.items || []).slice(0, 2).map((itemId, idx) => {
                         const p = products.find(prod => prod.id === itemId);
                         if (!p) return null;
                         return <img loading="lazy" decoding="async" key={idx} src={p.image || DEFAULT_IMG} className="prod-img" style={{ position: 'absolute', width: '60%', transform: `translateX(${idx === 0 ? '-25%' : '25%'})` }} alt="" />;
                       })
                    )}
                    <span className="tag" style={{ background: 'var(--gr)', color: '#04101a', zIndex: 2 }}>Super Combo</span>
                    {c.stock === 0 && <span className="tag out" style={{ top: 'auto', bottom: '6px', zIndex: 2 }}>Agotado</span>}
                  </div>
                  <h3 style={{ color: 'var(--c1)' }}><button type="button" className="card-link" onClick={() => setSelectedProduct(c)}>{c.name}</button></h3><p className="cc">{c.desc}</p>
                  <div className="row">
                    <b><span style={{ display: 'flex', flexDirection: 'column', lineHeight: '1.2' }}><small style={{ textDecoration: 'line-through', color: 'var(--mut)', fontSize: '0.8rem', fontWeight: 'normal' }}>${c.basePrice.toLocaleString('es-CO')}</small>${c.price.toLocaleString('es-CO')}</span></b>
                    <button className="btn sm" aria-label={`Agregar ${c.name} al carrito`} disabled={c.stock === 0} onClick={(e) => { e.stopPropagation(); addToCart(c.id); }}>Agregar</button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        <section className="sec" id="gar">
          <h2 className="rv v">Compra con tranquilidad</h2>
          <div className="g3">
            <div className="rv v"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="url(#g)" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg><h3>Garantía en tus productos</h3><p>Si algo falla, te lo cambiamos o lo reparamos.</p></div>
            <div className="rv v"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="url(#g)" strokeWidth="1.8" strokeLinejoin="round"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.5"/><circle cx="17" cy="18" r="1.5"/></svg><h3>Envíos locales y nacionales</h3><p>Domicilio en Barranquilla, envío a todo el país.</p></div>
            <div className="rv v"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="url(#g)" strokeWidth="1.8" strokeLinejoin="round"><path d="M4 5h16v11H9l-5 4z"/></svg><h3>Atención directa</h3><p>Paga con Nequi, Bancolombia o contraentrega.</p></div>
          </div>
        </section>

        <section className="sec" id="res">
          <h2 className="rv v">Lo que dicen nuestros clientes</h2>
          <div className="g3">
            <div className="rv v"><p>“Pedí por WhatsApp y me confirmaron el mismo día. Los AirPods llegaron sellados.”</p><p style={{ marginTop: '12px' }}><b>Laura M.</b> · Barranquilla</p></div>
            <div className="rv v"><p>“El reloj funciona perfecto y me ayudaron a configurarlo.”</p><p style={{ marginTop: '12px' }}><b>Andrés P.</b> · Soledad</p></div>
            <div className="rv v"><p>“Buen precio en el bafle y el envío a Bogotá llegó rápido.”</p><p style={{ marginTop: '12px' }}><b>Camila R.</b> · Bogotá</p></div>
          </div>
        </section>
      </main>

      <footer style={{ padding: '35px 5%', borderTop: '1px solid var(--ln)', background: '#0b1220', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: 'var(--mut)', flexWrap: 'wrap', gap: '15px' }}>
        <span className="logo" style={{ color: 'var(--tx)', fontSize: '1.2rem', fontFamily: 'Orbitron, sans-serif' }}>J&amp;G <b style={{ color: 'var(--c1)' }}>Store</b></span>
        <span style={{ fontSize: '0.95rem' }}>Barranquilla, Colombia · Envíos nacionales</span>
      </footer>

      {/* Botón WhatsApp Flotante alimentado por la BD */}
      <a href={`https://wa.me/${storeSettings.wa}`} target="_blank" rel="noopener noreferrer" aria-label="Escríbenos por WhatsApp" style={{ position: 'fixed', bottom: '25px', right: '25px', width: '60px', height: '60px', background: '#25D366', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', boxShadow: '0 4px 15px rgba(37, 211, 102, 0.4)', zIndex: 90, transition: 'transform 0.2s', border: '2px solid rgba(255,255,255,0.1)' }} onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.1)'} onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}>
        <svg aria-hidden="true" width="34" height="34" viewBox="0 0 24 24" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>
      </a>

      <div className={`ov ${selectedProduct ? 'on' : ''}`} style={{ zIndex: 100 }} onClick={(e) => { if (e.target === e.currentTarget) setSelectedProduct(null); }}>
        {selectedProduct && (
          <div className="box pm" role="dialog" aria-modal="true" aria-labelledby="pm-titulo">
            <button type="button" className="x" aria-label="Cerrar" autoFocus onClick={() => setSelectedProduct(null)}>✕</button>
            <div className="art pm-art">
              {selectedProduct.isCombo && !selectedProduct.image ? (
                (selectedProduct.items || []).slice(0, 2).map((itemId, idx) => {
                  const p = products.find(prod => prod.id === itemId);
                  if (!p) return null;
                  return <img loading="lazy" decoding="async" key={idx} src={p.image || DEFAULT_IMG} style={{ position: 'absolute', width: '60%', transform: `translateX(${idx === 0 ? '-25%' : '25%'})` }} className="prod-img" alt="" />;
                })
              ) : (
                <img loading="lazy" decoding="async" src={selectedProduct.image || DEFAULT_IMG} alt={selectedProduct.name} className="prod-img" />
              )}
            </div>
            <div className="pm-info">
              <p className="cc">{selectedProduct.isCombo ? 'Súper Combo' : selectedProduct.cat}</p>
              <h2 id="pm-titulo">{selectedProduct.name}</h2>
              <p className="d">{selectedProduct.desc}</p>
              {!selectedProduct.isCombo && selectedProduct.f && <ul style={{ margin: '15px 0 20px 20px', color: 'var(--mut)', lineHeight: '1.8' }}>{selectedProduct.f.map((feature, i) => <li key={i}>{feature}</li>)}</ul>}
              {selectedProduct.isCombo && <div style={{ margin: '15px 0 20px 0', color: 'var(--mut)', fontSize: '0.9rem' }}><strong>Incluye:</strong><br/>{(selectedProduct.items || []).map(itemId => { const p = products.find(prod => prod.id === itemId); return p ? `• ${p.name}` : ''; }).join('\n')}</div>}
              <div className="row" style={{ marginTop: '20px' }}>
                <b style={{ fontSize: '1.8rem' }}>
                  {(selectedProduct.discount > 0 || selectedProduct.isCombo) ? <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>${selectedProduct.price.toLocaleString('es-CO')}<small style={{ textDecoration: 'line-through', color: 'var(--mut)', fontSize: '1rem', fontWeight: 'normal' }}>${selectedProduct.basePrice.toLocaleString('es-CO')}</small></span> : `$${selectedProduct.price.toLocaleString('es-CO')}`}
                </b>
                <button className="btn" disabled={selectedProduct.stock === 0} onClick={() => addToCart(selectedProduct.id)}>{selectedProduct.stock === 0 ? 'Agotado' : 'Agregar al carrito'}</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {isCartOpen && <div className="ov on" style={{ zIndex: 85 }} onClick={() => setIsCartOpen(false)}></div>}
      <aside id="dr" className={isCartOpen ? 'on' : ''} aria-label="Carrito" inert={!isCartOpen}>
        <header><h3>Tu carrito</h3><button type="button" className="x" aria-label="Cerrar carrito" style={{ position: 'static' }} onClick={() => setIsCartOpen(false)}>✕</button></header>
        <div id="items">
          {cartItems.length > 0 ? cartItems.map(item => (
            <div className="it" key={item.id}>
              <div className="art" style={{ position: 'relative', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                {item.isCombo && !item.image ? (
                  (item.items || []).slice(0, 2).map((itemId, idx) => {
                    const p = products.find(prod => prod.id === itemId);
                    return p ? <img loading="lazy" decoding="async" key={idx} src={p.image || DEFAULT_IMG} style={{ position: 'absolute', width: '60%', transform: `translateX(${idx===0?'-25%':'25%'}) scale(0.9)` }} className="prod-img" alt="" /> : null;
                  })
                ) : <img loading="lazy" decoding="async" src={item.image || DEFAULT_IMG} style={{ width: '80%', height: '80%', objectFit: 'contain' }} alt={item.name} />}
              </div>
              <div><b>{item.name}</b><div className="cc">${item.price.toLocaleString('es-CO')}</div><div className="q"><button aria-label={`Quitar una unidad de ${item.name}`} onClick={() => updateQty(item.id, -1)} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>−</button><span style={{ padding: '0 5px' }}>{item.qty}</span><button aria-label={`Agregar una unidad de ${item.name}`} onClick={() => updateQty(item.id, 1)} style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}>+</button></div></div>
              <button aria-label={`Eliminar ${item.name} del carrito`} onClick={() => updateQty(item.id, -99)} style={{ color: 'var(--mut)', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>✕</button>
            </div>
          )) : <p className="empty">Tu carrito está vacío.</p>}
        </div>
        <div className="tot"><span>Total parcial</span><b>${cartSubtotal.toLocaleString('es-CO')}</b></div>
        <button className="btn" disabled={cartItems.length === 0} onClick={() => { setIsCartOpen(false); setIsCheckoutOpen(true); }}>Finalizar pedido</button>
      </aside>

      <div className={`ov ${isCheckoutOpen ? 'on' : ''}`} inert={!isCheckoutOpen}>
        <div className="box" style={{ width: 'min(520px, 100%)' }} role="dialog" aria-modal="true" aria-labelledby="ck-titulo">
          <button type="button" className="x" aria-label="Cerrar" onClick={() => setIsCheckoutOpen(false)}>✕</button>
          <h2 id="ck-titulo" style={{ fontSize: '1.8rem' }}>Datos de entrega</h2>
          <div className="fm">
            <input aria-label="Nombre completo" autoComplete="name" placeholder="Nombre completo" value={checkoutForm.name} onChange={e => setCheckoutForm({...checkoutForm, name: e.target.value})} />
            <input type="tel" aria-label="Teléfono" autoComplete="tel" placeholder="Teléfono" value={checkoutForm.phone} onChange={e => setCheckoutForm({...checkoutForm, phone: e.target.value})} />
            <input aria-label="Ciudad o barrio" autoComplete="address-level2" placeholder="Ciudad / Barrio" value={checkoutForm.city} onChange={e => setCheckoutForm({...checkoutForm, city: e.target.value})} />
            <input aria-label="Dirección de entrega" autoComplete="street-address" placeholder="Dirección de entrega" value={checkoutForm.address} onChange={e => setCheckoutForm({...checkoutForm, address: e.target.value})} />
            <select aria-label="Tipo de envío" value={checkoutForm.ship} onChange={e => setCheckoutForm({...checkoutForm, ship: e.target.value})}>
               <option value="Domicilio Barranquilla">Domicilio Barranquilla</option>
               <option value="Envío nacional">Envío nacional</option>
            </select>
            <select aria-label="Método de pago" value={checkoutForm.pay} onChange={e => setCheckoutForm({...checkoutForm, pay: e.target.value})}><option>Nequi</option><option>Bancolombia</option><option>Efectivo contraentrega</option></select>
          </div>
          <div className="sm2"><span>Subtotal</span><span>${cartSubtotal.toLocaleString('es-CO')}</span></div>
          <div className="sm2"><span>Envío</span><span>{shippingCost ? '$'+shippingCost.toLocaleString('es-CO') : 'Gratis'}</span></div>
          <div className="tot"><span>Total</span><b>${(cartSubtotal + shippingCost).toLocaleString('es-CO')}</b></div>
          <button className="btn" style={{ width: '100%' }} onClick={() => {
            const { name, phone, city, address, ship, pay } = checkoutForm;
            if (!name || !phone || !city || !address) return alert('Por favor completa todos los datos de entrega.');
            const itemsList = cartItems.map(item => `• ${item.qty} x ${item.name} — $${(item.price * item.qty).toLocaleString('es-CO')}`).join('\n');
            const message = `*Nuevo pedido · J&G Store*\n\n${itemsList}\n\nSubtotal: $${cartSubtotal.toLocaleString('es-CO')}\nEnvío (${ship}): ${shippingCost ? '$'+shippingCost.toLocaleString('es-CO') : 'Gratis'}\n*Total: $${(cartSubtotal + shippingCost).toLocaleString('es-CO')}*\n\nNombre: ${name}\nTeléfono: ${phone}\nCiudad / Barrio: ${city}\nDirección: ${address}\nPago: ${pay}`;
            window.open(`https://wa.me/${storeSettings.wa}?text=${encodeURIComponent(message)}`, '_blank');
            setCart({}); setCheckoutForm({ name: '', phone: '', city: '', address: '', ship: 'Domicilio Barranquilla', pay: 'Nequi' }); setIsCheckoutOpen(false);
          }}>Enviar pedido por WhatsApp</button>
        </div>
      </div>
    </>
  );
}