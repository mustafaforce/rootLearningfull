import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import PostCard from '../../posts/components/PostCard';
import BlogCard from '../../blogs/components/BlogCard';
import CodeCard from '../../code/components/CodeCard';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import StatusCard from '../../../components/ui/StatusCard';
import { AlertTriangle } from 'lucide-react';
import FollowListModal from '../components/FollowListModal';
import { useUser } from '../../../lib/UserContext';

const UserProfilePage = () => {
    const { id } = useParams();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [followLoading, setFollowLoading] = useState(false);
    const { notify } = useToast();
    const scrollYRef = useRef(0);
    const lastUpdatedRef = useRef(0);
    const { user: currentUser, token } = useUser();
    const [avatarError, setAvatarError] = useState(false);
    const [coverError, setCoverError] = useState(false);
    const cacheKey = useMemo(() => `user_profile_state_v1_${id}`, [id]);
    const cacheTtlMs = 60 * 1000;
    const [followModalOpen, setFollowModalOpen] = useState(false);
    const [followModalTab, setFollowModalTab] = useState('followers');
    const contentPageSize = 6;
    const [activeTab, setActiveTab] = useState('races');
    const [races, setRaces] = useState([]);
    const [racesLoading, setRacesLoading] = useState(false);
    const [racesLoadingMore, setRacesLoadingMore] = useState(false);
    const [racesError, setRacesError] = useState('');
    const [racesOffset, setRacesOffset] = useState(0);
    const [racesHasMore, setRacesHasMore] = useState(false);
    const [racesLoaded, setRacesLoaded] = useState(false);
    const [blogs, setBlogs] = useState([]);
    const [blogsLoading, setBlogsLoading] = useState(false);
    const [blogsLoadingMore, setBlogsLoadingMore] = useState(false);
    const [blogsError, setBlogsError] = useState('');
    const [blogsOffset, setBlogsOffset] = useState(0);
    const [blogsHasMore, setBlogsHasMore] = useState(false);
    const [blogsLoaded, setBlogsLoaded] = useState(false);
    const [codeEntries, setCodeEntries] = useState([]);
    const [codeLoading, setCodeLoading] = useState(false);
    const [codeLoadingMore, setCodeLoadingMore] = useState(false);
    const [codeError, setCodeError] = useState('');
    const [codeOffset, setCodeOffset] = useState(0);
    const [codeHasMore, setCodeHasMore] = useState(false);
    const [codeLoaded, setCodeLoaded] = useState(false);
    const [questions, setQuestions] = useState([]);
    const [questionsLoading, setQuestionsLoading] = useState(false);
    const [questionsLoadingMore, setQuestionsLoadingMore] = useState(false);
    const [questionsError, setQuestionsError] = useState('');
    const [questionsOffset, setQuestionsOffset] = useState(0);
    const [questionsHasMore, setQuestionsHasMore] = useState(false);
    const [questionsLoaded, setQuestionsLoaded] = useState(false);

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
                profile,
                scrollY: scrollYRef.current
            }));
        } catch (err) {
            // Ignore cache write errors (e.g., storage full).
        }
    }, [cacheKey, currentUser?.id, profile]);

    useEffect(() => {
        const handleScroll = () => {
            scrollYRef.current = window.scrollY;
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        setAvatarError(false);
        setCoverError(false);
    }, [profile?.avatar_url, profile?.cover_url]);

    const fetchProfile = useCallback(async () => {
        try {
            const data = await api.get(`/users/${id}`, token);
            setProfile(data);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [id, token]);

    useEffect(() => {
        const cached = readCache();
        if (cached) {
            setProfile(cached.profile || null);
            setError('');
            setLoading(false);
            requestAnimationFrame(() => {
                window.scrollTo(0, cached.scrollY || 0);
            });
            return;
        }

        setLoading(true);
        fetchProfile();
    }, [fetchProfile, readCache]);

    useEffect(() => {
        const save = () => {
            if (!loading && profile) {
                writeCache();
            }
        };
        save();
        return save;
    }, [loading, profile, writeCache]);

    useEffect(() => {
        const handleFocus = () => {
            if (loading) return;
            const cached = readCache();
            const lastUpdated = cached?.timestamp || lastUpdatedRef.current || 0;
            if (Date.now() - lastUpdated > cacheTtlMs) {
                setLoading(true);
                fetchProfile();
            }
        };
        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [cacheTtlMs, fetchProfile, loading, readCache]);

    const ownerId = profile?.id || Number(id) || 0;

    const mergeUnique = useCallback((current, next) => {
        const seen = new Set(current.map((item) => item.id));
        const merged = [...current];
        next.forEach((item) => {
            if (!seen.has(item.id)) {
                seen.add(item.id);
                merged.push(item);
            }
        });
        return merged;
    }, []);

    const fetchRaces = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (!ownerId) return;
        if (append) {
            setRacesLoadingMore(true);
        } else {
            setRacesLoading(true);
        }
        setRacesError('');

        try {
            const data = await api.get(`/posts?owner_id=${ownerId}&limit=${contentPageSize}&offset=${offsetValue}`, token);
            const nextItems = data || [];
            if (append) {
                setRaces((prev) => mergeUnique(prev, nextItems));
            } else {
                setRaces(nextItems);
            }
            setRacesOffset(offsetValue + nextItems.length);
            setRacesHasMore(nextItems.length === contentPageSize);
        } catch (err) {
            setRacesError(err.message);
        } finally {
            setRacesLoaded(true);
            if (append) {
                setRacesLoadingMore(false);
            } else {
                setRacesLoading(false);
            }
        }
    }, [contentPageSize, mergeUnique, ownerId, token]);

    const fetchBlogs = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (!ownerId) return;
        if (append) {
            setBlogsLoadingMore(true);
        } else {
            setBlogsLoading(true);
        }
        setBlogsError('');

        try {
            const data = await api.get(`/blogs?owner_id=${ownerId}&limit=${contentPageSize}&offset=${offsetValue}`, token);
            const nextItems = data || [];
            if (append) {
                setBlogs((prev) => mergeUnique(prev, nextItems));
            } else {
                setBlogs(nextItems);
            }
            setBlogsOffset(offsetValue + nextItems.length);
            setBlogsHasMore(nextItems.length === contentPageSize);
        } catch (err) {
            setBlogsError(err.message);
        } finally {
            setBlogsLoaded(true);
            if (append) {
                setBlogsLoadingMore(false);
            } else {
                setBlogsLoading(false);
            }
        }
    }, [contentPageSize, mergeUnique, ownerId, token]);

    const fetchCodeEntries = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (!ownerId) return;
        if (append) {
            setCodeLoadingMore(true);
        } else {
            setCodeLoading(true);
        }
        setCodeError('');

        try {
            const data = await api.get(`/code/entries?owner_id=${ownerId}&limit=${contentPageSize}&offset=${offsetValue}`, token);
            const nextItems = data || [];
            if (append) {
                setCodeEntries((prev) => mergeUnique(prev, nextItems));
            } else {
                setCodeEntries(nextItems);
            }
            setCodeOffset(offsetValue + nextItems.length);
            setCodeHasMore(nextItems.length === contentPageSize);
        } catch (err) {
            setCodeError(err.message);
        } finally {
            setCodeLoaded(true);
            if (append) {
                setCodeLoadingMore(false);
            } else {
                setCodeLoading(false);
            }
        }
    }, [contentPageSize, mergeUnique, ownerId, token]);

    const fetchQuestions = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (!ownerId) return;
        if (append) {
            setQuestionsLoadingMore(true);
        } else {
            setQuestionsLoading(true);
        }
        setQuestionsError('');

        try {
            const data = await api.get(`/code/questions?owner_id=${ownerId}&limit=${contentPageSize}&offset=${offsetValue}`, token);
            const nextItems = data || [];
            if (append) {
                setQuestions((prev) => mergeUnique(prev, nextItems));
            } else {
                setQuestions(nextItems);
            }
            setQuestionsOffset(offsetValue + nextItems.length);
            setQuestionsHasMore(nextItems.length === contentPageSize);
        } catch (err) {
            setQuestionsError(err.message);
        } finally {
            setQuestionsLoaded(true);
            if (append) {
                setQuestionsLoadingMore(false);
            } else {
                setQuestionsLoading(false);
            }
        }
    }, [contentPageSize, mergeUnique, ownerId, token]);

    useEffect(() => {
        if (!ownerId) return;
        setActiveTab('races');
        setRaces([]);
        setRacesOffset(0);
        setRacesHasMore(false);
        setRacesLoaded(false);
        setBlogs([]);
        setBlogsOffset(0);
        setBlogsHasMore(false);
        setBlogsLoaded(false);
        setCodeEntries([]);
        setCodeOffset(0);
        setCodeHasMore(false);
        setCodeLoaded(false);
        setQuestions([]);
        setQuestionsOffset(0);
        setQuestionsHasMore(false);
        setQuestionsLoaded(false);
    }, [ownerId]);

    useEffect(() => {
        if (activeTab === 'races' && !racesLoaded) {
            fetchRaces({ append: false, offsetValue: 0 });
        }
    }, [activeTab, fetchRaces, racesLoaded]);

    useEffect(() => {
        if (activeTab === 'blogs' && !blogsLoaded) {
            fetchBlogs({ append: false, offsetValue: 0 });
        }
    }, [activeTab, blogsLoaded, fetchBlogs]);

    useEffect(() => {
        if (activeTab === 'code' && !codeLoaded) {
            fetchCodeEntries({ append: false, offsetValue: 0 });
        }
    }, [activeTab, codeLoaded, fetchCodeEntries]);

    useEffect(() => {
        if (activeTab === 'qa' && !questionsLoaded) {
            fetchQuestions({ append: false, offsetValue: 0 });
        }
    }, [activeTab, fetchQuestions, questionsLoaded]);

    const handleFollowToggle = async () => {
        if (!profile || followLoading) return;
        try {
            setFollowLoading(true);
            if (profile.is_following) {
                await api.delete(`/users/${id}/follow`, token);
                setProfile((prev) => ({
                    ...prev,
                    is_following: false,
                    followers_count: Math.max(0, (prev.followers_count || 0) - 1)
                }));
                notify('Unfollowed.', { type: 'info' });
            } else {
                await api.post(`/users/${id}/follow`, {}, token);
                setProfile((prev) => ({
                    ...prev,
                    is_following: true,
                    followers_count: (prev.followers_count || 0) + 1
                }));
                notify('Following now.', { type: 'success' });
            }
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setFollowLoading(false);
        }
    };

    const handleToggleStar = async (postId) => {
        if (!token) {
            throw new Error('Please log in to star posts');
        }
        const result = await api.post(`/posts/${postId}/star`, {}, token);
        setRaces((prev) => prev.map((post) => (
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
        setRaces((prev) => prev.map((post) => (
            post.id === postId
                ? { ...post, saved: result.saved }
                : post
        )));
        return result;
    };

    const openFollowers = () => {
        setFollowModalTab('followers');
        setFollowModalOpen(true);
    };

    const openFollowing = () => {
        setFollowModalTab('following');
        setFollowModalOpen(true);
    };

    const socialLinks = [
        { label: 'Website', value: profile?.website_url },
        { label: 'Twitter', value: profile?.twitter_url },
        { label: 'GitHub', value: profile?.github_url },
        { label: 'LinkedIn', value: profile?.linkedin_url }
    ].filter((link) => link.value);

    const tabOptions = [
        { id: 'races', label: 'Races' },
        { id: 'blogs', label: 'Blogs' },
        { id: 'code', label: 'Code' },
        { id: 'qa', label: 'Q&A' }
    ];

    if (loading) {
        return (
            <Layout>
                <div className="card card--wide skeleton-card" style={{ maxWidth: '720px' }}>
                    <div className="skeleton skeleton-line skeleton-line--lg"></div>
                    <div className="skeleton skeleton-line"></div>
                    <div className="skeleton skeleton-line skeleton-line--sm"></div>
                </div>
            </Layout>
        );
    }

    if (error) {
        return (
            <Layout>
                <StatusCard
                    title="Couldn't load this profile"
                    message={error}
                    icon={AlertTriangle}
                    variant="error"
                />
            </Layout>
        );
    }
    if (!profile) {
        return (
            <Layout>
                <StatusCard
                    title="User not found"
                    message="This profile may have been removed."
                />
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="profile-grid">
                <div className="card card--wide animate-fade-in profile-overview">
                    <div className="profile-cover">
                        {profile.cover_url && !coverError ? (
                            <img
                                src={profile.cover_url}
                                alt="Cover"
                                onError={() => setCoverError(true)}
                            />
                        ) : (
                            <div className="profile-cover-overlay">
                                <span>Cover image</span>
                            </div>
                        )}
                    </div>
                    <div className="profile-main">
                        <div className="profile-avatar">
                            {profile.avatar_url && !avatarError ? (
                                <img
                                    src={profile.avatar_url}
                                    alt={profile.name}
                                    onError={() => setAvatarError(true)}
                                />
                            ) : (
                                <div className="profile-avatar-placeholder">
                                    {profile.name?.charAt(0).toUpperCase()}
                                </div>
                            )}
                        </div>
                        <div className="profile-meta">
                            <h3>{profile.name}</h3>
                            <p>{profile.email}</p>
                            <div className="profile-stats">
                                <button type="button" className="profile-stat-button" onClick={openFollowers}>
                                    <span className="profile-stat-value">{profile.followers_count || 0}</span>
                                    <span className="profile-stat-label">Followers</span>
                                </button>
                                <button type="button" className="profile-stat-button" onClick={openFollowing}>
                                    <span className="profile-stat-value">{profile.following_count || 0}</span>
                                    <span className="profile-stat-label">Following</span>
                                </button>
                            </div>
                        </div>
                        <div className="profile-actions">
                            <Button
                                type="button"
                                variant={profile.is_following ? 'secondary' : 'primary'}
                                size="sm"
                                disabled={followLoading}
                                onClick={handleFollowToggle}
                            >
                                {profile.is_following ? 'Following' : 'Follow'}
                            </Button>
                        </div>
                    </div>

                    <div className="profile-bio">
                        <h4>About</h4>
                        <p>{profile.bio || 'No bio added yet.'}</p>
                    </div>

                    <div className="profile-links">
                        <div className="profile-links-header">
                            <h4>Links</h4>
                        </div>
                        {profile.links?.length ? (
                            <div className="profile-links-grid">
                                {profile.links.map((link) => (
                                    <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" className="profile-link-pill">
                                        <span>{link.label}</span>
                                    </a>
                                ))}
                            </div>
                        ) : (
                            <div className="empty-state">
                                <p className="empty-state-text">No links added yet.</p>
                            </div>
                        )}
                    </div>

                    <div className="profile-links profile-social">
                        <div className="profile-links-header">
                            <h4>Social</h4>
                        </div>
                        {socialLinks.length ? (
                            <div className="profile-links-grid">
                                {socialLinks.map((link) => (
                                    <a key={link.label} href={link.value} target="_blank" rel="noopener noreferrer" className="profile-link-pill">
                                        <span>{link.label}</span>
                                    </a>
                                ))}
                            </div>
                        ) : (
                            <div className="empty-state">
                                <p className="empty-state-text">No social links yet.</p>
                            </div>
                        )}
                    </div>

                    <div className="profile-shared profile-creator-tabs">
                        <div className="profile-links-header">
                            <h4>Creator Library</h4>
                        </div>
                        <div className="creator-tabs" role="tablist" aria-label="Creator content">
                            {tabOptions.map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={activeTab === tab.id}
                                    aria-controls={`creator-tab-${tab.id}`}
                                    className={`creator-tab ${activeTab === tab.id ? 'active' : ''}`}
                                    onClick={() => setActiveTab(tab.id)}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                        <div className="creator-panel" role="tabpanel" id={`creator-tab-${activeTab}`}>
                            {activeTab === 'races' && (
                                <>
                                    {racesLoading ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">Loading races...</p>
                                        </div>
                                    ) : racesError ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">{racesError}</p>
                                        </div>
                                    ) : races.length === 0 ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">No races yet.</p>
                                        </div>
                                    ) : (
                                        <div className="creator-list">
                                            {races.map((race) => (
                                                <PostCard
                                                    key={race.id}
                                                    post={race}
                                                    onStarToggle={handleToggleStar}
                                                    onSaveToggle={handleToggleSave}
                                                />
                                            ))}
                                        </div>
                                    )}
                                    {racesHasMore && (
                                        <div className="creator-load-more">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => fetchRaces({ append: true, offsetValue: racesOffset })}
                                                disabled={racesLoadingMore}
                                            >
                                                {racesLoadingMore ? 'Loading...' : 'Load more'}
                                            </Button>
                                        </div>
                                    )}
                                </>
                            )}

                            {activeTab === 'blogs' && (
                                <>
                                    {blogsLoading ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">Loading blogs...</p>
                                        </div>
                                    ) : blogsError ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">{blogsError}</p>
                                        </div>
                                    ) : blogs.length === 0 ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">No blogs yet.</p>
                                        </div>
                                    ) : (
                                        <div className="blogs-grid home-blogs-grid">
                                            {blogs.map((blog) => (
                                                <BlogCard key={blog.id} blog={blog} />
                                            ))}
                                        </div>
                                    )}
                                    {blogsHasMore && (
                                        <div className="creator-load-more">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => fetchBlogs({ append: true, offsetValue: blogsOffset })}
                                                disabled={blogsLoadingMore}
                                            >
                                                {blogsLoadingMore ? 'Loading...' : 'Load more'}
                                            </Button>
                                        </div>
                                    )}
                                </>
                            )}

                            {activeTab === 'code' && (
                                <>
                                    {codeLoading ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">Loading code entries...</p>
                                        </div>
                                    ) : codeError ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">{codeError}</p>
                                        </div>
                                    ) : codeEntries.length === 0 ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">No code entries yet.</p>
                                        </div>
                                    ) : (
                                        <div className="code-grid">
                                            {codeEntries.map((entry) => (
                                                <CodeCard key={entry.id} entry={entry} />
                                            ))}
                                        </div>
                                    )}
                                    {codeHasMore && (
                                        <div className="creator-load-more">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => fetchCodeEntries({ append: true, offsetValue: codeOffset })}
                                                disabled={codeLoadingMore}
                                            >
                                                {codeLoadingMore ? 'Loading...' : 'Load more'}
                                            </Button>
                                        </div>
                                    )}
                                </>
                            )}

                            {activeTab === 'qa' && (
                                <>
                                    {questionsLoading ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">Loading questions...</p>
                                        </div>
                                    ) : questionsError ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">{questionsError}</p>
                                        </div>
                                    ) : questions.length === 0 ? (
                                        <div className="empty-state">
                                            <p className="empty-state-text">No questions yet.</p>
                                        </div>
                                    ) : (
                                        <div className="code-question-list">
                                            {questions.map((question) => (
                                                <Link key={question.id} to={`/code/questions/${question.id}`} className="code-question-card">
                                                    <div>
                                                        <h3>{question.title}</h3>
                                                        <p>{question.body_html.replace(/<[^>]*>/g, '').slice(0, 140)}</p>
                                                    </div>
                                                    <div className="code-question-meta">
                                                        <span>{question.answer_count || 0} answers</span>
                                                        <span>{question.owner_name || 'Unknown'}</span>
                                                    </div>
                                                    {question.tags && question.tags.length > 0 && (
                                                        <div className="code-card-tags">
                                                            {question.tags.map((tag) => (
                                                                <span key={`${question.id}-${tag}`} className="code-chip">{tag}</span>
                                                            ))}
                                                        </div>
                                                    )}
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                    {questionsHasMore && (
                                        <div className="creator-load-more">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => fetchQuestions({ append: true, offsetValue: questionsOffset })}
                                                disabled={questionsLoadingMore}
                                            >
                                                {questionsLoadingMore ? 'Loading...' : 'Load more'}
                                            </Button>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
            <FollowListModal
                isOpen={followModalOpen}
                onClose={() => setFollowModalOpen(false)}
                userId={profile?.id}
                initialTab={followModalTab}
                currentUserId={currentUser?.id}
                onFollowingCountChange={(delta) => {
                    setProfile((prev) => (
                        prev
                            ? { ...prev, following_count: Math.max(0, (prev.following_count || 0) + delta) }
                            : prev
                    ));
                }}
            />
        </Layout>
    );
};

export default UserProfilePage;
