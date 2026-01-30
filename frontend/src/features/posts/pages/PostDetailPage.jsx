import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { api } from '../../../lib/api';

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

    // New episode form
    const [newEpisode, setNewEpisode] = useState({
        title: '',
        episode_url: '',
        duration_seconds: 0
    });

    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');

    useEffect(() => {
        const fetchData = async () => {
            try {
                const token = localStorage.getItem('token');
                const postData = await api.get(`/posts/${id}`, token);
                const episodesData = await api.get(`/posts/${id}/episodes`, token);
                const progressData = await api.get(`/posts/${id}/progress`, token);

                setPost(postData);
                setEpisodes(episodesData || []);
                setIsOwner(postData.owner_user_id === currentUser.id);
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
    }, [id, currentUser.id]);

    const refreshProgress = async () => {
        try {
            setProgressError('');
            setProgressLoading(true);
            const token = localStorage.getItem('token');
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
            const token = localStorage.getItem('token');
            if (progress?.me?.joined) {
                await api.post(`/posts/${id}/leave`, {}, token);
                setStatusByEpisode({});
            } else {
                await api.post(`/posts/${id}/join`, {}, token);
            }
            await refreshProgress();
        } catch (err) {
            alert(err.message);
        }
    };

    const handleUpdateStatus = async (episodeId, status) => {
        try {
            const token = localStorage.getItem('token');
            await api.put(`/posts/${id}/episodes/${episodeId}/progress`, { status }, token);
            setStatusByEpisode((prev) => ({ ...prev, [episodeId]: status }));
            await refreshProgress();
        } catch (err) {
            alert(err.message);
        }
    };

    const formatPercent = (value) => {
        if (!Number.isFinite(value)) return '0%';
        return `${Math.round(value)}%`;
    };

    const handleAddEpisode = async (e) => {
        e.preventDefault();
        try {
            const token = localStorage.getItem('token');
            // For bulk create on backend, we send an array of episodes
            // In a real app, we might add one at a time or edit the whole list
            const updatedEpisodes = [...episodes, { ...newEpisode, idx: episodes.length + 1 }];
            await api.post(`/posts/${id}/episodes`, { episodes: updatedEpisodes }, token);

            setEpisodes(updatedEpisodes);
            setNewEpisode({ title: '', episode_url: '', duration_seconds: 0 });
            setShowAddEpisode(false);
        } catch (err) {
            alert(err.message);
        }
    };

    const handleToggleStar = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) {
                alert('Please log in to star posts');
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
        } catch (err) {
            alert(err.message);
        } finally {
            setIsStarring(false);
        }
    };

    if (loading) return <Layout><div className="animate-pulse">Loading...</div></Layout>;
    if (error) return <Layout><div className="error">{error}</div></Layout>;
    if (!post) return <Layout><div>Post not found</div></Layout>;

    const starCount = post.star_count ?? post.stars ?? 0;
    const isStarred = Boolean(post.starred);

    return (
        <Layout>
            <div className="post-detail-header animate-fade-in">
                <div className="post-detail-main">
                    <div className="post-badge-row">
                        <span className={`post-badge ${post.source_type}`}>{post.source_type}</span>
                        <span className="post-visibility-badge">{post.visibility}</span>
                    </div>
                    <h1 className="page-title" style={{ marginTop: '0.5rem' }}>{post.title}</h1>
                    <p className="post-detail-description">{post.description}</p>

                    <div className="post-detail-actions" style={{ marginTop: '2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                        <Button onClick={handleJoinToggle}>
                            {progress?.me?.joined ? 'Leave Race' : 'Join Race'}
                        </Button>
                        <button
                            type="button"
                            className={`post-stars ${isStarred ? 'is-starred' : ''}`}
                            onClick={handleToggleStar}
                            disabled={isStarring}
                            aria-label={`${starCount} stars`}
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                <path d="M12 2l2.83 6.63 7.17.62-5.45 4.72 1.63 7.03L12 17.77 5.82 21l1.63-7.03L2 9.25l7.17-.62L12 2z" />
                            </svg>
                            <span>{starCount}</span>
                        </button>
                        {isOwner && (
                            <Button variant="secondary" onClick={() => setShowAddEpisode(!showAddEpisode)}>
                                {showAddEpisode ? 'Cancel' : 'Add Episode'}
                            </Button>
                        )}
                        {post.source_url && (
                            <a href={post.source_url} target="_blank" rel="noopener noreferrer">
                                <Button variant="secondary">View Source</Button>
                            </a>
                        )}
                    </div>
                </div>

                {post.cover_url && (
                    <div className="post-detail-cover-container">
                        <img src={post.cover_url} alt={post.title} className="post-detail-cover" />
                    </div>
                )}
            </div>

            <div className="progress-section animate-fade-in" style={{ marginTop: '2.5rem' }}>
                <div className="progress-grid">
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
                </div>
            </div>

            <div className="episodes-section animate-fade-in" style={{ marginTop: '2.5rem' }}>
                <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                    <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Episodes ({episodes.length})</h2>
                </div>

                {showAddEpisode && (
                    <div className="card" style={{ maxWidth: 'none', marginBottom: '2rem', background: '#f8fafc' }}>
                        <form onSubmit={handleAddEpisode} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: '1rem', alignItems: 'flex-start' }}>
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
                                <Button type="submit" style={{ width: 'auto', paddingLeft: '2rem', paddingRight: '2rem' }}>
                                    Save
                                </Button>
                            </div>
                        </form>
                    </div>
                )}

                <div className="episodes-list">
                    {episodes.length === 0 ? (
                        <div className="empty-state" style={{ textAlign: 'center', padding: '3rem', border: '2px dashed var(--border)', borderRadius: 'var(--radius)' }}>
                            <p style={{ color: 'var(--muted-foreground)' }}>No episodes added yet.</p>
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
        </Layout >
    );
};

export default PostDetailPage;
