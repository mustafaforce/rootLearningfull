import React from 'react';
import { Link } from 'react-router-dom';

const PostCard = ({ post }) => {
    return (
        <div className="card post-card animate-fade-in" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <Link to={`/posts/${post.id}`}>
                {post.cover_url ? (
                    <img src={post.cover_url} alt={post.title} className="post-cover" />
                ) : (
                    <div className="post-cover-placeholder">
                        {post.source_type?.toUpperCase()}
                    </div>
                )}
            </Link>
            <div className="post-content" style={{ padding: '1.5rem' }}>
                <div className="post-meta">
                    <span className={`post-badge ${post.source_type}`}>{post.source_type}</span>
                    <span className="post-date">{new Date(post.created_at).toLocaleDateString()}</span>
                </div>
                <Link to={`/posts/${post.id}`}>
                    <h3 className="post-title-link">{post.title}</h3>
                </Link>
                <p className="post-description">{post.description}</p>
                <div className="post-footer">
                    <Link to={`/posts/${post.id}`} className="view-link">
                        View Race
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default PostCard;
