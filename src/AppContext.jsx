import React, { createContext, useContext, useState } from 'react';

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [auth, setAuth] = useState(() => {
    const s = localStorage.getItem('auth');
    return s ? JSON.parse(s) : null;
  });

  const login = async (serverUrl) => {
    const res = await fetch(`${serverUrl}/api/login`, { method: 'POST' });
    if (!res.ok) throw new Error(`Server responded ${res.status}`);
    const { token, rmId } = await res.json();
    const authData = { token, serverUrl, rmId };
    setAuth(authData);
    localStorage.setItem('auth', JSON.stringify(authData));
  };

  const logout = () => {
    setAuth(null);
    localStorage.removeItem('auth');
  };

  return (
    <AppContext.Provider value={{
      rmId:      auth?.rmId      ?? null,
      token:     auth?.token     ?? null,
      serverUrl: auth?.serverUrl ?? null,
      login,
      logout,
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => useContext(AppContext);
