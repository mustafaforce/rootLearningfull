import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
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

    return (
        <Layout>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Discovery Feed</h1>
                    <p className="page-subtitle">Join an active learning race or start your own.</p>
                </div>
                <Link to="/posts/new">
                    <Button>+ New Race</Button>
                </Link>
            </div>

            {loading ? (
                <div className="grid grid-cols-3">
                    {[1, 2, 3].map(i => (
                        <div key={i} className="skeleton-card">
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
                <div className="grid grid-cols-3">
                    {posts.map(post => (
                        <PostCard key={post.id} post={post} onStarToggle={handleToggleStar} />
                    ))}
                </div>
            )}
        </Layout>
    );
};

export default HomePage;
