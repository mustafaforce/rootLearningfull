import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import PostCard from '../../posts/components/PostCard';
import { api } from '../../../lib/api';

const HomePage = () => {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const navigate = useNavigate();
    const scrollYRef = useRef(0);
    const lastUpdatedRef = useRef(0);
    const currentUser = useMemo(() => JSON.parse(localStorage.getItem('user') || '{}'), []);
    const cacheKey = 'home_state_v1';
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
                selectedCategory,
                scrollY: scrollYRef.current
            }));
        } catch (err) {
            // Ignore cache write errors (e.g., storage full).
        }
    }, [cacheKey, currentUser?.id, posts, selectedCategory]);

    useEffect(() => {
        const handleScroll = () => {
            scrollYRef.current = window.scrollY;
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const fetchPosts = useCallback(async () => {
        setLoading(true);
        setError('');

        try {
            const token = localStorage.getItem('token');
            const data = await api.get('/posts', token);
            setPosts(data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const cached = readCache();
        if (cached) {
            setPosts(cached.posts || []);
            setSelectedCategory(cached.selectedCategory || 'All');
            setError('');
            setLoading(false);
            requestAnimationFrame(() => {
                window.scrollTo(0, cached.scrollY || 0);
            });
            return;
        }

        fetchPosts();
    }, [fetchPosts, readCache]);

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
                fetchPosts();
            }
        };
        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [cacheTtlMs, fetchPosts, loading, readCache]);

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

    const visiblePosts = useMemo(() => {
        if (selectedCategory === 'All') return orderedPosts;
        return orderedPosts.filter((post) => post.category === selectedCategory);
    }, [orderedPosts, selectedCategory]);

    const stats = useMemo(() => {
        const totalStars = posts.reduce((sum, post) => sum + (post.star_count ?? post.stars ?? 0), 0);
        const topCategories = categories.slice(0, 4);
        return {
            totalStars,
            categoriesCount: categories.length,
            topCategories,
            recentPosts: orderedPosts.slice(0, 3)
        };
    }, [categories, orderedPosts, posts]);

    return (
        <Layout>
            <div className="feed-layout">
                <section className="feed-main">
                    <div className="feed-hero">
                        <div>
                            <div className="feed-hero-kicker">Freemind</div>
                            <h1 className="feed-hero-title">Discovery Feed</h1>
                            <p className="feed-hero-subtitle">Follow learning races, star what inspires you, and start your own.</p>
                        </div>
                        <div className="feed-actions">
                            <Link to="/posts/new">
                                <Button>Start a Race</Button>
                            </Link>
                        </div>
                    </div>

                    {loading ? (
                        <div className="feed-list">
                            {[1, 2, 3].map(i => (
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
                    ) : posts.length === 0 ? (
                        <div className="empty-state">
                            <Sparkles className="empty-state-icon" />
                            <h3 className="empty-state-title">No races found</h3>
                            <p className="empty-state-text">Be the first one to start a learning race!</p>
                            <Link to="/posts/new">
                                <Button variant="secondary">Create a Post</Button>
                            </Link>
                        </div>
                    ) : (
                        <>
                            <div className="feed-controls feed-controls--sticky">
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
                                <div className="feed-search">
                                    <input
                                        id="feed-search"
                                        type="search"
                                        className="input feed-search-input"
                                        placeholder="Search by race, category, or creator"
                                        readOnly
                                        onFocus={() => navigate('/search', { state: { focusSearch: true } })}
                                        onClick={() => navigate('/search', { state: { focusSearch: true } })}
                                        aria-label="Search races by title, category, or user name"
                                    />
                                </div>
                            </div>
                            {visiblePosts.length === 0 ? (
                                <div className="empty-state">
                                    <Sparkles className="empty-state-icon" />
                                    <h3 className="empty-state-title">No races in {selectedCategory}</h3>
                                    <p className="empty-state-text">Try another category or start a new race.</p>
                                    <div className="feed-empty-actions">
                                        <button
                                            type="button"
                                            className="filter-chip"
                                            onClick={() => setSelectedCategory('All')}
                                        >
                                            View all
                                        </button>
                                        <Link to="/posts/new">
                                            <Button variant="secondary">Create a Post</Button>
                                        </Link>
                                    </div>
                                </div>
                            ) : (
                                <div className="feed-list">
                                    {visiblePosts.map(post => (
                                        <PostCard key={post.id} post={post} onStarToggle={handleToggleStar} />
                                    ))}
                                </div>
                            )}
                        </>
                    )}
                </section>

                <aside className="feed-sidebar">
                    <div className="feed-panel">
                        <h3 className="feed-panel-title">Community Pulse</h3>
                        <div className="feed-stat">
                            <span>Active races</span>
                            <span>{posts.length}</span>
                        </div>
                        <div className="feed-stat">
                            <span>Total stars</span>
                            <span>{stats.totalStars}</span>
                        </div>
                        <div className="feed-stat">
                            <span>Categories</span>
                            <span>{stats.categoriesCount}</span>
                        </div>
                    </div>

                    <div className="feed-panel">
                        <h3 className="feed-panel-title">Top Categories</h3>
                        {stats.topCategories.length ? (
                            <div className="feed-tag-list">
                                {stats.topCategories.map(({ category, count }) => (
                                    <span key={category} className="post-chip">
                                        {category} · {count}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <p className="feed-muted">No categories yet.</p>
                        )}
                    </div>

                    <div className="feed-panel">
                        <h3 className="feed-panel-title">Recently Added</h3>
                        <div className="feed-recent-list">
                            {stats.recentPosts.length ? stats.recentPosts.map((post) => (
                                <Link key={post.id} to={`/posts/${post.id}`} className="feed-recent-item">
                                    <span className="feed-recent-title">{post.title}</span>
                                    <span className="feed-recent-meta">{post.episode_count ?? 0} episodes</span>
                                </Link>
                            )) : (
                                <p className="feed-muted">No races yet.</p>
                            )}
                        </div>
                    </div>
                </aside>
            </div>
        </Layout>
    );
};

export default HomePage;
