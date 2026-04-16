import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { ThemeProvider as MuiThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

const ThemeContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');

  const muiTheme = useMemo(() => 
    createTheme({
      palette: {
        mode: theme,
        primary: {
          main: '#7ED957', 
        },
        background: {
          default: theme === 'dark' ? '#111827' : '#ffffff',
          paper: theme === 'dark' ? '#1f2937' : '#ffffff',
        },
      },
      typography: {
        fontFamily: '"Poppins", sans-serif',
      },
    }), [theme]);

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prevTheme) => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      <MuiThemeProvider theme={muiTheme}>
        <CssBaseline />
        {children}
      </MuiThemeProvider>
    </ThemeContext.Provider>
  );
};

// Permet à l’utilisateur de passer du mode clair au mode sombre selon ses préférences, réduisant la fatigue visuelle en environnement peu lumineux.