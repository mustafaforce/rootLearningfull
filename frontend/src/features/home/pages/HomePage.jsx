import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, CircleDashed, Sparkles } from 'lucide-react';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import StatusCard from '../../../components/ui/StatusCard';
import PostCard from '../../posts/components/PostCard';
import BlogCard from '../../blogs/components/BlogCard';
import { api } from '../../../lib/api';
import { useUser } from '../../../lib/UserContext';

const HomePage = () => {
    const suggestionPauseKey = 'follow_suggestions_paused_until';
    const suggestionCooldownMs = 1000 * 60 * 60 * 24;
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [blogs, setBlogs] = useState([]);
    const [blogsError, setBlogsError] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [feedMode, setFeedMode] = useState('all');
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [blogsOffset, setBlogsOffset] = useState(0);
    const [blogsHasMore, setBlogsHasMore] = useState(false);
    const [blogsLoadingMore, setBlogsLoadingMore] = useState(false);
    const [followingPosts, setFollowingPosts] = useState([]);
    const [followingLoading, setFollowingLoading] = useState(false);
    const [followingError, setFollowingError] = useState('');
    const [followingOffset, setFollowingOffset] = useState(0);
    const [followingHasMore, setFollowingHasMore] = useState(false);
    const [followingLoadingMore, setFollowingLoadingMore] = useState(false);
    const [followingBlogs, setFollowingBlogs] = useState([]);
    const [followingBlogsLoading, setFollowingBlogsLoading] = useState(false);
    const [followingBlogsError, setFollowingBlogsError] = useState('');
    const [followingBlogsOffset, setFollowingBlogsOffset] = useState(0);
    const [followingBlogsHasMore, setFollowingBlogsHasMore] = useState(false);
    const [followingBlogsLoadingMore, setFollowingBlogsLoadingMore] = useState(false);
    const scrollYRef = useRef(0);
    const lastUpdatedRef = useRef(0);
    const loadMoreRef = useRef(null);
    const { user: currentUser, token } = useUser();
    const [resume, setResume] = useState(null);
    const [resumeLoading, setResumeLoading] = useState(false);
    const [resumeError, setResumeError] = useState('');
    const [resumeCoverError, setResumeCoverError] = useState(false);
    const [weeklyHighlights, setWeeklyHighlights] = useState(null);
    const [weeklyLoading, setWeeklyLoading] = useState(false);
    const [weeklyError, setWeeklyError] = useState('');
    const [followSuggestions, setFollowSuggestions] = useState([]);
    const [suggestionsLoading, setSuggestionsLoading] = useState(false);
    const [suggestionsError, setSuggestionsError] = useState('');
    const [suggestionsActionId, setSuggestionsActionId] = useState(null);
    const [suggestionsPaused, setSuggestionsPaused] = useState(() => {
        if (typeof window === 'undefined') return false;
        const stored = Number(localStorage.getItem(suggestionPauseKey) || 0);
        return Number.isFinite(stored) && Date.now() < stored;
    });
    const [onboardingDismissed, setOnboardingDismissed] = useState(() => localStorage.getItem('onboarding_dismissed') === '1');
    const cacheKey = 'home_state_v1';
    const seenKey = 'home_seen_posts_v1';
    const cacheTtlMs = 60 * 1000;
    const pageSize = 12;
    const seenIdsRef = useRef(null);
    const orderMapRef = useRef(new Map());

    if (seenIdsRef.current === null) {
        try {
            const stored = JSON.parse(localStorage.getItem(seenKey) || '[]');
            seenIdsRef.current = new Set(Array.isArray(stored) ? stored : []);
        } catch (err) {
            seenIdsRef.current = new Set();
        }
    }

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
                offset,
                hasMore,
                scrollY: scrollYRef.current
            }));
        } catch (err) {
            // Ignore cache write errors (e.g., storage full).
        }
    }, [cacheKey, currentUser?.id, hasMore, offset, posts, selectedCategory]);

    useEffect(() => {
        const handleScroll = () => {
            scrollYRef.current = window.scrollY;
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        if (!token) {
            setResume(null);
            setResumeLoading(false);
            setResumeError('');
            setResumeCoverError(false);
            return;
        }
        setResumeLoading(true);
        setResumeError('');
        api.get('/me/resume', token)
            .then((data) => {
                setResume(data || null);
            })
            .catch((err) => {
                setResumeError(err.message);
                setResume(null);
            })
            .finally(() => {
                setResumeLoading(false);
            });
    }, [token]);

    useEffect(() => {
        if (!token) {
            setWeeklyHighlights(null);
            setWeeklyLoading(false);
            setWeeklyError('');
            return;
        }

        setWeeklyLoading(true);
        setWeeklyError('');
        api.get('/highlights/weekly', token)
            .then((data) => {
                setWeeklyHighlights(data || null);
            })
            .catch((err) => {
                setWeeklyError(err.message);
                setWeeklyHighlights(null);
            })
            .finally(() => {
                setWeeklyLoading(false);
            });
    }, [token]);

    useEffect(() => {
        if (!token || suggestionsPaused) {
            setFollowSuggestions([]);
            setSuggestionsLoading(false);
            setSuggestionsError('');
            return;
        }

        setSuggestionsLoading(true);
        setSuggestionsError('');
        api.get('/users/suggestions?limit=5', token)
            .then((data) => {
                setFollowSuggestions(Array.isArray(data) ? data : []);
            })
            .catch((err) => {
                setSuggestionsError(err.message);
                setFollowSuggestions([]);
            })
            .finally(() => {
                setSuggestionsLoading(false);
            });
    }, [suggestionsPaused, token]);

    useEffect(() => {
        setResumeCoverError(false);
    }, [resume?.post?.cover_url]);

    const mergeUnique = useCallback((current, next) => {
        const seen = new Set(current.map((post) => post.id));
        const merged = [...current];
        next.forEach((post) => {
            if (!seen.has(post.id)) {
                seen.add(post.id);
                merged.push(post);
            }
        });
        return merged;
    }, []);

    const fetchPosts = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        setError('');

        try {
            const data = await api.get(`/posts?limit=${pageSize}&offset=${offsetValue}`, token);
            const nextPosts = data || [];
            if (append) {
                setPosts((prev) => mergeUnique(prev, nextPosts));
            } else {
                setPosts(nextPosts);
            }
            setOffset(offsetValue + nextPosts.length);
            setHasMore(nextPosts.length === pageSize);
        } catch (err) {
            setError(err.message);
        } finally {
            if (append) {
                setLoadingMore(false);
            } else {
                setLoading(false);
            }
        }
    }, [mergeUnique, pageSize, token]);

    const fetchBlogs = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (append) {
            setBlogsLoadingMore(true);
        }
        setBlogsError('');

        try {
            const data = await api.get(`/blogs?limit=${pageSize}&offset=${offsetValue}`, token);
            const nextBlogs = data || [];
            if (append) {
                setBlogs((prev) => mergeUnique(prev, nextBlogs));
            } else {
                setBlogs(nextBlogs);
            }
            setBlogsOffset(offsetValue + nextBlogs.length);
            setBlogsHasMore(nextBlogs.length === pageSize);
        } catch (err) {
            setBlogsError(err.message);
        } finally {
            if (append) {
                setBlogsLoadingMore(false);
            }
        }
    }, [mergeUnique, pageSize, token]);

    const fetchFollowingPosts = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (append) {
            setFollowingLoadingMore(true);
        } else {
            setFollowingLoading(true);
        }
        setFollowingError('');

        try {
            const categoryQuery = selectedCategory !== 'All' ? `&category=${encodeURIComponent(selectedCategory)}` : '';
            const data = await api.get(`/posts/following?limit=${pageSize}&offset=${offsetValue}${categoryQuery}`, token);
            const nextPosts = data || [];
            if (append) {
                setFollowingPosts((prev) => mergeUnique(prev, nextPosts));
            } else {
                setFollowingPosts(nextPosts);
            }
            setFollowingOffset(offsetValue + nextPosts.length);
            setFollowingHasMore(nextPosts.length === pageSize);
        } catch (err) {
            setFollowingError(err.message);
        } finally {
            if (append) {
                setFollowingLoadingMore(false);
            } else {
                setFollowingLoading(false);
            }
        }
    }, [mergeUnique, pageSize, selectedCategory, token]);

    const fetchFollowingBlogs = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (append) {
            setFollowingBlogsLoadingMore(true);
        } else {
            setFollowingBlogsLoading(true);
        }
        setFollowingBlogsError('');

        try {
            const data = await api.get(`/blogs/following?limit=${pageSize}&offset=${offsetValue}`, token);
            const nextBlogs = data || [];
            if (append) {
                setFollowingBlogs((prev) => mergeUnique(prev, nextBlogs));
            } else {
                setFollowingBlogs(nextBlogs);
            }
            setFollowingBlogsOffset(offsetValue + nextBlogs.length);
            setFollowingBlogsHasMore(nextBlogs.length === pageSize);
        } catch (err) {
            setFollowingBlogsError(err.message);
        } finally {
            if (append) {
                setFollowingBlogsLoadingMore(false);
            } else {
                setFollowingBlogsLoading(false);
            }
        }
    }, [mergeUnique, pageSize, token]);

    useEffect(() => {
        const cached = readCache();
        if (cached) {
            setPosts(cached.posts || []);
            setSelectedCategory(cached.selectedCategory || 'All');
            setOffset(typeof cached.offset === 'number' ? cached.offset : (cached.posts?.length || 0));
            setHasMore(typeof cached.hasMore === 'boolean' ? cached.hasMore : (cached.posts?.length === pageSize));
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
        fetchBlogs();
    }, [fetchBlogs]);

    useEffect(() => {
        if (feedMode !== 'following') return;
        fetchFollowingBlogs({ append: false, offsetValue: 0 });
    }, [feedMode, fetchFollowingBlogs]);

    useEffect(() => {
        if (feedMode !== 'following') return;
        fetchFollowingPosts({ append: false, offsetValue: 0 });
    }, [feedMode, fetchFollowingPosts, selectedCategory]);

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
                if (feedMode === 'following') {
                    fetchFollowingPosts({ append: false, offsetValue: 0 });
                    fetchFollowingBlogs({ append: false, offsetValue: 0 });
                } else {
                    fetchPosts({ append: false, offsetValue: 0 });
                    fetchBlogs({ append: false, offsetValue: 0 });
                }
            }
        };
        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [cacheTtlMs, feedMode, fetchBlogs, fetchFollowingBlogs, fetchFollowingPosts, fetchPosts, loading, readCache]);

    useEffect(() => {
        const node = loadMoreRef.current;
        const followingMode = feedMode === 'following';
        const localFeedHasMore = followingMode ? (followingHasMore || followingBlogsHasMore) : (hasMore || blogsHasMore);
        const localFeedLoading = followingMode ? (followingLoading || followingBlogsLoading) : loading;
        const localFeedLoadingMore = followingMode ? (followingLoadingMore || followingBlogsLoadingMore) : (loadingMore || blogsLoadingMore);
        const localFeedError = followingMode ? (followingError || followingBlogsError) : error;
        const canLoadMore = localFeedHasMore && !localFeedLoading && !localFeedLoadingMore && !localFeedError;
        if (!node || !canLoadMore) return;

        const observer = new IntersectionObserver((entries) => {
            if (entries[0]?.isIntersecting && localFeedHasMore && !localFeedLoading && !localFeedLoadingMore && !localFeedError) {
                if (followingMode) {
                    if (followingHasMore) {
                        fetchFollowingPosts({ append: true, offsetValue: followingOffset });
                    }
                    if (followingBlogsHasMore && !followingBlogsError) {
                        fetchFollowingBlogs({ append: true, offsetValue: followingBlogsOffset });
                    }
                } else {
                    if (hasMore) {
                        fetchPosts({ append: true, offsetValue: offset });
                    }
                    if (blogsHasMore && !blogsError) {
                        fetchBlogs({ append: true, offsetValue: blogsOffset });
                    }
                }
            }
        }, { rootMargin: '200px' });

        observer.observe(node);
        return () => observer.disconnect();
    }, [blogsError, blogsHasMore, blogsLoadingMore, blogsOffset, error, feedMode, fetchBlogs, fetchFollowingBlogs, fetchFollowingPosts, fetchPosts, followingBlogsError, followingBlogsHasMore, followingBlogsLoading, followingBlogsLoadingMore, followingBlogsOffset, followingError, followingHasMore, followingLoading, followingLoadingMore, followingOffset, hasMore, loading, loadingMore, offset]);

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

    const handleSuggestionFollow = async (targetId) => {
        if (!token || !targetId || suggestionsActionId) return;
        setSuggestionsActionId(targetId);
        try {
            await api.post(`/users/${targetId}/follow`, {}, token);
            const pauseUntil = Date.now() + suggestionCooldownMs;
            localStorage.setItem(suggestionPauseKey, String(pauseUntil));
            setFollowSuggestions([]);
            setSuggestionsPaused(true);
        } catch (err) {
            setSuggestionsError(err.message);
        } finally {
            setSuggestionsActionId(null);
        }
    };

    const activePosts = feedMode === 'following' ? followingPosts : posts;
    const activeBlogs = feedMode === 'following' ? followingBlogs : blogs;

    const orderedPosts = useMemo(() => {
        return [...activePosts].sort((a, b) => {
            const aTime = new Date(a.created_at || 0).getTime();
            const bTime = new Date(b.created_at || 0).getTime();
            return bTime - aTime;
        });
    }, [activePosts]);

    const categories = useMemo(() => {
        const counts = activePosts.reduce((acc, post) => {
            const category = post.category?.trim();
            if (!category) return acc;
            acc[category] = (acc[category] || 0) + 1;
            return acc;
        }, {});
        return Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .map(([category, count]) => ({ category, count }));
    }, [activePosts]);

    const profileComplete = Boolean(currentUser?.avatar_url || currentUser?.bio || currentUser?.cover_url);
    const userHasCreatedRace = Boolean(currentUser?.id) && posts.some((post) => post.owner_user_id === currentUser.id);
    const hasStarred = posts.some((post) => Boolean(post.starred));

    const onboardingSteps = useMemo(() => ([
        {
            key: 'profile',
            title: 'Complete your profile',
            description: 'Add a photo or short bio so people recognize you.',
            done: profileComplete,
            action: (
                <Link to="/profile">
                    <Button variant="secondary" size="sm">Update profile</Button>
                </Link>
            ),
        },
        {
            key: 'race',
            title: 'Start your first race',
            description: 'Create a race with a title, source, and cover.',
            done: userHasCreatedRace,
            action: (
                <Link to="/posts/new">
                    <Button size="sm">Share something</Button>
                </Link>
            )
        },
        {
            key: 'star',
            title: 'Star a race you like',
            description: 'Star races to keep track of what inspires you.',
            done: hasStarred,
            action: (
                <Button variant="ghost" size="sm" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                    Browse feed
                </Button>
            )
        }
    ]), [hasStarred, profileComplete, userHasCreatedRace]);

    const completedSteps = onboardingSteps.filter((step) => step.done).length;
    const onboardingProgress = onboardingSteps.length ? Math.round((completedSteps / onboardingSteps.length) * 100) : 0;
    const showOnboarding = Boolean(currentUser?.id) && !onboardingDismissed && !loading && completedSteps < onboardingSteps.length;

    const handleDismissOnboarding = () => {
        setOnboardingDismissed(true);
        localStorage.setItem('onboarding_dismissed', '1');
    };

    const handleFeedModeChange = (mode) => {
        setFeedMode(mode);
        if (mode === 'following') {
            setSelectedCategory('All');
        }
    };

    const getOrderValue = useCallback((key) => {
        if (!orderMapRef.current.has(key)) {
            orderMapRef.current.set(key, Math.random());
        }
        return orderMapRef.current.get(key);
    }, []);

    const visiblePosts = useMemo(() => {
        const filtered = selectedCategory === 'All'
            ? activePosts
            : activePosts.filter((post) => post.category === selectedCategory);

        return [...filtered].sort((a, b) => {
            const aSeen = seenIdsRef.current.has(a.id) ? 1 : 0;
            const bSeen = seenIdsRef.current.has(b.id) ? 1 : 0;
            if (aSeen !== bSeen) return aSeen - bSeen;
            return getOrderValue(`race-${a.id}`) - getOrderValue(`race-${b.id}`);
        });
    }, [activePosts, getOrderValue, selectedCategory]);

    const feedItems = useMemo(() => {
        const raceItems = visiblePosts.map((post) => ({ type: 'race', data: post }));
        const blogItems = selectedCategory === 'All'
            ? activeBlogs.map((blog) => ({ type: 'blog', data: blog }))
            : [];

        return [...raceItems, ...blogItems].sort((a, b) => {
            const aSeen = a.type === 'race' && seenIdsRef.current.has(a.data.id) ? 1 : 0;
            const bSeen = b.type === 'race' && seenIdsRef.current.has(b.data.id) ? 1 : 0;
            if (aSeen !== bSeen) return aSeen - bSeen;
            return getOrderValue(`${a.type}-${a.data.id}`) - getOrderValue(`${b.type}-${b.data.id}`);
        });
    }, [activeBlogs, getOrderValue, selectedCategory, visiblePosts]);

    const blendedFeedItems = useMemo(() => {
        if (!feedItems.length || !followSuggestions.length || suggestionsLoading || suggestionsError || suggestionsPaused) {
            return feedItems;
        }

        const startOffset = 2 + Math.floor(getOrderValue('follow-suggestion-start') * 3);
        const interval = 6 + Math.floor(getOrderValue('follow-suggestion-interval') * 3);
        const maxSuggestionCards = Math.min(followSuggestions.length, 1);

        const merged = [];
        let nextInsertAt = startOffset;
        let suggestionIndex = 0;

        feedItems.forEach((item, index) => {
            if (suggestionIndex < maxSuggestionCards && index === nextInsertAt) {
                merged.push({
                    type: 'suggestion',
                    data: followSuggestions[suggestionIndex]
                });
                suggestionIndex += 1;
                nextInsertAt += interval;
            }
            merged.push(item);
        });

        if (suggestionIndex < maxSuggestionCards && merged.length > 0) {
            merged.push({
                type: 'suggestion',
                data: followSuggestions[suggestionIndex]
            });
        }

        return merged;
    }, [feedItems, followSuggestions, getOrderValue, suggestionsError, suggestionsLoading, suggestionsPaused]);

    const stats = useMemo(() => {
        const totalStars = activePosts.reduce((sum, post) => sum + (post.star_count ?? post.stars ?? 0), 0);
        const topCategories = categories.slice(0, 4);
        return {
            totalStars,
            categoriesCount: categories.length,
            topCategories,
            recentPosts: orderedPosts.slice(0, 3)
        };
    }, [activePosts, categories, orderedPosts]);

    const resumePercent = resume ? Math.round(resume.progress?.percent || 0) : 0;
    const resumeEpisodeLabel = resume?.episode
        ? `Episode ${resume.episode.idx}: ${resume.episode.title}`
        : '';

    const formatShortDate = (value) => {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    };

    const weeklyLabel = weeklyHighlights?.range_start
        ? `Week of ${formatShortDate(weeklyHighlights.range_start)}`
        : 'Last 7 days';

    const isFollowingMode = feedMode === 'following';
    const feedLoading = isFollowingMode ? (followingLoading || followingBlogsLoading) : loading;
    const feedError = isFollowingMode ? (followingError || followingBlogsError) : error;
    const feedHasMore = isFollowingMode ? (followingHasMore || followingBlogsHasMore) : (hasMore || blogsHasMore);
    const feedLoadingMore = isFollowingMode ? (followingLoadingMore || followingBlogsLoadingMore) : (loadingMore || blogsLoadingMore);

    useEffect(() => {
        if (!feedItems.length) return;
        const nextSeen = new Set(seenIdsRef.current);
        feedItems.slice(0, pageSize).forEach((item) => {
            if (item.type === 'race' && item.data?.id != null) {
                nextSeen.add(item.data.id);
            }
        });
        seenIdsRef.current = nextSeen;
        try {
            localStorage.setItem(seenKey, JSON.stringify(Array.from(nextSeen)));
        } catch (err) {
            // Ignore storage errors.
        }
    }, [feedItems, pageSize, seenKey]);

    return (
        <Layout
            sidebar={(
                <div className="sidebar-section">
                    <div className="sidebar-section-title">Categories</div>
                    <div className="sidebar-chip-list">
                        <button
                            type="button"
                            className={`sidebar-chip ${selectedCategory === 'All' ? 'active' : ''}`}
                            onClick={() => setSelectedCategory('All')}
                        >
                            All ({activePosts.length})
                        </button>
                        {categories.map(({ category, count }) => (
                            <button
                                key={category}
                                type="button"
                                className={`sidebar-chip ${selectedCategory === category ? 'active' : ''}`}
                                onClick={() => setSelectedCategory(category)}
                            >
                                {category} ({count})
                            </button>
                        ))}
                    </div>
                </div>
            )}
        >
            <div className="feed-layout">
                <section className="feed-main">
                    <div className="feed-hero">
                        <div>
                            <div className="feed-hero-kicker">Freemind</div>
                            <h1 className="feed-hero-title">Discovery Feed</h1>
                            <p className="feed-hero-subtitle">Follow learning races and blogs, star what inspires you, and share your own.</p>
                        </div>
                        <div className="feed-actions">
                            <Link to="/posts/new">
                                <Button>Share Something</Button>
                            </Link>
                        </div>
                    </div>

                    {weeklyLoading ? (
                        <div className="weekly-highlights weekly-highlights--loading">
                            <p className="feed-muted">Loading weekly highlights...</p>
                        </div>
                    ) : weeklyError ? (
                        <div className="weekly-highlights weekly-highlights--error">
                            <p className="feed-muted">{weeklyError}</p>
                        </div>
                    ) : weeklyHighlights ? (
                        <section className="weekly-highlights">
                            <div className="weekly-header">
                                <div>
                                    <div className="weekly-kicker">Weekly Highlights</div>
                                    <h2>What's trending in Freemind</h2>
                                </div>
                                <span className="weekly-range">{weeklyLabel}</span>
                            </div>
                            <div className="weekly-grid">
                                <div className="weekly-column">
                                    <h3>Top Code Entries</h3>
                                    {weeklyHighlights.code_entries?.length ? (
                                        <div className="weekly-list">
                                            {weeklyHighlights.code_entries.map((entry) => (
                                                <Link key={`code-${entry.id}`} to={`/code/entries/${entry.id}`} className="weekly-item">
                                                    <div className="weekly-item-title">{entry.title}</div>
                                                    <div className="weekly-item-meta">
                                                        <span>{entry.owner_name || 'Unknown'}</span>
                                                        <span>{entry.type?.replace('_', ' ')}</span>
                                                        <span>{formatShortDate(entry.created_at)}</span>
                                                    </div>
                                                </Link>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="weekly-empty">No code entries this week yet.</p>
                                    )}
                                </div>
                                <div className="weekly-column">
                                    <h3>Top Races</h3>
                                    {weeklyHighlights.races?.length ? (
                                        <div className="weekly-list">
                                            {weeklyHighlights.races.map((race) => (
                                                <Link key={`race-${race.id}`} to={`/posts/${race.id}`} className="weekly-item">
                                                    <div className="weekly-item-title">{race.title}</div>
                                                    <div className="weekly-item-meta">
                                                        <span>{race.owner_name || 'Unknown'}</span>
                                                        <span>{race.star_count || 0} stars</span>
                                                        <span>{formatShortDate(race.created_at)}</span>
                                                    </div>
                                                </Link>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="weekly-empty">No races highlighted yet.</p>
                                    )}
                                </div>
                                <div className="weekly-column">
                                    <h3>Hot Q&A</h3>
                                    {weeklyHighlights.questions?.length ? (
                                        <div className="weekly-list">
                                            {weeklyHighlights.questions.map((question) => (
                                                <Link key={`question-${question.id}`} to={`/code/questions/${question.id}`} className="weekly-item">
                                                    <div className="weekly-item-title">{question.title}</div>
                                                    <div className="weekly-item-meta">
                                                        <span>{question.owner_name || 'Unknown'}</span>
                                                        <span>{question.answer_count || 0} answers</span>
                                                        <span>{formatShortDate(question.created_at)}</span>
                                                    </div>
                                                </Link>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="weekly-empty">No questions highlighted yet.</p>
                                    )}
                                </div>
                            </div>
                        </section>
                    ) : null}

                    {resumeLoading ? (
                        <div className="resume-card">
                            <p className="feed-muted">Loading your next step...</p>
                        </div>
                    ) : resume ? (
                        <div className="resume-card animate-fade-in">
                            <div className="resume-media">
                                {resume.post.cover_url && !resumeCoverError ? (
                                    <img
                                        src={resume.post.cover_url}
                                        alt={resume.post.title}
                                        onError={() => setResumeCoverError(true)}
                                    />
                                ) : (
                                    <div className="resume-media-placeholder">
                                        {resume.post.title?.charAt(0)?.toUpperCase() || 'R'}
                                    </div>
                                )}
                            </div>
                            <div className="resume-content">
                                <p className="resume-kicker">Continue learning</p>
                                <h2 className="resume-title">{resume.post.title}</h2>
                                <p className="resume-episode">{resumeEpisodeLabel}</p>
                                <div className="resume-meta">
                                    {resume.post.category && <span className="post-chip">{resume.post.category}</span>}
                                    <span className="resume-percent">{resumePercent}% complete</span>
                                </div>
                                <div className="progress-bar">
                                    <span className="progress-bar-fill" style={{ width: `${resumePercent}%` }}></span>
                                </div>
                                <div className="resume-progress-meta">
                                    {resume.progress?.completed ?? 0} of {resume.progress?.total_episodes ?? 0} episodes finished
                                </div>
                            </div>
                            <div className="resume-actions">
                                <Link to={`/posts/${resume.post.id}/episodes/${resume.episode.id}`}>
                                    <Button>Continue</Button>
                                </Link>
                                <Link to={`/posts/${resume.post.id}`} className="resume-link">
                                    View race
                                </Link>
                            </div>
                        </div>
                    ) : resumeError ? (
                        <div className="resume-card">
                            <p className="feed-muted">{resumeError}</p>
                        </div>
                    ) : null}

                    <div className="feed-mode-toggle" aria-label="Feed mode">
                        <button
                            type="button"
                            className={`filter-chip feed-mode-chip ${feedMode === 'all' ? 'active' : ''}`}
                            onClick={() => handleFeedModeChange('all')}
                        >
                            All
                        </button>
                        <button
                            type="button"
                            className={`filter-chip feed-mode-chip ${feedMode === 'following' ? 'active' : ''}`}
                            onClick={() => handleFeedModeChange('following')}
                        >
                            Following
                        </button>
                    </div>

                    <div className="feed-category-bar" aria-label="Browse categories">
                        <button
                            type="button"
                            className={`filter-chip feed-category-chip ${selectedCategory === 'All' ? 'active' : ''}`}
                            onClick={() => setSelectedCategory('All')}
                        >
                            All ({activePosts.length})
                        </button>
                        {categories.map(({ category, count }) => (
                            <button
                                key={category}
                                type="button"
                                className={`filter-chip feed-category-chip ${selectedCategory === category ? 'active' : ''}`}
                                onClick={() => setSelectedCategory(category)}
                            >
                                {category} ({count})
                            </button>
                        ))}
                    </div>

                    {showOnboarding && (
                        <div className="onboarding-card animate-fade-in">
                            <div className="onboarding-header">
                                <div>
                                    <div className="onboarding-kicker">New here?</div>
                                    <h2 className="onboarding-title">Get started in three quick steps</h2>
                                    <p className="onboarding-subtitle">Complete the basics and make your first race feel at home.</p>
                                </div>
                                <div className="onboarding-progress">
                                    <span>{completedSteps}/{onboardingSteps.length} done</span>
                                    <div className="onboarding-progress-bar" aria-hidden="true">
                                        <span style={{ width: `${onboardingProgress}%` }}></span>
                                    </div>
                                    <button type="button" className="onboarding-dismiss" onClick={handleDismissOnboarding}>
                                        Dismiss
                                    </button>
                                </div>
                            </div>
                            <div className="onboarding-grid">
                                {onboardingSteps.map((step) => (
                                    <div key={step.key} className={`onboarding-step ${step.done ? 'is-complete' : ''}`}>
                                        <div className="onboarding-step-icon">
                                            {step.done ? <CheckCircle2 size={18} /> : <CircleDashed size={18} />}
                                        </div>
                                        <div className="onboarding-step-content">
                                            <h3>{step.title}</h3>
                                            <p>{step.description}</p>
                                        </div>
                                        <div className="onboarding-step-action">
                                            {step.action}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {feedLoading ? (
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
                    ) : feedError ? (
                        <StatusCard
                            title="Couldn't load the feed"
                            message={feedError}
                            icon={AlertTriangle}
                            variant="error"
                        />
                    ) : activePosts.length === 0 && activeBlogs.length === 0 ? (
                        <div className="empty-state">
                            <Sparkles className="empty-state-icon" />
                            <h3 className="empty-state-title">{feedMode === 'following' ? 'No posts from your follows yet' : 'No posts yet'}</h3>
                            <p className="empty-state-text">
                                {feedMode === 'following' ? 'Follow more people or share something new.' : 'Be the first to share a race or a blog.'}
                            </p>
                            <Link to="/posts/new">
                                <Button variant="secondary">Share something</Button>
                            </Link>
                        </div>
                    ) : (
                        <>
                            {feedItems.length === 0 ? (
                                <div className="empty-state">
                                    <Sparkles className="empty-state-icon" />
                                    <h3 className="empty-state-title">
                                        {feedMode === 'following'
                                            ? `No followed races in ${selectedCategory}`
                                            : `No races in ${selectedCategory}`}
                                    </h3>
                                    <p className="empty-state-text">
                                        {feedMode === 'following'
                                            ? 'Follow more people or switch back to All.'
                                            : 'Try another category or share something new.'}
                                    </p>
                                    <div className="feed-empty-actions">
                                        <button
                                            type="button"
                                            className="filter-chip"
                                            onClick={() => setSelectedCategory('All')}
                                        >
                                            View all
                                        </button>
                                        <Link to="/posts/new">
                                            <Button variant="secondary">Share something</Button>
                                        </Link>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    <div className="feed-list">
                                        {blendedFeedItems.map((item, index) => {
                                            if (item.type === 'race') {
                                                return (
                                                    <PostCard
                                                        key={`race-${item.data.id}`}
                                                        post={item.data}
                                                        onStarToggle={handleToggleStar}
                                                        onSaveToggle={handleToggleSave}
                                                    />
                                                );
                                            }
                                            if (item.type === 'blog') {
                                                return <BlogCard key={`blog-${item.data.id}`} blog={item.data} />;
                                            }

                                            const suggestion = item.data;
                                            return (
                                                <article key={`suggestion-${suggestion.id}-${index}`} className="feed-inline-suggestion animate-fade-in">
                                                    <div className="feed-inline-suggestion-header">
                                                        <span className="feed-inline-suggestion-kicker">People to follow</span>
                                                        <span className="feed-inline-suggestion-hint">Suggested for you</span>
                                                    </div>
                                                    <div className="feed-inline-suggestion-row">
                                                        <Link to={`/users/${suggestion.id}`} className="feed-inline-suggestion-link">
                                                            {suggestion.avatar_url ? (
                                                                <img src={suggestion.avatar_url} alt={suggestion.name} className="feed-suggestion-avatar" />
                                                            ) : (
                                                                <div className="feed-suggestion-avatar-placeholder">
                                                                    {suggestion.name?.charAt(0)?.toUpperCase() || 'U'}
                                                                </div>
                                                            )}
                                                            <div className="feed-inline-suggestion-info">
                                                                <span className="feed-inline-suggestion-name">{suggestion.name}</span>
                                                                <span className="feed-inline-suggestion-reason">
                                                                    {suggestion.reason || 'Recommended'}
                                                                    {suggestion.shared_tags?.length ? ` · ${suggestion.shared_tags.join(', ')}` : ''}
                                                                </span>
                                                            </div>
                                                        </Link>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="secondary"
                                                            className="feed-suggestion-action"
                                                            onClick={() => handleSuggestionFollow(suggestion.id)}
                                                            disabled={suggestionsActionId === suggestion.id}
                                                        >
                                                            {suggestionsActionId === suggestion.id ? 'Following...' : 'Follow'}
                                                        </Button>
                                                    </div>
                                                </article>
                                            );
                                        })}
                                    </div>
                                    {(feedLoadingMore || feedHasMore) && (
                                        <div className="feed-load-more">
                                            {feedLoadingMore ? 'Loading more...' : 'Scroll for more'}
                                        </div>
                                    )}
                                    <div ref={loadMoreRef} className="feed-load-sentinel" aria-hidden="true"></div>
                                </>
                            )}
                        </>
                    )}
                </section>

                <aside className="feed-sidebar">
                    <div className="feed-panel">
                        <h3 className="feed-panel-title">Community Pulse</h3>
                        <div className="feed-stat">
                            <span>Active races</span>
                            <span>{activePosts.length}</span>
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
                                    <span className="feed-recent-meta">{post.episode_count ? `${post.episode_count} episodes` : 'Episode count optional'}</span>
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
