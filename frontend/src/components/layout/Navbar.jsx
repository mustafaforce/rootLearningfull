import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Moon, Search, Sun } from 'lucide-react';
import Button from '../ui/Button';
import { api } from '../../lib/api';

const Navbar = ({ onMenuClick }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const readStoredUser = () => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) return null;
        try {
            return JSON.parse(storedUser);
        } catch {
            return null;
        }
    };

    const [user, setUser] = useState(readStoredUser);
    const userInitial = user?.name?.charAt(0)?.toUpperCase() || '?';
    const [theme, setTheme] = useState(() => {
        const current = document.documentElement.getAttribute('data-theme');
        return current || 'light';
    });

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
    }, [theme]);

    useEffect(() => {
        const handleUserSync = () => {
            setUser(readStoredUser());
        };
        window.addEventListener('user-updated', handleUserSync);
        window.addEventListener('storage', handleUserSync);
        return () => {
            window.removeEventListener('user-updated', handleUserSync);
            window.removeEventListener('storage', handleUserSync);
        };
    }, []);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) return;
        let isMounted = true;
        api.get('/me', token)
            .then((data) => {
                if (!isMounted || !data) return;
                localStorage.setItem('user', JSON.stringify(data));
                setUser(data);
            })
            .catch(() => {
                // Ignore fetch errors; fallback to stored user.
            });
        return () => {
            isMounted = false;
        };
    }, []);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    const toggleTheme = () => {
        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    };

    const [searchValue, setSearchValue] = useState('');
    const [debouncedSearchValue, setDebouncedSearchValue] = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [suggestionsOpen, setSuggestionsOpen] = useState(false);
    const [suggestionsLoading, setSuggestionsLoading] = useState(false);
    const [suggestionsError, setSuggestionsError] = useState('');
    const searchRef = useRef(null);
    const requestIdRef = useRef(0);

    useEffect(() => {
        if (location.pathname === '/search') {
            const params = new URLSearchParams(location.search);
            setSearchValue(params.get('q') || '');
        } else {
            setSearchValue('');
        }
        setSuggestions([]);
        setSuggestionsOpen(false);
        setSuggestionsLoading(false);
        setSuggestionsError('');
    }, [location.pathname, location.search]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearchValue(searchValue.trim());
        }, 250);

        return () => clearTimeout(timer);
    }, [searchValue]);

    useEffect(() => {
        const trimmed = debouncedSearchValue.trim();
        if (!trimmed) {
            setSuggestions([]);
            setSuggestionsLoading(false);
            setSuggestionsError('');
            setSuggestionsOpen(false);
            return;
        }

        setSuggestionsOpen(true);
        const requestId = ++requestIdRef.current;
        setSuggestionsLoading(true);
        setSuggestionsError('');

        const token = localStorage.getItem('token');
        const params = new URLSearchParams();
        params.set('q', trimmed);
        params.set('limit', '5');
        params.set('offset', '0');

        api.get(`/posts?${params.toString()}`, token)
            .then((data) => {
                if (requestId !== requestIdRef.current) return;
                setSuggestions(Array.isArray(data) ? data : []);
            })
            .catch((err) => {
                if (requestId !== requestIdRef.current) return;
                setSuggestionsError(err.message);
                setSuggestions([]);
            })
            .finally(() => {
                if (requestId !== requestIdRef.current) return;
                setSuggestionsLoading(false);
            });
    }, [debouncedSearchValue]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (!searchRef.current) return;
            if (!searchRef.current.contains(event.target)) {
                setSuggestionsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSearchSubmit = (event) => {
        event.preventDefault();
        const trimmed = searchValue.trim();
        if (!trimmed) {
            navigate('/search');
            return;
        }
        requestIdRef.current += 1;
        setSuggestionsOpen(false);
        navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    };

    const trimmedSearchValue = searchValue.trim();
    const showSuggestions = suggestionsOpen && Boolean(trimmedSearchValue);

    return (
        <nav className="topbar">
            <button
                type="button"
                className="mobile-nav-toggle"
                onClick={onMenuClick}
                aria-label="Open navigation menu"
            >
                <Menu size={18} />
            </button>
            <form className="topbar-search" onSubmit={handleSearchSubmit} ref={searchRef}>
                <Search size={18} className="topbar-search-icon" />
                <input
                    type="search"
                    className="input topbar-search-input"
                    placeholder="Search races, categories, or creators"
                    value={searchValue}
                    onChange={(event) => setSearchValue(event.target.value)}
                    onFocus={() => {
                        if (searchValue.trim()) {
                            setSuggestionsOpen(true);
                        }
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                            setSuggestionsOpen(false);
                        }
                    }}
                />
                <span className="topbar-search-hint">Enter</span>
                {showSuggestions && (
                    <div className="topbar-search-dropdown" role="listbox" aria-label="Search results">
                        {suggestionsLoading ? (
                            <div className="topbar-search-status">Searching...</div>
                        ) : suggestionsError ? (
                            <div className="topbar-search-status is-error">{suggestionsError}</div>
                        ) : suggestions.length === 0 ? (
                            <div className="topbar-search-status">No results</div>
                        ) : (
                            <div className="topbar-search-results">
                                {suggestions.map((post) => (
                                    <Link
                                        key={post.id}
                                        to={`/posts/${post.id}`}
                                        className="topbar-search-item"
                                        onClick={() => setSuggestionsOpen(false)}
                                    >
                                        <span className="topbar-search-title">{post.title || 'Untitled race'}</span>
                                        <span className="topbar-search-meta">
                                            {post.category ? post.category : 'Uncategorized'}
                                            {post.owner_name ? ` · ${post.owner_name}` : ''}
                                        </span>
                                    </Link>
                                ))}
                            </div>
                        )}
                        <Link
                            to={`/search?q=${encodeURIComponent(trimmedSearchValue)}`}
                            className="topbar-search-all"
                            onClick={() => setSuggestionsOpen(false)}
                        >
                            View all results
                        </Link>
                    </div>
                )}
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
