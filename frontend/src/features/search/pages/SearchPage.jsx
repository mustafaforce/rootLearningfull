import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Sparkles } from 'lucide-react';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import StatusCard from '../../../components/ui/StatusCard';
import PostCard from '../../posts/components/PostCard';
import { api } from '../../../lib/api';
import { useUser } from '../../../lib/UserContext';

const SearchPage = () => {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const requestIdRef = useRef(0);
    const scrollYRef = useRef(0);
    const lastUpdatedRef = useRef(0);
    const isRestoringRef = useRef(false);
    const skipFetchRef = useRef(false);
    const loadMoreRef = useRef(null);
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const queryFromUrl = searchParams.get('q') || '';
    const typeFromUrl = searchParams.get('type') || 'all';
    const { user: currentUser, token } = useUser();
    const [searchType, setSearchType] = useState(typeFromUrl);
    const [users, setUsers] = useState([]);
    const [usersLoading, setUsersLoading] = useState(false);
    const [usersError, setUsersError] = useState('');
    const cacheKey = 'search_state_v1';
    const cacheTtlMs = 60 * 1000;
    const pageSize = 12;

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
            if (data.searchType && data.searchType !== typeFromUrl) {
                sessionStorage.removeItem(cacheKey);
                return null;
            }
            if (data.userId && currentUser?.id && data.userId !== currentUser.id) {
                sessionStorage.removeItem(cacheKey);
                return null;
            }
            lastUpdatedRef.current = data.timestamp || 0;
            return data;
        } catch {
            return null;
        }
    }, [cacheKey, cacheTtlMs, currentUser?.id, typeFromUrl]);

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
                searchType,
                selectedCategory,
                offset,
                hasMore,
                scrollY: scrollYRef.current
            }));
        } catch {
            // Ignore cache write errors (e.g., storage full).
        }
    }, [cacheKey, currentUser?.id, debouncedQuery, hasMore, offset, posts, searchQuery, searchType, selectedCategory]);

    useEffect(() => {
        if (queryFromUrl !== searchQuery) {
            setSearchQuery(queryFromUrl);
        }
    }, [queryFromUrl, searchQuery]);

    useEffect(() => {
        if (typeFromUrl !== searchType) {
            setSearchType(typeFromUrl);
        }
    }, [typeFromUrl, searchType]);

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
            setOffset(typeof cached.offset === 'number' ? cached.offset : (cached.posts?.length || 0));
            setHasMore(typeof cached.hasMore === 'boolean' ? cached.hasMore : (cached.posts?.length === pageSize));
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

    const fetchPosts = useCallback(async ({
        append = false,
        queryValue = debouncedQuery,
        categoryValue = selectedCategory,
        offsetValue = 0
    } = {}) => {
        if (searchType === 'profile') {
            setPosts([]);
            setLoading(false);
            setError('');
            setOffset(0);
            setHasMore(false);
            return;
        }
        if (!queryValue && categoryValue === 'All') {
            setPosts([]);
            setLoading(false);
            setError('');
            setOffset(0);
            setHasMore(false);
            return;
        }

        const requestId = ++requestIdRef.current;
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        setError('');

        try {
            const params = new URLSearchParams();
            if (queryValue) params.set('q', queryValue);
            if (categoryValue !== 'All') params.set('category', categoryValue);
            params.set('limit', pageSize);
            params.set('offset', offsetValue);
            const endpoint = params.toString() ? `/posts?${params.toString()}` : '/posts';
            const data = await api.get(endpoint, token);
            if (requestId !== requestIdRef.current) return;
            const nextPosts = data || [];
            if (append) {
                setPosts((prev) => {
                    const seen = new Set(prev.map((post) => post.id));
                    const merged = [...prev];
                    nextPosts.forEach((post) => {
                        if (!seen.has(post.id)) {
                            seen.add(post.id);
                            merged.push(post);
                        }
                    });
                    return merged;
                });
            } else {
                setPosts(nextPosts);
            }
            setOffset(offsetValue + nextPosts.length);
            setHasMore(nextPosts.length === pageSize);
        } catch (err) {
            if (requestId !== requestIdRef.current) return;
            setError(err.message);
        } finally {
            // Only the latest request may clear the loading state.
            if (requestId === requestIdRef.current) {
                if (append) {
                    setLoadingMore(false);
                } else {
                    setLoading(false);
                }
            }
        }
    }, [debouncedQuery, pageSize, searchType, selectedCategory, token]);

    const fetchUsers = useCallback(async ({
        queryValue = debouncedQuery,
        offsetValue = 0
    } = {}) => {
        if (searchType === 'race') {
            setUsers([]);
            setUsersLoading(false);
            setUsersError('');
            return;
        }
        if (!queryValue) {
            setUsers([]);
            setUsersLoading(false);
            setUsersError('');
            return;
        }
        setUsersLoading(true);
        setUsersError('');
        try {
            const params = new URLSearchParams();
            params.set('q', queryValue);
            params.set('limit', '20');
            params.set('offset', String(offsetValue));
            const data = await api.get(`/users/search?${params.toString()}`, token);
            setUsers(Array.isArray(data) ? data : []);
        } catch (err) {
            setUsersError(err.message);
            setUsers([]);
        } finally {
            setUsersLoading(false);
        }
    }, [debouncedQuery, searchType, token]);

    useEffect(() => {
        if (skipFetchRef.current) {
            skipFetchRef.current = false;
            return;
        }

        fetchPosts({ append: false, offsetValue: 0 });
    }, [debouncedQuery, fetchPosts, selectedCategory]);

    useEffect(() => {
        fetchUsers({ offsetValue: 0 });
    }, [debouncedQuery, fetchUsers]);

    useEffect(() => {
        const handleShortcut = (event) => {
            const key = event.key.toLowerCase();
            if (event.key === 'Escape' && searchQuery) {
                navigate('/search');
            }
            if ((event.metaKey || event.ctrlKey) && key === 'k') {
                event.preventDefault();
            }
        };

        window.addEventListener('keydown', handleShortcut);
        return () => window.removeEventListener('keydown', handleShortcut);
    }, [navigate, searchQuery]);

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
                    fetchPosts({ append: false, offsetValue: 0 });
                }
            }
        };
        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [cacheTtlMs, debouncedQuery, fetchPosts, loading, readCache, selectedCategory]);

    useEffect(() => {
        const node = loadMoreRef.current;
        const canLoadMore = hasMore && !loading && !loadingMore && !error && (debouncedQuery || selectedCategory !== 'All');
        if (!node || !canLoadMore) return;

        const observer = new IntersectionObserver((entries) => {
            if (entries[0]?.isIntersecting && hasMore && !loading && !loadingMore && !error) {
                fetchPosts({
                    append: true,
                    offsetValue: offset,
                    queryValue: debouncedQuery,
                    categoryValue: selectedCategory
                });
            }
        }, { rootMargin: '200px' });

        observer.observe(node);
        return () => observer.disconnect();
    }, [debouncedQuery, error, fetchPosts, hasMore, loading, loadingMore, offset, selectedCategory]);

    const handleToggleStar = async (postId) => {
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

    const handleToggleSave = async (postId) => {
        if (!token) {
            throw new Error('Please log in to save posts');
        }
        const result = await api.post(`/posts/${postId}/save`, {}, token);
        setPosts((prev) => prev.map((post) => (
            post.id === postId
                ? { ...post, saved: result.saved }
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

    const showProfiles = Boolean(debouncedQuery) && (searchType === 'all' || searchType === 'profile');
    const showPosts = Boolean(debouncedQuery) && (searchType === 'all' || searchType === 'race');
    const profilesEmpty = showProfiles && !usersLoading && !usersError && users.length === 0;
    const postsEmpty = showPosts && !loading && !error && orderedPosts.length === 0;
    const showAllEmpty = Boolean(debouncedQuery) && ((showProfiles ? profilesEmpty : true) && (showPosts ? postsEmpty : true));
    const totalResults = (showProfiles ? users.length : 0) + (showPosts ? posts.length : 0);
    const resultLabel = loading || usersLoading
        ? 'Searching...'
        : debouncedQuery
            ? `${totalResults} results`
            : 'Type in the top search';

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

                    <div className="feed-controls feed-controls--sticky">
                        <div className="feed-filters">
                            <span className="feed-filter-label">Results</span>
                            <span className="feed-filter-meta">
                                {resultLabel}
                            </span>
                        </div>
                    </div>

                    {showPosts && categories.length > 0 && (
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

                    {!debouncedQuery ? (
                        <div className="empty-state">
                            <Sparkles className="empty-state-icon" />
                            <h3 className="empty-state-title">Start typing to search</h3>
                            <p className="empty-state-text">Try a race title, category, or a creator name.</p>
                        </div>
                    ) : showAllEmpty ? (
                        <div className="empty-state">
                            <Sparkles className="empty-state-icon" />
                            <h3 className="empty-state-title">No results for "{debouncedQuery}"</h3>
                            <p className="empty-state-text">Try a different keyword or clear your search.</p>
                            <div className="feed-empty-actions">
                                <button
                                    type="button"
                                    className="filter-chip"
                                    onClick={() => navigate('/search')}
                                >
                                    Clear search
                                </button>
                            </div>
                        </div>
                    ) : (
                        <>
                            {showProfiles && (
                                <div className="search-section">
                                    <div className="search-section-header">
                                        <h3>Profiles</h3>
                                        <span>{users.length}</span>
                                    </div>
                                    {usersLoading ? (
                                        <div className="feed-muted">Searching profiles...</div>
                                    ) : usersError ? (
                                        <div className="feed-muted">{usersError}</div>
                                    ) : users.length === 0 ? (
                                        <div className="feed-muted">No profiles found.</div>
                                    ) : (
                                        <div className="profile-results-grid">
                                            {users.map((user) => (
                                                <Link key={user.id} to={`/users/${user.id}`} className="profile-result-card">
                                                    {user.avatar_url ? (
                                                        <img src={user.avatar_url} alt={user.name} />
                                                    ) : (
                                                        <div className="profile-result-avatar-placeholder">
                                                            {user.name?.charAt(0)?.toUpperCase() || '?'}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <div className="profile-result-name">{user.name}</div>
                                                        <div className="profile-result-meta">{user.email}</div>
                                                    </div>
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}

                            {showPosts && (
                                <div className="search-section">
                                    <div className="search-section-header">
                                        <h3>Races</h3>
                                        <span>{posts.length}</span>
                                    </div>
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
                                        <StatusCard
                                            title="Search failed"
                                            message={error}
                                            icon={AlertTriangle}
                                            variant="error"
                                        />
                                    ) : orderedPosts.length === 0 ? (
                                        <div className="feed-muted">No races found.</div>
                                    ) : (
                                        <>
                                            <div className="feed-list">
                                                {orderedPosts.map((post) => (
                                                    <PostCard key={post.id} post={post} onStarToggle={handleToggleStar} onSaveToggle={handleToggleSave} />
                                                ))}
                                            </div>
                                            {(loadingMore || hasMore) && (
                                                <div className="feed-load-more">
                                                    {loadingMore ? 'Loading more results...' : 'Scroll for more'}
                                                </div>
                                            )}
                                            <div ref={loadMoreRef} className="feed-load-sentinel" aria-hidden="true"></div>
                                        </>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </section>
            </div>
        </Layout>
    );
};

export default SearchPage;
