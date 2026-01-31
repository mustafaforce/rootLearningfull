import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Moon, Search, Sun } from 'lucide-react';
import Button from '../ui/Button';

const Navbar = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const storedUser = localStorage.getItem('user');
    let user = null;
    if (storedUser) {
        try {
            user = JSON.parse(storedUser);
        } catch {
            user = null;
        }
    }
    const userInitial = user?.name?.charAt(0)?.toUpperCase() || '?';
    const [theme, setTheme] = useState(() => {
        const current = document.documentElement.getAttribute('data-theme');
        return current || 'light';
    });

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
    }, [theme]);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    const toggleTheme = () => {
        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    };

    const [searchValue, setSearchValue] = useState('');

    useEffect(() => {
        if (location.pathname === '/search') {
            const params = new URLSearchParams(location.search);
            setSearchValue(params.get('q') || '');
            return;
        }
        setSearchValue('');
    }, [location.pathname, location.search]);

    const handleSearchSubmit = (event) => {
        event.preventDefault();
        const trimmed = searchValue.trim();
        if (!trimmed) {
            navigate('/search');
            return;
        }
        navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    };

    return (
        <nav className="topbar">
            <form className="topbar-search" onSubmit={handleSearchSubmit}>
                <Search size={18} className="topbar-search-icon" />
                <input
                    type="search"
                    className="input topbar-search-input"
                    placeholder="Search races, categories, or creators"
                    value={searchValue}
                    onChange={(event) => setSearchValue(event.target.value)}
                />
                <span className="topbar-search-hint">Enter</span>
            </form>
            <div className="topbar-actions">
                <button
                    type="button"
                    className="theme-toggle"
                    onClick={toggleTheme}
                    aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                >
                    {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                </button>
                <Link to="/profile" className="topbar-user">
                    {user?.avatar_url ? (
                        <img src={user.avatar_url} alt={user.name} className="nav-avatar" />
                    ) : (
                        <div className="nav-avatar-placeholder">
                            {userInitial}
                        </div>
                    )}
                    <span className="nav-username">{user?.name}</span>
                </Link>
                <Button variant="secondary" size="sm" onClick={handleLogout}>
                    Logout
                </Button>
            </div>
        </nav>
    );
};

export default Navbar;
