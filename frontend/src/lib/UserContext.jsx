import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';

const UserContext = createContext(null);

const readStoredUser = () => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) return null;
    try {
        return JSON.parse(storedUser);
    } catch {
        return null;
    }
};

const readToken = () => localStorage.getItem('token') || '';

export const UserProvider = ({ children }) => {
    const [user, setUserState] = useState(readStoredUser);
    const [token, setTokenState] = useState(readToken);

    const setUser = useCallback((nextUser) => {
        if (nextUser) {
            localStorage.setItem('user', JSON.stringify(nextUser));
            setUserState(nextUser);
        } else {
            localStorage.removeItem('user');
            setUserState(null);
        }
        window.dispatchEvent(new Event('user-updated'));
    }, []);

    const setToken = useCallback((nextToken) => {
        if (nextToken) {
            localStorage.setItem('token', nextToken);
            setTokenState(nextToken);
        } else {
            localStorage.removeItem('token');
            setTokenState('');
        }
    }, []);

    const logout = useCallback(() => {
        setToken('');
        setUser(null);
    }, [setToken, setUser]);

    const refreshUser = useCallback(async () => {
        const activeToken = readToken();
        if (!activeToken) return null;
        const data = await api.get('/me', activeToken);
        setUser(data);
        return data;
    }, [setUser]);

    useEffect(() => {
        const sync = () => {
            setUserState(readStoredUser());
            setTokenState(readToken());
        };
        window.addEventListener('storage', sync);
        window.addEventListener('user-updated', sync);
        return () => {
            window.removeEventListener('storage', sync);
            window.removeEventListener('user-updated', sync);
        };
    }, []);

    useEffect(() => {
        if (!token || user) return;
        refreshUser().catch(() => {
            // Ignore fetch errors and keep the stored user.
        });
    }, [token, user, refreshUser]);

    const value = useMemo(() => ({
        user,
        token,
        isAuthenticated: Boolean(token),
        setUser,
        setToken,
        logout,
        refreshUser
    }), [user, token, setUser, setToken, logout, refreshUser]);

    return (
        <UserContext.Provider value={value}>
            {children}
        </UserContext.Provider>
    );
};

export const useUser = () => {
    const context = useContext(UserContext);
    if (!context) {
        throw new Error('useUser must be used within a UserProvider');
    }
    return context;
};
