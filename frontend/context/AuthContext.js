import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiService } from '../services/api';

const USER_KEY = '@fixmate_user_profile';
const LANG_KEY = '@fixmate_language';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [user, setUser] = useState(null);
  const [language, setLanguageState] = useState('en');

  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      try {
        const [rawUser, savedLang, token] = await Promise.all([
          AsyncStorage.getItem(USER_KEY),
          AsyncStorage.getItem(LANG_KEY),
          apiService.getAuthToken(),
        ]);
        if (!mounted) return;
        if (rawUser) {
          setUser(JSON.parse(rawUser));
        }
        if (savedLang === 'ml' || savedLang === 'en') {
          setLanguageState(savedLang);
        }
        if (token) {
          try {
            const freshUser = await apiService.getMe();
            if (mounted && freshUser) {
              setUser(freshUser);
              await AsyncStorage.setItem(USER_KEY, JSON.stringify(freshUser));
            }
          } catch {
            // Keep cached profile if backend temporarily unreachable
          }
        }
      } catch {
        // Ignore hydration read error
      } finally {
        if (mounted) setIsHydrated(true);
      }
    }
    hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  const persistSession = useCallback(async (authData) => {
    await apiService.setAuthToken(authData.access_token);
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(authData.user));
    const userLang = authData.user?.preferred_language === 'ml' ? 'ml' : 'en';
    await AsyncStorage.setItem(LANG_KEY, userLang);
    setUser(authData.user);
    setLanguageState(userLang);
  }, []);

  const login = useCallback(
    async (email, password) => {
      const data = await apiService.login({ email, password });
      await persistSession(data);
      return data.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async (fullName, email, password, preferredLanguage = 'en') => {
      const data = await apiService.register({
        full_name: fullName,
        email,
        password,
        preferred_language: preferredLanguage,
      });
      await persistSession(data);
      return data.user;
    },
    [persistSession]
  );

  const logout = useCallback(async () => {
    await apiService.setAuthToken(null);
    await AsyncStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  const changeLanguage = useCallback(
    async (nextLang) => {
      setLanguageState(nextLang);
      await AsyncStorage.setItem(LANG_KEY, nextLang);
      if (user) {
        try {
          const updated = await apiService.updateLanguage(nextLang);
          setUser(updated);
          await AsyncStorage.setItem(USER_KEY, JSON.stringify(updated));
        } catch {
          // Keep local preference even if offline
        }
      }
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        isHydrated,
        user,
        language,
        login,
        register,
        logout,
        changeLanguage,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
