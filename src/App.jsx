import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import StoreFront from './pages/StoreFront';

// El panel (y la autenticación de Firebase) solo se descargan al entrar a /admin
const AdminPanel = lazy(() => import('./pages/AdminPanel'));

function App() {
  return (
    <Router>
      <Routes>
        {/* Ruta para clientes */}
        <Route path="/" element={<StoreFront />} />
        
        {/* Ruta para ti */}
        <Route
          path="/admin"
          element={
            <Suspense fallback={<p style={{ padding: '2rem', color: '#8b97b3' }}>Cargando panel…</p>}>
              <AdminPanel />
            </Suspense>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;