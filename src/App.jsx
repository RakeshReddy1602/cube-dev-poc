import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { CubeProvider } from '@cubejs-client/react';
import { cubejsApi } from './cubejsApi';
import { AppProvider } from './AppContext';

import Layout from './components/Layout';
import Login from './pages/Login';
import RmDashboard from './pages/RmDashboard';
import ClientDashboard from './pages/ClientDashboard';

export default function App() {
  return (
    <CubeProvider cubeApi={cubejsApi}>
      <AppProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            
            <Route element={<Layout />}>
              <Route path="/dashboard" element={<RmDashboard />} />
              <Route path="/client/:clientId" element={<ClientDashboard />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Route>
          </Routes>
        </Router>
      </AppProvider>
    </CubeProvider>
  );
}
