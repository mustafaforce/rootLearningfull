import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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

    // New episode form
    const [newEpisode, setNewEpisode] = useState({
        title: '',
        episode_url: '',
        duration_seconds: 0
    });

    const currentUser = JSON.parse(localStorage.getItem('user'));

    useEffect(() => {
        const fetchData = async () => {
            try {
                const token = localStorage.getItem('token');
                const postData = await api.get(`/posts/${id}`, token);
                const episodesData = await api.get(`/posts/${id}/episodes`, token);

                setPost(postData);
                setEpisodes(episodesData || []);
                setIsOwner(postData.owner_user_id === currentUser.id);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id, currentUser.id]);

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

    if (loading) return <Layout><div className="animate-pulse">Loading...</div></Layout>;
    if (error) return <Layout><div className="error">{error}</div></Layout>;
    if (!post) return <Layout><div>Post not found</div></Layout>;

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

                    <div className="post-detail-actions" style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
                        <Button>Join Race</Button>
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

            <div className="episodes-section animate-fade-in" style={{ marginTop: '4rem' }}>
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
                                    <h4 className="episode-title">{ep.title}</h4>
                                    {ep.episode_url && (
                                        <a href={ep.episode_url} target="_blank" rel="noopener noreferrer" className="episode-link">
                                            Watch Episode
                                        </a>
                                    )}
                                </div>
                                <div className="episode-status-toggle">
                                    <button className="mark-done-btn">Mark Done</button>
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
