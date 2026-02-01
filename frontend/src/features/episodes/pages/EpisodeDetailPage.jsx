import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import { api } from '../../../lib/api';
import CommentThread from '../../comments/components/CommentThread';
import { useToast } from '../../../components/ui/ToastProvider';
import StatusCard from '../../../components/ui/StatusCard';
import { AlertTriangle } from 'lucide-react';

const EpisodeDetailPage = () => {
    const { postId, episodeId } = useParams();
    const navigate = useNavigate();
    const [episode, setEpisode] = useState(null);
    const [post, setPost] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [status, setStatus] = useState('');
    const { notify } = useToast();

    useEffect(() => {
        const fetchData = async () => {
            try {
                const token = localStorage.getItem('token');
                const postData = await api.get(`/posts/${postId}`, token);
                const episodesData = await api.get(`/posts/${postId}/episodes`, token);
                const progressData = await api.get(`/posts/${postId}/progress`, token);

                const ep = episodesData.find(e => e.id === parseInt(episodeId));
                if (!ep) throw new Error('Episode not found');

                setPost(postData);
                setEpisode(ep);

                // Find status for this episode
                const epStatus = progressData?.me?.episode_statuses?.[episodeId] || 'not_started';
                setStatus(epStatus);

            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [postId, episodeId]);

    const handleUpdateStatus = async (newStatus) => {
        try {
            const token = localStorage.getItem('token');
            await api.put(`/posts/${postId}/episodes/${episodeId}/progress`, { status: newStatus }, token);
            setStatus(newStatus);
            notify('Progress updated.', { type: 'success' });
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };

    if (loading) {
        return (
            <Layout>
                <div className="card card--wide skeleton-card" style={{ height: '220px' }}>
                    <div className="skeleton skeleton-line skeleton-line--lg"></div>
                    <div className="skeleton skeleton-line"></div>
                    <div className="skeleton skeleton-line skeleton-line--sm"></div>
                </div>
                <div className="card card--wide skeleton-card" style={{ marginTop: '2rem', height: '180px' }}>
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
                    title="Couldn't load this episode"
                    message={error}
                    icon={AlertTriangle}
                    variant="error"
                />
            </Layout>
        );
    }
    if (!episode) {
        return (
            <Layout>
                <StatusCard
                    title="Episode not found"
                    message="It may have been removed or is unavailable."
                />
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="episode-detail-container animate-fade-in">
                <div className="breadcrumb" style={{ marginBottom: '1.5rem', display: 'flex', gap: '0.5rem', fontSize: '0.9rem' }}>
                    <Link to="/" style={{ color: 'var(--muted-foreground)' }}>Home</Link>
                    <span style={{ color: 'var(--muted-foreground)' }}>/</span>
                    <Link to={`/posts/${postId}`} style={{ color: 'var(--muted-foreground)' }}>{post?.title}</Link>
                    <span style={{ color: 'var(--muted-foreground)' }}>/</span>
                    <span>Episode {episode.idx}</span>
                </div>

                <div className="episode-header" style={{ marginBottom: '2rem' }}>
                    <h1 className="page-title">{episode.title}</h1>
                    <p style={{ color: 'var(--muted-foreground)', marginTop: '0.5rem' }}>
                        Part of <Link to={`/posts/${postId}`} style={{ color: 'var(--primary)', fontWeight: 600 }}>{post?.title}</Link>
                    </p>
                </div>

                <div className="episode-content-card card" style={{ padding: '2rem', marginBottom: '2.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '2rem' }}>
                        <div style={{ flex: '1', minWidth: '300px' }}>
                            <h3 style={{ marginBottom: '1rem' }}>Resource</h3>
                            {episode.episode_url ? (
                                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                                    <a href={episode.episode_url} target="_blank" rel="noopener noreferrer">
                                        <Button>Watch Episode</Button>
                                    </a>
                                    <span style={{ fontSize: '0.9rem', color: 'var(--muted-foreground)' }}>
                                        Link: {(() => {
                                            try {
                                                return new URL(episode.episode_url).hostname;
                                            } catch (e) {
                                                return episode.episode_url;
                                            }
                                        })()}
                                    </span>
                                </div>
                            ) : (
                                <p style={{ color: 'var(--muted-foreground)' }}>No URL provided for this episode.</p>
                            )}
                        </div>

                        <div style={{ minWidth: '200px' }}>
                            <h3 style={{ marginBottom: '1rem' }}>Your Status</h3>
                            <div className="status-buttons" style={{ display: 'flex', gap: '0.5rem' }}>
                                <button
                                    className={`status-btn ${status === 'in_progress' ? 'active' : ''}`}
                                    onClick={() => handleUpdateStatus('in_progress')}
                                    style={{ padding: '0.5rem 1rem', borderRadius: 'var(--radius)', border: '1px solid var(--border)', background: status === 'in_progress' ? 'var(--primary)' : 'var(--background)', color: status === 'in_progress' ? 'white' : 'inherit', cursor: 'pointer' }}
                                >
                                    In Progress
                                </button>
                                <button
                                    className={`status-btn ${status === 'done' ? 'active' : ''}`}
                                    onClick={() => handleUpdateStatus('done')}
                                    style={{ padding: '0.5rem 1rem', borderRadius: 'var(--radius)', border: '1px solid var(--border)', background: status === 'done' ? 'var(--primary)' : 'var(--background)', color: status === 'done' ? 'white' : 'inherit', cursor: 'pointer' }}
                                >
                                    Done
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <CommentThread postId={postId} episodeId={episodeId} />
            </div>
        </Layout>
    );
};

export default EpisodeDetailPage;
