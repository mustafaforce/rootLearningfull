import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import PostCard from '../../posts/components/PostCard';
import { api } from '../../../lib/api';

const HomePage = () => {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchPosts = async () => {
            try {
                const token = localStorage.getItem('token');
                const data = await api.get('/posts', token);
                setPosts(data || []);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchPosts();
    }, []);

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

    const stats = useMemo(() => {
        const totalStars = posts.reduce((sum, post) => sum + (post.star_count ?? post.stars ?? 0), 0);
        const categoryCounts = posts.reduce((acc, post) => {
            if (!post.category) return acc;
            acc[post.category] = (acc[post.category] || 0) + 1;
            return acc;
        }, {});
        const topCategories = Object.entries(categoryCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 4);
        return {
            totalStars,
            categoriesCount: Object.keys(categoryCounts).length,
            topCategories,
            recentPosts: orderedPosts.slice(0, 3)
        };
    }, [orderedPosts, posts]);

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
                        <div className="feed-list">
                            {orderedPosts.map(post => (
                                <PostCard key={post.id} post={post} onStarToggle={handleToggleStar} />
                            ))}
                        </div>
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
                                {stats.topCategories.map(([category, count]) => (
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
