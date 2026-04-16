import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';
import { useNavigate } from 'react-router-dom';

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  return useContext(AuthContext);
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('userToken');
      const storedUser = localStorage.getItem('userInfo');

      if (token && storedUser) {
        setUser(JSON.parse(storedUser));
      }
      setLoading(false);
    };

    checkAuth();
  }, []);

  const login = async (username, password) => {
    try {
      const response = await api.post('/auth/login', { username, password });
      const { token, user } = response.data;

      localStorage.setItem('userToken', token);
      localStorage.setItem('userInfo', JSON.stringify(user));
      setUser(user);
      
      return user; 
    } catch (error) {
        console.error("Login failed", error);
        throw error;
    }
  };

  const logout = () => {
    localStorage.removeItem('userToken');
    localStorage.removeItem('userInfo');
    setUser(null);
    navigate('/');
  };

  const value = {
    user,
    login,
    logout,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};


//c’est le cerveau de la sécurité de l’application : il dit qui est connecté, qui peut voir quoi, et il conserve cette information pendant toute la session.
// Vérifie au démarrage si un token et des informations utilisateur sont présents dans localStorage et restaure la session.
// Fournit une fonction login qui appelle l’API, stocke le token et l’utilisateur, et met à jour l’état.

// Fournit une fonction logout qui efface les données locales, réinitialise l’état et redirige vers l’accueil.

// Empêche le rendu des enfants tant que la vérification initiale n’est pas terminée (loading).