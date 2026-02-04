import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import PostCard from '../components/PostCard';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const SavedPostsPage = () => {
    const { token } = useUser();
    const { notify } = useToast();
    const [savedPosts, setSavedPosts] = useState([]);
    const [savedLoading, setSavedLoading] = useState(true);
    const [savedError, setSavedError] = useState('');
    const [savedHasMore, setSavedHasMore] = useState(false);
    const [savedPage, setSavedPage] = useState(1);
    const [savedSort, setSavedSort] = useState('saved_recent');
    const [savedCategory, setSavedCategory] = useState('all');
    const [savedQuery, setSavedQuery] = useState('');
    const [savedDebouncedQuery, setSavedDebouncedQuery] = useState('');
    const pageSize = 8;

    const savedCategoryOptions = useMemo(() => ([
        'all',
        'Programming',
        'Data Science',
        'AI & Machine Learning',
        'Web Development',
        'Mobile Development',
        'Design',
        'Product Management',
        'Business',
        'Marketing',
        'Finance',
        'Health & Fitness',
        'Personal Development',
        'Language Learning',
        'Music'
    ]), []);

    const savedSortOptions = useMemo(() => ([
        { value: 'saved_recent', label: 'Recently saved' },
        { value: 'saved_oldest', label: 'Oldest saved' },
        { value: 'stars', label: 'Most starred' },
        { value: 'recent', label: 'Newest created' },
        { value: 'oldest', label: 'Oldest created' },
        { value: 'title', label: 'Title A-Z' }
    ]), []);

    useEffect(() => {
        const handle = window.setTimeout(() => {
            setSavedDebouncedQuery(savedQuery.trim());
        }, 300);
        return () => window.clearTimeout(handle);
    }, [savedQuery]);

    const fetchSaved = useCallback(async ({ page = 1 } = {}) => {
        if (!token) return;

        setSavedLoading(true);
        setSavedError('');

        try {
            const params = new URLSearchParams();
            params.set('limit', pageSize);
            params.set('offset', Math.max(0, (page - 1) * pageSize));
            if (savedSort) {
                params.set('sort', savedSort);
            }
            if (savedCategory && savedCategory !== 'all') {
                params.set('category', savedCategory);
            }
            if (savedDebouncedQuery) {
                params.set('q', savedDebouncedQuery);
            }

            const data = await api.get(`/posts/saved?${params.toString()}`, token);
            const nextPosts = data || [];
            setSavedPosts(nextPosts);
            setSavedPage(page);
            setSavedHasMore(nextPosts.length === pageSize);
        } catch (err) {
            setSavedError(err.message);
        } finally {
            setSavedLoading(false);
        }
    }, [pageSize, savedCategory, savedDebouncedQuery, savedSort, token]);

    useEffect(() => {
        fetchSaved({ page: 1 });
    }, [fetchSaved, savedCategory, savedDebouncedQuery, savedSort]);

    const handleSavedPrev = () => {
        if (savedPage <= 1 || savedLoading) return;
        fetchSaved({ page: savedPage - 1 });
    };

    const handleSavedNext = () => {
        if (!savedHasMore || savedLoading) return;
        fetchSaved({ page: savedPage + 1 });
    };

    const handleClearSavedFilters = () => {
        setSavedCategory('all');
        setSavedSort('saved_recent');
        setSavedQuery('');
    };

    const handleToggleStar = async (postId) => {
        if (!token) {
            throw new Error('Please log in to star posts');
        }
        const result = await api.post(`/posts/${postId}/star`, {}, token);
        setSavedPosts((prev) => prev.map((post) => (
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
        if (!result.saved) {
            setSavedPosts((prev) => prev.filter((post) => post.id !== postId));
            notify('Removed from saved.', { type: 'info' });
        } else {
            notify('Saved for later.', { type: 'success' });
        }
        return result;
    };

    const hasSavedFilters = savedCategory !== 'all' || savedSort !== 'saved_recent' || Boolean(savedDebouncedQuery);

    return (
        <Layout contentClassName="main-content--full">
            <div className="saved-posts-page">
                <div className="card card--wide profile-section-card">
                    <div className="profile-links-header profile-saved-header">
                        <div>
                            <h2>Saved Races</h2>
                            <p className="profile-section-subtitle">Everything you bookmarked to come back to later.</p>
                        </div>
                        <div className="profile-saved-controls">
                            <div className="profile-saved-search">
                                <Input
                                    name="savedQuery"
                                    placeholder="Search saved races"
                                    value={savedQuery}
                                    onChange={(event) => setSavedQuery(event.target.value)}
                                />
                            </div>
                            <div className="profile-saved-select">
                                <label className="profile-saved-label">Sort</label>
                                <select
                                    className="input"
                                    value={savedSort}
                                    onChange={(event) => setSavedSort(event.target.value)}
                                >
                                    {savedSortOptions.map((option) => (
                                        <option key={option.value} value={option.value}>
                                            {option.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="profile-saved-select">
                                <label className="profile-saved-label">Category</label>
                                <select
                                    className="input"
                                    value={savedCategory}
                                    onChange={(event) => setSavedCategory(event.target.value)}
                                >
                                    {savedCategoryOptions.map((option) => (
                                        <option key={option} value={option}>
                                            {option === 'all' ? 'All categories' : option}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>

                    {savedLoading ? (
                        <p className="feed-muted">Loading saved races...</p>
                    ) : savedError ? (
                        <p className="feed-muted">{savedError}</p>
                    ) : savedPosts.length === 0 ? (
                        <div className="empty-state">
                            <p className="empty-state-text">
                                {hasSavedFilters ? 'No saved races match your filters.' : 'No saved races yet.'}
                            </p>
                            {hasSavedFilters && (
                                <Button type="button" variant="ghost" size="sm" onClick={handleClearSavedFilters}>
                                    Clear filters
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="profile-races-grid">
                            {savedPosts.map((race) => (
                                <PostCard key={race.id} post={race} onStarToggle={handleToggleStar} onSaveToggle={handleToggleSave} />
                            ))}
                        </div>
                    )}

                    {!savedLoading && !savedError && savedPosts.length > 0 && (
                        <div className="profile-saved-pagination">
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={handleSavedPrev}
                                disabled={savedPage <= 1 || savedLoading}
                            >
                                Previous
                            </Button>
                            <span className="profile-saved-page">Page {savedPage}</span>
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={handleSavedNext}
                                disabled={!savedHasMore || savedLoading}
                            >
                                Next
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </Layout>
    );
};

export default SavedPostsPage;
