import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import StoreFront from './pages/StoreFront';
import AdminPanel from './pages/AdminPanel';

function App() {
  return (
    <Router>
      <Routes>
        {/* Ruta para clientes */}
        <Route path="/" element={<StoreFront />} />
        
        {/* Ruta para ti */}
        <Route path="/admin" element={<AdminPanel />} />
      </Routes>
    </Router>
  );
}

export default App;