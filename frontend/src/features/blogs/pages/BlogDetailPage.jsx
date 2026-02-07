import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const reactionOptions = [
    { id: 'helpful', label: 'Helpful' },
    { id: 'inspiring', label: 'Inspiring' },
    { id: 'tried_it', label: 'Tried it' }
];

const BlogDetailPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user: currentUser, token } = useUser();
    const { notify } = useToast();
    const [blog, setBlog] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [coverError, setCoverError] = useState(false);
    const [reacting, setReacting] = useState('');

    useEffect(() => {
        const fetchBlog = async () => {
            setLoading(true);
            setError('');
            try {
                const data = await api.get(`/blogs/${id}`, token);
                setBlog(data);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchBlog();
    }, [id, token]);

    useEffect(() => {
        setCoverError(false);
    }, [blog?.cover_url]);

    const formatDate = (value) => {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString();
    };

    const handleDelete = async () => {
        if (!blog) return;
        const confirmed = window.confirm('Delete this blog? This cannot be undone.');
        if (!confirmed) return;
        try {
            await api.delete(`/blogs/${blog.id}`, token);
            notify('Blog deleted.', { type: 'info' });
            navigate('/blogs');
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };

    const handleReaction = async (reactionType) => {
        if (!blog || reacting) return;
        setReacting(reactionType);
        try {
            const result = await api.post(`/blogs/${blog.id}/reactions`, { type: reactionType }, token);
            setBlog((prev) => (prev
                ? { ...prev, reactions: result?.reactions || prev.reactions, user_reaction: result?.user_reaction || '' }
                : prev
            ));
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setReacting('');
        }
    };

    if (loading) {
        return (
            <Layout contentClassName="main-content--full">
                <div className="card card--wide skeleton-card">
                    <div className="skeleton skeleton-line skeleton-line--lg"></div>
                    <div className="skeleton skeleton-line"></div>
                    <div className="skeleton skeleton-line skeleton-line--sm"></div>
                </div>
            </Layout>
        );
    }

    if (error) {
        return (
            <Layout contentClassName="main-content--full">
                <div className="blogs-error">{error}</div>
            </Layout>
        );
    }

    if (!blog) {
        return (
            <Layout contentClassName="main-content--full">
                <div className="blogs-error">Blog not found.</div>
            </Layout>
        );
    }

    const isOwner = currentUser?.id === blog.owner_user_id;
    const reactions = blog.reactions || { helpful: 0, inspiring: 0, tried_it: 0 };

    return (
        <Layout contentClassName="main-content--full">
            <div className="blog-detail-page">
                <div className="blog-detail-nav">
                    <Button type="button" variant="ghost" onClick={() => navigate('/blogs')}>
                        Back to blogs
                    </Button>
                    {isOwner && (
                        <div className="blog-detail-actions">
                            <Button type="button" variant="secondary" onClick={() => navigate(`/blogs/${blog.id}/edit`)}>
                                Edit blog
                            </Button>
                            <Button type="button" variant="ghost" onClick={handleDelete}>
                                Delete
                            </Button>
                        </div>
                    )}
                </div>

                <section className="blog-detail-hero">
                    <div className="blog-detail-media">
                        {blog.cover_url && !coverError ? (
                            <img src={blog.cover_url} alt={blog.title} onError={() => setCoverError(true)} />
                        ) : (
                            <div className="blog-detail-cover-placeholder">
                                {blog.title?.charAt(0)?.toUpperCase() || 'B'}
                            </div>
                        )}
                    </div>
                    <div className="blog-detail-header">
                        <span className="blog-detail-kicker">Published blog</span>
                        <h1>{blog.title}</h1>
                        <div className="blog-detail-meta">
                            <span>{blog.owner_name || 'Unknown'}</span>
                            <span>{formatDate(blog.created_at)}</span>
                        </div>
                        <div className="reaction-bar blog-reaction-bar">
                            {reactionOptions.map((option) => (
                                <button
                                    key={option.id}
                                    type="button"
                                    className={`reaction-chip${blog.user_reaction === option.id ? ' is-active' : ''}`}
                                    onClick={() => handleReaction(option.id)}
                                    disabled={reacting === option.id}
                                >
                                    {option.label}
                                    <span className="reaction-chip-count">{reactions[option.id]}</span>
                                </button>
                            ))}
                        </div>
                        {blog.links && blog.links.length > 0 && (
                            <div className="blog-detail-links">
                                {blog.links.map((link) => (
                                    <a key={link.id || link.url} href={link.url} target="_blank" rel="noopener noreferrer">
                                        {link.label}
                                    </a>
                                ))}
                            </div>
                        )}
                    </div>
                </section>

                <div className="blog-detail-body">
                    <article className="blog-content" dangerouslySetInnerHTML={{ __html: blog.content }} />
                    <aside className="blog-detail-sidebar">
                        <div className="blog-detail-card">
                            <h3>About the author</h3>
                            <p>{blog.owner_name || 'Unknown author'} shared this long-form story with the community.</p>
                            <Link to={`/users/${blog.owner_user_id}`} className="blog-author-link">
                                View profile
                            </Link>
                        </div>
                        {blog.links && blog.links.length > 0 && (
                            <div className="blog-detail-card">
                                <h3>Resources</h3>
                                <ul>
                                    {blog.links.map((link) => (
                                        <li key={`side-${link.id || link.url}`}>
                                            <a href={link.url} target="_blank" rel="noopener noreferrer">
                                                {link.label}
                                            </a>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </aside>
                </div>
            </div>
        </Layout>
    );
};

export default BlogDetailPage;
