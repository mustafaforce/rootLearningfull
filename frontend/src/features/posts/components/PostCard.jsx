import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

const PostCard = ({ post, onStarToggle }) => {
    const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
    const starCount = post.star_count ?? post.stars ?? 0;
    const [isStarred, setIsStarred] = useState(Boolean(post.starred));
    const [isStarring, setIsStarring] = useState(false);
    const [isCelebrating, setIsCelebrating] = useState(false);
    const celebrationTimer = useRef(null);

    useEffect(() => {
        setIsStarred(Boolean(post.starred));
    }, [post.starred]);

    useEffect(() => {
        return () => {
            if (celebrationTimer.current) {
                clearTimeout(celebrationTimer.current);
            }
        };
    }, []);

    const triggerCelebration = () => {
        if (celebrationTimer.current) {
            clearTimeout(celebrationTimer.current);
        }
        setIsCelebrating(true);
        celebrationTimer.current = setTimeout(() => {
            setIsCelebrating(false);
        }, 700);
    };

    const handleStarClick = async (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!onStarToggle || isStarring) return;

        try {
            setIsStarring(true);
            const result = await onStarToggle(post.id);
            if (result && typeof result.starred === 'boolean') {
                setIsStarred(result.starred);
                if (result.starred) {
                    triggerCelebration();
                }
            }
        } catch (err) {
            // Keep the UI stable if the request fails.
        } finally {
            setIsStarring(false);
        }
    };

    return (
        <div className="card post-card animate-fade-in" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <Link to={`/posts/${post.id}`}>
                {post.cover_url ? (
                    <img src={post.cover_url} alt={post.title} className="post-cover" />
                ) : (
                    <div className="post-cover-placeholder">
                        {post.title?.charAt(0)?.toUpperCase() || 'RL'}
                    </div>
                )}
            </Link>
            <div className="post-content" style={{ padding: '1.5rem' }}>
                <div className="post-meta">
                    <span className="post-date">{new Date(post.created_at).toLocaleDateString()}</span>
                </div>
                <div className="post-owner">
                    <Link to={`/users/${post.owner_user_id}`} className="post-owner-link" onClick={(event) => event.stopPropagation()}>
                        {post.owner_avatar_url ? (
                            <img src={post.owner_avatar_url} alt={post.owner_name} />
                        ) : (
                            <div className="post-owner-avatar-placeholder">
                                {post.owner_name?.charAt(0)?.toUpperCase() || 'U'}
                            </div>
                        )}
                        <span>{post.owner_name || 'Unknown'}</span>
                    </Link>
                </div>
                <Link to={`/posts/${post.id}`}>
                    <h3 className="post-title-link">{post.title}</h3>
                </Link>
                <p className="post-description">{post.description}</p>
                {post.source_url && (
                    <a
                        className="post-source-link"
                        href={post.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => event.stopPropagation()}
                    >
                        Visit source
                    </a>
                )}
                <div className="post-footer">
                    <button
                        type="button"
                        className={`post-stars ${isStarred ? 'is-starred' : ''} ${isCelebrating ? 'is-celebrating' : ''}`}
                        onClick={handleStarClick}
                        disabled={isStarring || !onStarToggle}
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
                    {currentUser?.id === post.owner_user_id && (
                        <Link to={`/posts/${post.id}/edit`} className="post-edit-link" onClick={(event) => event.stopPropagation()}>
                            Edit
                        </Link>
                    )}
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
