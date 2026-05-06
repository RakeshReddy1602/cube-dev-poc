import React, { createContext, useContext, useState } from 'react';

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  // Read synchronously so Layout never sees null on first render
  const [rmId, setRmId] = useState(() => {
    const stored = localStorage.getItem('rmId');
    return stored ? parseInt(stored, 10) : null;
  });

  const login = (id) => {
    setRmId(id);
    localStorage.setItem('rmId', id);
  };

  const logout = () => {
    setRmId(null);
    localStorage.removeItem('rmId');
  };

  return (
    <AppContext.Provider value={{ rmId, login, logout }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => useContext(AppContext);
