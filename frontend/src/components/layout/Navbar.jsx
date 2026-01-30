import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, Moon, Sun } from 'lucide-react';
import Button from '../ui/Button';

const Navbar = () => {
    const navigate = useNavigate();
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
    const [menuOpen, setMenuOpen] = useState(false);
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

    return (
        <nav className="navbar">
            <div className="navbar-container">
                <Link to="/" className="navbar-logo" onClick={() => setMenuOpen(false)}>
                    Freemind
                </Link>
                <button className="nav-toggle" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
                    {menuOpen ? <X size={18} /> : <Menu size={18} />}
                </button>
                <div className={`navbar-links ${menuOpen ? 'open' : ''}`}>
                    <Link to="/" className="nav-link" onClick={() => setMenuOpen(false)}>Feed</Link>
                    <Link to="/posts/new" className="nav-link" onClick={() => setMenuOpen(false)}>Create Post</Link>
                    <button
                        type="button"
                        className="theme-toggle"
                        onClick={toggleTheme}
                        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                    >
                        {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                        <span className="theme-toggle-label">{theme === 'dark' ? 'Light' : 'Dark'}</span>
                    </button>
                    <div className="nav-profile">
                        <Link to="/profile" className="profile-info" onClick={() => setMenuOpen(false)}>
                            {user?.avatar_url ? (
                                <img src={user.avatar_url} alt={user.name} className="nav-avatar" />
                            ) : (
                                <div className="nav-avatar-placeholder">
                                    {userInitial}
                                </div>
                            )}
                            <span className="nav-username">{user?.name}</span>
                        </Link>
                        <Button variant="secondary" size="sm" onClick={() => { setMenuOpen(false); handleLogout(); }}>
                            Logout
                        </Button>
                    </div>
                </div>
            </div>
        </nav>
    );
};

export default Navbar;
