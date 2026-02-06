import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import BlogCard from '../components/BlogCard';
import { api } from '../../../lib/api';
import { useUser } from '../../../lib/UserContext';

const BlogsPage = () => {
    const navigate = useNavigate();
    const { token } = useUser();
    const [blogs, setBlogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [query, setQuery] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const pageSize = 9;

    useEffect(() => {
        const handle = window.setTimeout(() => {
            setDebouncedQuery(query.trim());
        }, 300);
        return () => window.clearTimeout(handle);
    }, [query]);

    const mergeUnique = useCallback((current, next) => {
        const seen = new Set(current.map((blog) => blog.id));
        const merged = [...current];
        next.forEach((blog) => {
            if (!seen.has(blog.id)) {
                seen.add(blog.id);
                merged.push(blog);
            }
        });
        return merged;
    }, []);

    const fetchBlogs = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        setError('');

        try {
            const params = new URLSearchParams();
            params.set('limit', pageSize);
            params.set('offset', Math.max(0, offsetValue));
            if (debouncedQuery) {
                params.set('q', debouncedQuery);
            }
            const data = await api.get(`/blogs?${params.toString()}`, token);
            const nextBlogs = data || [];
            if (append) {
                setBlogs((prev) => mergeUnique(prev, nextBlogs));
            } else {
                setBlogs(nextBlogs);
            }
            setOffset(offsetValue + nextBlogs.length);
            setHasMore(nextBlogs.length === pageSize);
        } catch (err) {
            setError(err.message);
        } finally {
            if (append) {
                setLoadingMore(false);
            } else {
                setLoading(false);
            }
        }
    }, [debouncedQuery, mergeUnique, pageSize, token]);

    useEffect(() => {
        fetchBlogs({ append: false, offsetValue: 0 });
    }, [fetchBlogs]);

    const handleLoadMore = () => {
        if (!hasMore || loadingMore) return;
        fetchBlogs({ append: true, offsetValue: offset });
    };

    const hasQuery = Boolean(debouncedQuery);

    const emptyMessage = useMemo(() => {
        if (hasQuery) {
            return 'No blogs match your search.';
        }
        return 'No blogs published yet.';
    }, [hasQuery]);

    return (
        <Layout contentClassName="main-content--full">
            <div className="blogs-page">
                <section className="blogs-hero">
                    <div className="blogs-hero-content">
                        <span className="blogs-kicker">Long-form writing</span>
                        <h1>Community Blogs</h1>
                        <p>Share your thinking, document your learning, and read what others are building.</p>
                    </div>
                    <div className="blogs-hero-actions">
                        <Button type="button" onClick={() => navigate('/posts/new?type=blog')}>
                            Write Blog
                        </Button>
                    </div>
                </section>

                <div className="blogs-toolbar">
                    <div className="blogs-search">
                        <Input
                            name="query"
                            placeholder="Search blogs by title, content, or author"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                        />
                    </div>
                    <div className="blogs-toolbar-meta">
                        <span>{blogs.length} blogs</span>
                        <Link className="blogs-create-link" to="/posts/new?type=blog">Write a blog</Link>
                    </div>
                </div>

                {loading ? (
                    <div className="blogs-loading">Loading blogs...</div>
                ) : error ? (
                    <div className="blogs-error">{error}</div>
                ) : blogs.length === 0 ? (
                    <div className="blogs-empty">
                        <p>{emptyMessage}</p>
                        <Button type="button" variant="secondary" size="sm" onClick={() => navigate('/posts/new?type=blog')}>
                            Start the first blog
                        </Button>
                    </div>
                ) : (
                    <div className="blogs-grid">
                        {blogs.map((blog) => (
                            <BlogCard key={blog.id} blog={blog} />
                        ))}
                    </div>
                )}

                {hasMore && !loading && !error && (
                    <div className="blogs-load-more">
                        <Button type="button" variant="secondary" onClick={handleLoadMore} disabled={loadingMore}>
                            {loadingMore ? 'Loading...' : 'Load more blogs'}
                        </Button>
                    </div>
                )}
            </div>
        </Layout>
    );
};

export default BlogsPage;
