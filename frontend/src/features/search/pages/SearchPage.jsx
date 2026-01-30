import React, { useEffect, useMemo, useRef, useState } from 'react';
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
    const location = useLocation();

    useEffect(() => {
        if (location.state?.focusSearch) {
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
        }
    }, [location.state]);

    useEffect(() => {
        const debounceTimer = setTimeout(() => {
            setDebouncedQuery(searchQuery.trim());
        }, 350);

        return () => clearTimeout(debounceTimer);
    }, [searchQuery]);

    useEffect(() => {
        setSelectedCategory('All');
    }, [debouncedQuery]);

    useEffect(() => {
        const fetchPosts = async () => {
            if (!debouncedQuery && selectedCategory === 'All') {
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
                if (debouncedQuery) params.set('q', debouncedQuery);
                if (selectedCategory !== 'All') params.set('category', selectedCategory);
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
        };

        fetchPosts();
    }, [debouncedQuery, selectedCategory]);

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
