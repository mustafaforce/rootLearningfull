import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { AlertTriangle, ListVideo } from 'lucide-react';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import StatusCard from '../../../components/ui/StatusCard';
import { useUser } from '../../../lib/UserContext';

const PostDetailPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [post, setPost] = useState(null);
    const [episodes, setEpisodes] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [isOwner, setIsOwner] = useState(false);
    const [showAddEpisode, setShowAddEpisode] = useState(false);
    const [progress, setProgress] = useState(null);
    const [progressError, setProgressError] = useState('');
    const [progressLoading, setProgressLoading] = useState(true);
    const [statusByEpisode, setStatusByEpisode] = useState({});
    const [isStarring, setIsStarring] = useState(false);
    const [isCelebrating, setIsCelebrating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [coverError, setCoverError] = useState(false);
    const celebrationTimer = useRef(null);
    const { notify } = useToast();

    // New episode form
    const [newEpisode, setNewEpisode] = useState({
        title: '',
        episode_url: '',
        duration_seconds: 0
    });

    const { user: currentUser, token } = useUser();
    const currentUserId = currentUser?.id;

    useEffect(() => {
        const fetchData = async () => {
            try {
                const postData = await api.get(`/posts/${id}`, token);
                const episodesData = await api.get(`/posts/${id}/episodes`, token);
                const progressData = await api.get(`/posts/${id}/progress`, token);

                setPost(postData);
                setEpisodes(episodesData || []);
                setIsOwner(Boolean(currentUserId && postData.owner_user_id === currentUserId));
                setProgress(progressData);
                if (progressData?.me?.episode_statuses) {
                    setStatusByEpisode(progressData.me.episode_statuses);
                }
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
                setProgressLoading(false);
            }
        };

        fetchData();
    }, [id, currentUserId, token]);

    useEffect(() => {
        return () => {
            if (celebrationTimer.current) {
                clearTimeout(celebrationTimer.current);
            }
        };
    }, []);

    useEffect(() => {
        setCoverError(false);
    }, [post?.cover_url]);

    const triggerCelebration = () => {
        if (celebrationTimer.current) {
            clearTimeout(celebrationTimer.current);
        }
        setIsCelebrating(true);
        celebrationTimer.current = setTimeout(() => {
            setIsCelebrating(false);
        }, 700);
    };

    const refreshProgress = async () => {
        try {
            setProgressError('');
            setProgressLoading(true);
            const progressData = await api.get(`/posts/${id}/progress`, token);
            setProgress(progressData);
        } catch (err) {
            setProgressError(err.message);
        } finally {
            setProgressLoading(false);
        }
    };

    const handleJoinToggle = async () => {
        try {
            if (progress?.me?.joined) {
                await api.post(`/posts/${id}/leave`, {}, token);
                setStatusByEpisode({});
                notify('Left the race.', { type: 'info' });
            } else {
                await api.post(`/posts/${id}/join`, {}, token);
                notify('Joined the race!', { type: 'success' });
            }
            await refreshProgress();
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };

    const handleUpdateStatus = async (episodeId, status) => {
        try {
            await api.put(`/posts/${id}/episodes/${episodeId}/progress`, { status }, token);
            setStatusByEpisode((prev) => ({ ...prev, [episodeId]: status }));
            await refreshProgress();
            notify('Progress updated.', { type: 'success' });
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };

    const formatPercent = (value) => {
        if (!Number.isFinite(value)) return '0%';
        return `${Math.round(value)}%`;
    };

    const formatDate = (value) => {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString();
    };

    const formatFileSize = (size) => {
        if (!Number.isFinite(size) || size <= 0) return '0 B';
        const units = ['B', 'KB', 'MB', 'GB'];
        let idx = 0;
        let value = size;
        while (value >= 1024 && idx < units.length - 1) {
            value /= 1024;
            idx += 1;
        }
        return `${value.toFixed(value >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
    };

    const handleAddEpisode = async (e) => {
        e.preventDefault();
        try {
            // For bulk create on backend, we send an array of episodes
            // In a real app, we might add one at a time or edit the whole list
            const updatedEpisodes = [...episodes, { ...newEpisode, idx: episodes.length + 1 }];
            await api.post(`/posts/${id}/episodes`, { episodes: updatedEpisodes }, token);

            setEpisodes(updatedEpisodes);
            setNewEpisode({ title: '', episode_url: '', duration_seconds: 0 });
            setShowAddEpisode(false);
            notify('Episode added.', { type: 'success' });
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };

    const handleToggleStar = async () => {
        try {
            if (!token) {
                notify('Please log in to star posts', { type: 'error' });
                return;
            }
            if (isStarring) return;
            setIsStarring(true);
            const result = await api.post(`/posts/${id}/star`, {}, token);
            setPost((prev) => ({
                ...prev,
                star_count: result.star_count,
                starred: result.starred
            }));
            if (result.starred) {
                triggerCelebration();
            }
            notify(result.starred ? 'Star added.' : 'Star removed.', { type: 'success' });
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setIsStarring(false);
        }
    };

    const handleToggleSave = async () => {
        try {
            if (!token) {
                notify('Please log in to save races', { type: 'error' });
                return;
            }
            if (isSaving) return;
            setIsSaving(true);
            const result = await api.post(`/posts/${id}/save`, {}, token);
            setPost((prev) => ({
                ...prev,
                saved: result.saved
            }));
            notify(result.saved ? 'Saved for later.' : 'Removed from saved.', { type: 'success' });
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setIsSaving(false);
        }
    };

    if (loading) {
        return (
            <Layout>
                <div className="card card--wide skeleton-card" style={{ height: '260px' }}>
                    <div className="skeleton skeleton-line skeleton-line--lg"></div>
                    <div className="skeleton skeleton-line"></div>
                    <div className="skeleton skeleton-line skeleton-line--sm"></div>
                </div>
                <div style={{ marginTop: '2rem' }} className="grid grid-cols-2">
                    {[1, 2].map((i) => (
                        <div key={i} className="skeleton-card">
                            <div className="skeleton skeleton-line skeleton-line--lg"></div>
                            <div className="skeleton skeleton-line"></div>
                            <div className="skeleton skeleton-line skeleton-line--sm"></div>
                        </div>
                    ))}
                </div>
            </Layout>
        );
    }
    if (error) {
        return (
            <Layout>
                <StatusCard
                    title="Couldn't load this race"
                    message={error}
                    icon={AlertTriangle}
                    variant="error"
                />
            </Layout>
        );
    }
    if (!post) {
        return (
            <Layout>
                <StatusCard
                    title="Race not found"
                    message="It may have been removed or is unavailable."
                />
            </Layout>
        );
    }

    const starCount = post.star_count ?? post.stars ?? 0;
    const isStarred = Boolean(post.starred);
    const isSaved = Boolean(post.saved);
    const assets = post.assets || [];
    const episodeLabel = post.episode_count
        ? `${post.episode_count} episodes`
        : (episodes.length ? `${episodes.length} episodes` : 'Episode count optional');

    return (
        <Layout>
            <div className="post-detail-layout">
                <section className="post-detail-main">
                    <div className={`post-detail-hero animate-fade-in ${post.cover_url ? '' : 'no-cover'}`}>
                        {post.cover_url && (
                            <div className="post-detail-cover-card">
                                {!coverError ? (
                                    <img
                                        src={post.cover_url}
                                        alt={post.title}
                                        className="post-detail-cover"
                                        onError={() => setCoverError(true)}
                                    />
                                ) : (
                                    <div className="post-detail-cover-placeholder">
                                        {post.title?.charAt(0)?.toUpperCase() || 'R'}
                                    </div>
                                )}
                            </div>
                        )}
                        <div className="post-detail-content">
                            <div className="post-detail-author">
                                <Link to={`/users/${post.owner_user_id}`} className="post-owner-link">
                                    {post.owner_avatar_url ? (
                                        <img src={post.owner_avatar_url} alt={post.owner_name} />
                                    ) : (
                                        <div className="post-owner-avatar-placeholder">
                                            {post.owner_name?.charAt(0)?.toUpperCase() || 'U'}
                                        </div>
                                    )}
                                    <span>{post.owner_name || 'Unknown'}</span>
                                </Link>
                                <span className="post-date">{formatDate(post.created_at)}</span>
                            </div>

                            <h1 className="post-detail-title">{post.title}</h1>
                            <p className="post-detail-description">{post.description}</p>

                            <div className="post-detail-meta">
                                <span className="post-chip">{episodeLabel}</span>
                                {post.category && <span className="post-chip post-chip--brand">{post.category}</span>}
                                {post.source_url && (
                                    <a href={post.source_url} target="_blank" rel="noopener noreferrer" className="post-source-link">
                                        Source
                                    </a>
                                )}
                            </div>

                            <div className="post-detail-actions">
                                <Button onClick={handleJoinToggle}>
                                    {progress?.me?.joined ? 'Leave Race' : 'Join Race'}
                                </Button>
                                <button
                                    type="button"
                                    className={`post-stars ${isStarred ? 'is-starred' : ''} ${isCelebrating ? 'is-celebrating' : ''}`}
                                    onClick={handleToggleStar}
                                    disabled={isStarring}
                                    aria-label={`${starCount} stars`}
                                >
                                    <span className="star-icon" aria-hidden="true">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                            <path d="M12 2l2.83 6.63 7.17.62-5.45 4.72 1.63 7.03L12 17.77 5.82 21l1.63-7.03L2 9.25l7.17-.62L12 2z" />
                                        </svg>
                                    </span>
                                    <span className="star-label">{isStarred ? 'Starred' : 'Star it'}</span>
                                    <span className="star-count">{starCount}</span>
                                    <span className="confetti-burst" aria-hidden="true"></span>
                                </button>
                                <button
                                    type="button"
                                    className={`post-save ${isSaved ? 'is-saved' : ''}`}
                                    onClick={handleToggleSave}
                                    disabled={isSaving}
                                    aria-label={isSaved ? 'Saved' : 'Save for later'}
                                >
                                    {isSaved ? 'Saved' : 'Save'}
                                </button>
                                {isOwner && (
                                    <Button variant="secondary" onClick={() => navigate(`/posts/${id}/edit`)}>
                                        Edit Race
                                    </Button>
                                )}
                                {isOwner && (
                                    <Button variant="secondary" onClick={() => setShowAddEpisode(!showAddEpisode)}>
                                        {showAddEpisode ? 'Cancel' : 'Add Episode'}
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="post-detail-section animate-fade-in">
                        <div className="post-detail-section-header">
                            <h2 className="post-detail-section-title">Resources</h2>
                        </div>
                        {assets.length ? (
                            <div className="asset-grid">
                                {assets.map((asset) => (
                                    <a
                                        key={asset.id || asset.file_url}
                                        href={asset.file_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="asset-card"
                                    >
                                        <span className="asset-name">{asset.file_name}</span>
                                        <span className="asset-meta">{formatFileSize(asset.size_bytes)}</span>
                                    </a>
                                ))}
                            </div>
                        ) : (
                            <p className="feed-muted">No resources uploaded yet.</p>
                        )}
                    </div>

                    <div className="post-detail-section animate-fade-in">
                        <div className="post-detail-section-header">
                            <h2 className="post-detail-section-title">Episodes ({episodes.length})</h2>
                        </div>

                        {showAddEpisode && (
                            <div className="card card--wide card--soft">
                                <form onSubmit={handleAddEpisode} className="post-episode-form">
                                    <Input
                                        label="Title"
                                        placeholder="Episode Title"
                                        value={newEpisode.title}
                                        onChange={e => setNewEpisode({ ...newEpisode, title: e.target.value })}
                                        style={{ marginBottom: 0 }}
                                        required
                                    />
                                    <Input
                                        label="URL"
                                        placeholder="Episode URL"
                                        value={newEpisode.episode_url}
                                        onChange={e => setNewEpisode({ ...newEpisode, episode_url: e.target.value })}
                                        style={{ marginBottom: 0 }}
                                    />
                                    <div className="form-group" style={{ marginBottom: 0 }}>
                                        <label className="label">&nbsp;</label>
                                        <Button type="submit" className="post-episode-submit">
                                            Save
                                        </Button>
                                    </div>
                                </form>
                            </div>
                        )}

                        <div className="episodes-list">
                            {episodes.length === 0 ? (
                                <div className="empty-state">
                                    <ListVideo className="empty-state-icon" />
                                    <h3 className="empty-state-title">No episodes yet</h3>
                                    <p className="empty-state-text">Add the first episode to kick things off.</p>
                                </div>
                            ) : (
                                episodes.map((ep) => (
                                    <div key={ep.id} className="episode-item">
                                        <div className="episode-idx">{ep.idx}</div>
                                        <div className="episode-info">
                                            <Link to={`/posts/${id}/episodes/${ep.id}`} className="episode-title-link">
                                                <h4 className="episode-title">{ep.title}</h4>
                                            </Link>
                                            {ep.episode_url && (
                                                <Link to={`/posts/${id}/episodes/${ep.id}`} className="episode-link">
                                                    Discuss & Watch
                                                </Link>
                                            )}
                                        </div>
                                        <div className="episode-status-toggle">
                                            <div className="status-buttons">
                                                <button
                                                    className={`status-btn ${statusByEpisode[ep.id] === 'in_progress' ? 'active' : ''}`}
                                                    onClick={() => handleUpdateStatus(ep.id, 'in_progress')}
                                                    disabled={!progress?.me?.joined}
                                                >
                                                    In Progress
                                                </button>
                                                <button
                                                    className={`status-btn ${statusByEpisode[ep.id] === 'done' ? 'active' : ''}`}
                                                    onClick={() => handleUpdateStatus(ep.id, 'done')}
                                                    disabled={!progress?.me?.joined}
                                                >
                                                    Done
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </section>

                <aside className="post-detail-sidebar">
                    <div className="progress-card">
                        <div className="progress-card-header">
                            <h3>Your Progress</h3>
                            <span className={`progress-pill ${progress?.me?.joined ? 'joined' : 'not-joined'}`}>
                                {progress?.me?.joined ? 'Joined' : 'Not joined'}
                            </span>
                        </div>
                        {progressLoading ? (
                            <div className="progress-loading">Loading progress...</div>
                        ) : progressError ? (
                            <div className="progress-error">{progressError}</div>
                        ) : (
                            <>
                                <div className="progress-stat-row">
                                    <div>
                                        <div className="progress-stat-label">Completed</div>
                                        <div className="progress-stat-value">{progress?.me?.completed || 0}</div>
                                    </div>
                                    <div>
                                        <div className="progress-stat-label">In Progress</div>
                                        <div className="progress-stat-value">{progress?.me?.in_progress || 0}</div>
                                    </div>
                                    <div>
                                        <div className="progress-stat-label">Not Started</div>
                                        <div className="progress-stat-value">{progress?.me?.not_started || 0}</div>
                                    </div>
                                </div>
                                <div className="progress-bar">
                                    <div
                                        className="progress-bar-fill"
                                        style={{ width: formatPercent(progress?.me?.percent || 0) }}
                                    />
                                </div>
                                <div className="progress-percent">{formatPercent(progress?.me?.percent || 0)}</div>
                            </>
                        )}
                    </div>

                    <div className="progress-card">
                        <div className="progress-card-header">
                            <h3>Leaderboard</h3>
                            <span className="progress-total">
                                {progress?.total_episodes || 0} episodes
                            </span>
                        </div>
                        {progressLoading ? (
                            <div className="progress-loading">Loading participants...</div>
                        ) : progressError ? (
                            <div className="progress-error">{progressError}</div>
                        ) : progress?.participants?.length ? (
                            <div className="leaderboard-list">
                                {progress.participants.map((p, index) => (
                                    <div key={p.user_id} className="leaderboard-item">
                                        <div className="leaderboard-rank">#{index + 1}</div>
                                        <div className="leaderboard-name">{p.name}</div>
                                        <div className="leaderboard-progress">
                                            {p.completed}/{p.total_episodes} • {formatPercent(p.percent)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="progress-empty">No participants yet.</div>
                        )}
                    </div>
                </aside>
            </div>
        </Layout >
    );
};

export default PostDetailPage;
