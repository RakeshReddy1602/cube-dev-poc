import React from 'react';
import { Outlet, Navigate, useNavigate } from 'react-router-dom';
import { useAppContext } from '../AppContext';
import { LogOut, LayoutDashboard } from 'lucide-react';

export default function Layout() {
  const { rmId, logout } = useAppContext();
  const navigate = useNavigate();

  if (!rmId) {
    return <Navigate to="/login" replace />;
  }

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200">
      <nav className="bg-slate-900 border-b border-slate-800 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center cursor-pointer" onClick={() => navigate('/dashboard')}>
              <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center mr-3">
                <LayoutDashboard size={18} className="text-white" />
              </div>
              <span className="font-bold text-xl text-white tracking-tight">Cube.dev Wealth</span>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="text-sm text-slate-400">
                Logged in as RM #{rmId}
              </div>
              <button 
                onClick={handleLogout}
                className="flex items-center text-sm font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-2 rounded-lg transition-colors"
              >
                <LogOut size={16} className="mr-2" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
