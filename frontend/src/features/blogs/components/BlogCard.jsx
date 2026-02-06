import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const BlogCard = ({ blog }) => {
    const [coverError, setCoverError] = useState(false);

    useEffect(() => {
        setCoverError(false);
    }, [blog?.cover_url]);

    const formatDate = (value) => {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString();
    };

    const excerptText = (blog.excerpt || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();

    return (
        <article className="blog-card animate-fade-in">
            <Link to={`/blogs/${blog.id}`} className="blog-card-media">
                {blog.cover_url && !coverError ? (
                    <img
                        src={blog.cover_url}
                        alt={blog.title}
                        className="blog-card-cover"
                        onError={() => setCoverError(true)}
                    />
                ) : (
                    <div className="blog-card-cover-placeholder">
                        {blog.title?.charAt(0)?.toUpperCase() || 'B'}
                    </div>
                )}
            </Link>
            <div className="blog-card-body">
                <div className="blog-card-meta">
                    <span className="blog-card-author">{blog.owner_name || 'Unknown'}</span>
                    <span className="blog-card-date">{formatDate(blog.created_at)}</span>
                </div>
                <Link to={`/blogs/${blog.id}`} className="blog-card-title">
                    {blog.title}
                </Link>
                <p className="blog-card-excerpt">{excerptText || 'Start reading this blog.'}</p>
                <div className="blog-card-footer">
                    <div className="blog-card-tags">
                        <span className="post-chip post-chip--brand">Blog</span>
                        <span className="blog-card-status">{blog.status === 'draft' ? 'Draft' : 'Published'}</span>
                    </div>
                    <Link to={`/blogs/${blog.id}`} className="blog-card-link">
                        Read
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                    </Link>
                </div>
            </div>
        </article>
    );
};

export default BlogCard;
