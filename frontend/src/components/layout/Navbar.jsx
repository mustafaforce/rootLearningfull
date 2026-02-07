import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Menu, Moon, Search, Sun } from 'lucide-react';
import { api } from '../../lib/api';
import { useUser } from '../../lib/UserContext';

const Navbar = ({ onMenuClick }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, logout, token } = useUser();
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
        logout();
        navigate('/login');
    };

    const toggleTheme = () => {
        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
    };

    const [searchValue, setSearchValue] = useState('');
    const [searchType, setSearchType] = useState('all');
    const [debouncedSearchValue, setDebouncedSearchValue] = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [suggestionsOpen, setSuggestionsOpen] = useState(false);
    const [suggestionsLoading, setSuggestionsLoading] = useState(false);
    const [suggestionsError, setSuggestionsError] = useState('');
    const searchRef = useRef(null);
    const requestIdRef = useRef(0);
    const notificationsRef = useRef(null);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const userMenuRef = useRef(null);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const [navAvatarError, setNavAvatarError] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [notificationsLoading, setNotificationsLoading] = useState(false);
    const [notificationsError, setNotificationsError] = useState('');
    const [unreadCount, setUnreadCount] = useState(0);
    const notificationsCacheKey = user?.id ? `notifications_cache_v1_${user.id}` : '';
    const notificationsFetchedAtRef = useRef(0);
    const unreadFetchedAtRef = useRef(0);
    const notificationsRequestRef = useRef(0);
    const notificationsTtlMs = 60 * 1000;
    const unreadTtlMs = 45 * 1000;

    useEffect(() => {
        if (location.pathname === '/search') {
            const params = new URLSearchParams(location.search);
            setSearchValue(params.get('q') || '');
            setSearchType(params.get('type') || 'all');
        } else {
            setSearchValue('');
            setSearchType('all');
        }
        setSuggestions([]);
        setSuggestionsOpen(false);
        setSuggestionsLoading(false);
        setSuggestionsError('');
    }, [location.pathname, location.search]);

    useEffect(() => {
        setNavAvatarError(false);
    }, [user?.avatar_url]);

    const readNotificationsCache = () => {
        if (!notificationsCacheKey) return false;
        try {
            const raw = sessionStorage.getItem(notificationsCacheKey);
            if (!raw) return false;
            const data = JSON.parse(raw);
            if (!data || typeof data !== 'object') return false;
            const timestamp = Number(data.timestamp || 0);
            if (!timestamp || Date.now() - timestamp > notificationsTtlMs) {
                return false;
            }
            const items = Array.isArray(data.items) ? data.items : [];
            const cachedUnread = typeof data.unreadCount === 'number'
                ? data.unreadCount
                : items.filter((item) => !item.read_at).length;
            setNotifications(items);
            setUnreadCount(cachedUnread);
            notificationsFetchedAtRef.current = timestamp;
            unreadFetchedAtRef.current = timestamp;
            return true;
        } catch (err) {
            return false;
        }
    };

    const writeNotificationsCache = (items, unread, timestamp) => {
        if (!notificationsCacheKey) return;
        try {
            sessionStorage.setItem(notificationsCacheKey, JSON.stringify({
                timestamp,
                unreadCount: unread,
                items
            }));
        } catch (err) {
            // Ignore storage errors.
        }
    };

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

        const params = new URLSearchParams();
        params.set('q', trimmed);
        params.set('limit', '5');
        params.set('offset', '0');

        const endpoint = searchType === 'profile'
            ? `/users/search?${params.toString()}`
            : `/posts?${params.toString()}`;

        api.get(endpoint, token)
            .then((data) => {
                if (requestId !== requestIdRef.current) return;
                const items = Array.isArray(data) ? data : [];
                setSuggestions(items.map((item) => ({
                    ...item,
                    _type: searchType === 'profile' ? 'user' : 'post'
                })));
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
    }, [debouncedSearchValue, searchType, token]);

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

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (!notificationsRef.current) return;
            if (!notificationsRef.current.contains(event.target)) {
                setNotificationsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (!userMenuRef.current) return;
            if (!userMenuRef.current.contains(event.target)) {
                setUserMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchUnreadCount = ({ force = false } = {}) => {
        if (!token) {
            setUnreadCount(0);
            return;
        }
        if (!force && Date.now() - unreadFetchedAtRef.current < unreadTtlMs) {
            return;
        }
        api.get('/notifications/unread-count', token)
            .then((data) => {
                const count = typeof data?.count === 'number' ? data.count : 0;
                setUnreadCount(count);
                const timestamp = Date.now();
                unreadFetchedAtRef.current = timestamp;
                if (notifications.length) {
                    writeNotificationsCache(notifications, count, notificationsFetchedAtRef.current || timestamp);
                }
            })
            .catch(() => {
                setUnreadCount(0);
            });
    };

    const fetchNotifications = ({ force = false } = {}) => {
        if (!token) {
            setNotifications([]);
            setNotificationsLoading(false);
            setNotificationsError('');
            return;
        }
        if (!force && notificationsLoading) return;
        if (!force && Date.now() - notificationsFetchedAtRef.current < notificationsTtlMs) {
            return;
        }
        setNotificationsLoading(true);
        setNotificationsError('');
        const requestId = ++notificationsRequestRef.current;
        api.get('/notifications?limit=20&offset=0', token)
            .then((data) => {
                if (requestId !== notificationsRequestRef.current) return;
                const items = Array.isArray(data) ? data : [];
                setNotifications(items);
                const unread = items.filter((item) => !item.read_at).length;
                setUnreadCount(unread);
                const timestamp = Date.now();
                notificationsFetchedAtRef.current = timestamp;
                unreadFetchedAtRef.current = timestamp;
                writeNotificationsCache(items, unread, timestamp);
            })
            .catch((err) => {
                if (requestId !== notificationsRequestRef.current) return;
                setNotificationsError(err.message);
                setNotifications([]);
            })
            .finally(() => {
                if (requestId !== notificationsRequestRef.current) return;
                setNotificationsLoading(false);
            });
    };

    useEffect(() => {
        if (!token) {
            setNotifications([]);
            setUnreadCount(0);
            notificationsFetchedAtRef.current = 0;
            unreadFetchedAtRef.current = 0;
            return;
        }
        const loaded = readNotificationsCache();
        if (!loaded) {
            fetchUnreadCount({ force: true });
        }
    }, [token, user?.id]);

    const toggleNotifications = () => {
        const nextOpen = !notificationsOpen;
        setNotificationsOpen(nextOpen);
        if (nextOpen) {
            const shouldFetch = notifications.length === 0 || Date.now() - notificationsFetchedAtRef.current > notificationsTtlMs;
            if (shouldFetch) {
                fetchNotifications({ force: false });
            }
        }
    };

    const toggleUserMenu = () => {
        setUserMenuOpen((prev) => !prev);
    };

    const buildNotificationMessage = (item) => {
        switch (item.type) {
            case 'followed':
                return `${item.actor_name} followed you`;
            case 'post_starred':
                return `${item.actor_name} starred your race`;
            case 'commented':
                return `${item.actor_name} commented on ${item.post_title || 'your race'}`;
            case 'mentioned':
                if (item.blog_title) {
                    return `${item.actor_name} mentioned you in ${item.blog_title}`;
                }
                if (item.code_entry_title) {
                    return `${item.actor_name} mentioned you in ${item.code_entry_title}`;
                }
                if (item.question_title) {
                    return `${item.actor_name} mentioned you in ${item.question_title}`;
                }
                return `${item.actor_name} mentioned you`;
            default:
                return 'New activity';
        }
    };

    const buildNotificationLink = (item) => {
        if (item.blog_id) {
            return `/blogs/${item.blog_id}`;
        }
        if (item.code_entry_id) {
            return `/code/entries/${item.code_entry_id}`;
        }
        if (item.question_id) {
            return `/code/questions/${item.question_id}`;
        }
        if (item.type === 'followed' && item.actor_id) {
            return `/users/${item.actor_id}`;
        }
        if (item.post_id) {
            if (item.episode_id) {
                return `/posts/${item.post_id}/episodes/${item.episode_id}`;
            }
            return `/posts/${item.post_id}`;
        }
        return '/profile';
    };

    const markNotificationRead = async (notificationId) => {
        if (!token || !notificationId) return;
        try {
            await api.patch(`/notifications/${notificationId}/read`, {}, token);
            const timestamp = notificationsFetchedAtRef.current || Date.now();
            setNotifications((prev) => {
                const next = prev.map((item) => (
                    item.id === notificationId ? { ...item, read_at: item.read_at || new Date().toISOString() } : item
                ));
                const unread = next.filter((item) => !item.read_at).length;
                setUnreadCount(unread);
                writeNotificationsCache(next, unread, timestamp);
                return next;
            });
        } catch {
            // Ignore failed read updates.
        }
    };

    const markAllRead = async () => {
        if (!token) return;
        try {
            await api.post('/notifications/read-all', {}, token);
            const timestamp = notificationsFetchedAtRef.current || Date.now();
            setNotifications((prev) => {
                const next = prev.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() }));
                setUnreadCount(0);
                writeNotificationsCache(next, 0, timestamp);
                return next;
            });
        } catch {
            // Ignore failed read updates.
        }
    };

    const handleNotificationClick = async (item) => {
        if (!item) return;
        if (!item.read_at) {
            await markNotificationRead(item.id);
        }
        setNotificationsOpen(false);
        navigate(buildNotificationLink(item));
    };

    const handleSearchSubmit = (event) => {
        event.preventDefault();
        const trimmed = searchValue.trim();
        if (!trimmed) {
            navigate('/search');
            return;
        }
        requestIdRef.current += 1;
        setSuggestionsOpen(false);
        const params = new URLSearchParams();
        params.set('q', trimmed);
        if (searchType && searchType !== 'all') {
            params.set('type', searchType);
        } else {
            params.set('type', 'all');
        }
        navigate(`/search?${params.toString()}`);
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
                <div className="topbar-search-type">
                    <select
                        value={searchType}
                        onChange={(event) => setSearchType(event.target.value)}
                        aria-label="Search type"
                    >
                        <option value="all">All</option>
                        <option value="race">Races</option>
                        <option value="profile">Profiles</option>
                    </select>
                </div>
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
                        {suggestions.map((item) => (
                            item._type === 'user' ? (
                                <Link
                                    key={`user-${item.id}`}
                                    to={`/users/${item.id}`}
                                    className="topbar-search-item"
                                    onClick={() => setSuggestionsOpen(false)}
                                >
                                    <span className="topbar-search-title">{item.name || 'Unknown user'}</span>
                                    <span className="topbar-search-meta">{item.email || 'Profile'}</span>
                                </Link>
                            ) : (
                                <Link
                                    key={`post-${item.id}`}
                                    to={`/posts/${item.id}`}
                                    className="topbar-search-item"
                                    onClick={() => setSuggestionsOpen(false)}
                                >
                                    <span className="topbar-search-title">{item.title || 'Untitled race'}</span>
                                    <span className="topbar-search-meta">
                                        {item.category ? item.category : 'Uncategorized'}
                                        {item.owner_name ? ` · ${item.owner_name}` : ''}
                                    </span>
                                </Link>
                            )
                        ))}
                    </div>
                )}
                <Link
                    to={`/search?q=${encodeURIComponent(trimmedSearchValue)}&type=${encodeURIComponent(searchType || 'all')}`}
                    className="topbar-search-all"
                    onClick={() => setSuggestionsOpen(false)}
                >
                    View all results
                </Link>
            </div>
        )}
    </form>
            <div className="topbar-actions">
                <div className="topbar-notifications" ref={notificationsRef}>
                    <button
                        type="button"
                        className="notifications-toggle"
                        onClick={toggleNotifications}
                        aria-label="Open notifications"
                    >
                        <Bell size={16} />
                        {unreadCount > 0 && (
                            <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
                        )}
                    </button>
                    {notificationsOpen && (
                        <div className="notifications-dropdown" role="menu">
                            <div className="notifications-header">
                                <span>Notifications</span>
                                <div className="notifications-actions">
                                    <button
                                        type="button"
                                        className="notifications-mark"
                                        onClick={() => fetchNotifications({ force: true })}
                                        disabled={notificationsLoading}
                                    >
                                        Refresh
                                    </button>
                                    {unreadCount > 0 && (
                                        <button type="button" className="notifications-mark" onClick={markAllRead}>
                                            Mark all read
                                        </button>
                                    )}
                                </div>
                            </div>
                            {notificationsLoading ? (
                                <div className="notifications-status">Loading notifications...</div>
                            ) : notificationsError ? (
                                <div className="notifications-status is-error">{notificationsError}</div>
                            ) : notifications.length === 0 ? (
                                <div className="notifications-status">No notifications yet.</div>
                            ) : (
                                <div className="notifications-list">
                                    {notifications.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            className={`notification-item ${item.read_at ? '' : 'is-unread'}`}
                                            onClick={() => handleNotificationClick(item)}
                                        >
                                            {item.actor_avatar_url ? (
                                                <img src={item.actor_avatar_url} alt={item.actor_name} />
                                            ) : (
                                                <div className="notification-avatar-placeholder">
                                                    {item.actor_name?.charAt(0)?.toUpperCase() || '?'}
                                                </div>
                                            )}
                                            <div className="notification-body">
                                                <p>{buildNotificationMessage(item)}</p>
                                                <span>{new Date(item.created_at).toLocaleString()}</span>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
                <button
                    type="button"
                    className="theme-toggle"
                    onClick={toggleTheme}
                    aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                >
                    {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                </button>
                <div className="topbar-user-menu" ref={userMenuRef}>
                    <button
                        type="button"
                        className="topbar-user"
                        onClick={toggleUserMenu}
                        aria-label="Open profile menu"
                    >
                        {user?.avatar_url && !navAvatarError ? (
                            <img
                                src={user.avatar_url}
                                alt={user.name}
                                className="nav-avatar"
                                onError={() => setNavAvatarError(true)}
                            />
                        ) : (
                            <div className="nav-avatar-placeholder">
                                {userInitial}
                            </div>
                        )}
                    </button>
                    {userMenuOpen && (
                        <div className="user-menu-dropdown" role="menu">
                            <Link to="/profile" className="user-menu-item" onClick={() => setUserMenuOpen(false)}>
                                My Profile
                            </Link>
                            <Link to="/saved" className="user-menu-item" onClick={() => setUserMenuOpen(false)}>
                                Saved Posts
                            </Link>
                            <button type="button" className="user-menu-item user-menu-item--danger" onClick={handleLogout}>
                                Logout
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </nav>
    );
};

export default Navbar;
