import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import PostCard from '../../posts/components/PostCard';
import { api } from '../../../lib/api';

const SearchPage = () => {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const searchInputRef = useRef(null);
    const requestIdRef = useRef(0);
    const scrollYRef = useRef(0);
    const lastUpdatedRef = useRef(0);
    const isRestoringRef = useRef(false);
    const skipFetchRef = useRef(false);
    const location = useLocation();
    const currentUser = useMemo(() => JSON.parse(localStorage.getItem('user') || '{}'), []);
    const cacheKey = 'search_state_v1';
    const cacheTtlMs = 60 * 1000;

    const readCache = useCallback(() => {
        try {
            const raw = sessionStorage.getItem(cacheKey);
            if (!raw) return null;
            const data = JSON.parse(raw);
            if (!data || typeof data !== 'object') return null;
            if (Date.now() - (data.timestamp || 0) > cacheTtlMs) {
                sessionStorage.removeItem(cacheKey);
                return null;
            }
            if (data.userId && currentUser?.id && data.userId !== currentUser.id) {
                sessionStorage.removeItem(cacheKey);
                return null;
            }
            lastUpdatedRef.current = data.timestamp || 0;
            return data;
        } catch (err) {
            return null;
        }
    }, [cacheKey, cacheTtlMs, currentUser?.id]);

    const writeCache = useCallback(() => {
        try {
            const timestamp = Date.now();
            lastUpdatedRef.current = timestamp;
            sessionStorage.setItem(cacheKey, JSON.stringify({
                timestamp,
                userId: currentUser?.id ?? null,
                posts,
                searchQuery,
                debouncedQuery,
                selectedCategory,
                scrollY: scrollYRef.current
            }));
        } catch (err) {
            // Ignore cache write errors (e.g., storage full).
        }
    }, [cacheKey, currentUser?.id, posts, searchQuery, debouncedQuery, selectedCategory]);

    useEffect(() => {
        if (location.state?.focusSearch) {
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
        }
    }, [location.state]);

    useEffect(() => {
        const handleScroll = () => {
            scrollYRef.current = window.scrollY;
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        const cached = readCache();
        if (cached) {
            isRestoringRef.current = true;
            skipFetchRef.current = true;
            setPosts(cached.posts || []);
            setSearchQuery(cached.searchQuery || '');
            setDebouncedQuery(cached.debouncedQuery ?? cached.searchQuery ?? '');
            setSelectedCategory(cached.selectedCategory || 'All');
            setError('');
            setLoading(false);
            requestAnimationFrame(() => {
                window.scrollTo(0, cached.scrollY || 0);
                isRestoringRef.current = false;
            });
        }
    }, [readCache]);

    useEffect(() => {
        const debounceTimer = setTimeout(() => {
            setDebouncedQuery(searchQuery.trim());
        }, 350);

        return () => clearTimeout(debounceTimer);
    }, [searchQuery]);

    useEffect(() => {
        if (isRestoringRef.current) return;
        setSelectedCategory('All');
    }, [debouncedQuery]);

    const fetchPosts = useCallback(async (queryValue = debouncedQuery, categoryValue = selectedCategory) => {
        if (!queryValue && categoryValue === 'All') {
            setPosts([]);
            setLoading(false);
            setError('');
            return;
        }

        const requestId = ++requestIdRef.current;
        setLoading(true);
        setError('');

        try {
            const token = localStorage.getItem('token');
            const params = new URLSearchParams();
            if (queryValue) params.set('q', queryValue);
            if (categoryValue !== 'All') params.set('category', categoryValue);
            const endpoint = params.toString() ? `/posts?${params.toString()}` : '/posts';
            const data = await api.get(endpoint, token);
            if (requestId !== requestIdRef.current) return;
            setPosts(data || []);
        } catch (err) {
            if (requestId !== requestIdRef.current) return;
            setError(err.message);
        } finally {
            if (requestId !== requestIdRef.current) return;
            setLoading(false);
        }
    }, [debouncedQuery, selectedCategory]);

    useEffect(() => {
        if (skipFetchRef.current) {
            skipFetchRef.current = false;
            return;
        }

        fetchPosts();
    }, [debouncedQuery, fetchPosts, selectedCategory]);

    useEffect(() => {
        const handleShortcut = (event) => {
            const key = event.key.toLowerCase();
            const activeElement = document.activeElement;
            const isEditable = activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA' || activeElement.isContentEditable);

            if ((event.metaKey || event.ctrlKey) && key === 'k') {
                event.preventDefault();
                searchInputRef.current?.focus();
                searchInputRef.current?.select();
                return;
            }

            if (!event.metaKey && !event.ctrlKey && key === '/' && !isEditable) {
                event.preventDefault();
                searchInputRef.current?.focus();
                return;
            }

            if (key === 'escape' && searchQuery && (!isEditable || activeElement === searchInputRef.current)) {
                setSearchQuery('');
                searchInputRef.current?.focus();
            }
        };

        window.addEventListener('keydown', handleShortcut);
        return () => window.removeEventListener('keydown', handleShortcut);
    }, [searchQuery]);

    useEffect(() => {
        const save = () => {
            if (!loading) {
                writeCache();
            }
        };
        save();
        return save;
    }, [loading, writeCache]);

    useEffect(() => {
        const handleFocus = () => {
            if (loading) return;
            const cached = readCache();
            const lastUpdated = cached?.timestamp || lastUpdatedRef.current || 0;
            if (Date.now() - lastUpdated > cacheTtlMs) {
                if (debouncedQuery || selectedCategory !== 'All') {
                    fetchPosts();
                }
            }
        };
        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [cacheTtlMs, debouncedQuery, fetchPosts, loading, readCache, selectedCategory]);

    const handleToggleStar = async (postId) => {
        const token = localStorage.getItem('token');
        if (!token) {
            throw new Error('Please log in to star posts');
        }
        const result = await api.post(`/posts/${postId}/star`, {}, token);
        setPosts((prev) => prev.map((post) => (
            post.id === postId
                ? { ...post, star_count: result.star_count, starred: result.starred }
                : post
        )));
        return result;
    };

    const orderedPosts = useMemo(() => {
        return [...posts].sort((a, b) => {
            const aTime = new Date(a.created_at || 0).getTime();
            const bTime = new Date(b.created_at || 0).getTime();
            return bTime - aTime;
        });
    }, [posts]);

    const categories = useMemo(() => {
        const counts = posts.reduce((acc, post) => {
            const category = post.category?.trim();
            if (!category) return acc;
            acc[category] = (acc[category] || 0) + 1;
            return acc;
        }, {});
        return Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .map(([category, count]) => ({ category, count }));
    }, [posts]);

    return (
        <Layout>
            <div className="feed-layout feed-layout--single">
                <section className="feed-main">
                    <div className="feed-hero">
                        <div>
                            <div className="feed-hero-kicker">Search</div>
                            <h1 className="feed-hero-title">Find learning races</h1>
                            <p className="feed-hero-subtitle">Search by race title, category, or creator name.</p>
                        </div>
                        <div className="feed-actions">
                            <Link to="/">
                                <Button variant="secondary">Back to Feed</Button>
                            </Link>
                        </div>
                    </div>

                    <div className="feed-controls">
                        <div className="feed-search feed-search--wide">
                            <input
                                id="global-search"
                                ref={searchInputRef}
                                type="search"
                                className="input feed-search-input"
                                placeholder="Search races, categories, or creators"
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                aria-label="Search races by title, category, or user name"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    className="feed-search-clear"
                                    onClick={() => setSearchQuery('')}
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                        <div className="feed-search-meta">
                            {loading ? 'Searching...' : debouncedQuery ? `${posts.length} results` : 'Type to start searching'}
                        </div>
                    </div>

                    {categories.length > 0 && (
                        <div className="feed-filters">
                            <span className="feed-filter-label">Categories</span>
                            <button
                                type="button"
                                className={`filter-chip ${selectedCategory === 'All' ? 'active' : ''}`}
                                onClick={() => setSelectedCategory('All')}
                            >
                                All ({posts.length})
                            </button>
                            {categories.map(({ category, count }) => (
                                <button
                                    key={category}
                                    type="button"
                                    className={`filter-chip ${selectedCategory === category ? 'active' : ''}`}
                                    onClick={() => setSelectedCategory(category)}
                                >
                                    {category} ({count})
                                </button>
                            ))}
                        </div>
                    )}

                    {loading ? (
                        <div className="feed-list">
                            {[1, 2, 3].map((i) => (
                                <div key={i} className="feed-skeleton">
                                    <div className="skeleton skeleton-line skeleton-line--lg"></div>
                                    <div className="skeleton skeleton-line"></div>
                                    <div className="skeleton skeleton-line skeleton-line--sm"></div>
                                    <div className="skeleton skeleton-line"></div>
                                </div>
                            ))}
                        </div>
                    ) : error ? (
                        <div className="error">{error}</div>
                    ) : !debouncedQuery ? (
                        <div className="empty-state">
                            <Sparkles className="empty-state-icon" />
                            <h3 className="empty-state-title">Start typing to search</h3>
                            <p className="empty-state-text">Try a race title, category, or a creator name.</p>
                        </div>
                    ) : orderedPosts.length === 0 ? (
                        <div className="empty-state">
                            <Sparkles className="empty-state-icon" />
                            <h3 className="empty-state-title">No results for "{debouncedQuery}"</h3>
                            <p className="empty-state-text">Try a different keyword or clear your search.</p>
                            <div className="feed-empty-actions">
                                <button
                                    type="button"
                                    className="filter-chip"
                                    onClick={() => setSearchQuery('')}
                                >
                                    Clear search
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="feed-list">
                            {orderedPosts.map((post) => (
                                <PostCard key={post.id} post={post} onStarToggle={handleToggleStar} />
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </Layout>
    );
};

export default SearchPage;
