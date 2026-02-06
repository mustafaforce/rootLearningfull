import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '../../../lib/UserContext';

const PostCard = ({ post, onStarToggle, onSaveToggle }) => {
    const { user: currentUser } = useUser();
    const starCount = post.star_count ?? post.stars ?? 0;
    const episodeLabel = post.episode_count ? `${post.episode_count} episodes` : 'Episode count optional';
    const [isStarred, setIsStarred] = useState(Boolean(post.starred));
    const [isStarring, setIsStarring] = useState(false);
    const [isCelebrating, setIsCelebrating] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [coverError, setCoverError] = useState(false);
    const celebrationTimer = useRef(null);

    useEffect(() => {
        setIsStarred(Boolean(post.starred));
    }, [post.starred]);

    useEffect(() => {
        setCoverError(false);
    }, [post.cover_url]);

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

    const handleSaveClick = async (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!onSaveToggle || isSaving) return;

        try {
            setIsSaving(true);
            await onSaveToggle(post.id);
        } catch (err) {
            // Keep the UI stable if the request fails.
        } finally {
            setIsSaving(false);
        }
    };

    const formatDate = (value) => {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString();
    };

    return (
        <article className="post-card animate-fade-in">
            <Link to={`/posts/${post.id}`} className="post-card-media">
                {post.cover_url && !coverError ? (
                    <img
                        src={post.cover_url}
                        alt={post.title}
                        className="post-card-cover"
                        onError={() => setCoverError(true)}
                    />
                ) : (
                    <div className="post-card-cover-placeholder">
                        {post.title?.charAt(0)?.toUpperCase() || 'F'}
                    </div>
                )}
            </Link>
            <div className="post-card-body">
                <div className="post-card-header">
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
                    <span className="post-date">{formatDate(post.created_at)}</span>
                </div>

                <Link to={`/posts/${post.id}`} className="post-card-title">
                    {post.title}
                </Link>
                <p className="post-description">{post.description}</p>

                <div className="post-card-meta">
                    <span className="post-chip post-chip--brand">Race</span>
                    <span className="post-chip">{episodeLabel}</span>
                    {post.category && <span className="post-chip">{post.category}</span>}
                </div>

                <div className="post-card-actions">
                    <div className="post-card-primary-actions">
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
                        <button
                            type="button"
                            className={`post-save ${post.saved ? 'is-saved' : ''}`}
                            onClick={handleSaveClick}
                            disabled={isSaving || !onSaveToggle}
                            aria-label={post.saved ? 'Saved' : 'Save for later'}
                        >
                            {post.saved ? 'Saved' : 'Save'}
                        </button>
                    </div>
                    <div className="post-card-links">
                        {post.source_url && (
                            <a
                                className="post-source-link"
                                href={post.source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(event) => event.stopPropagation()}
                            >
                                Source
                            </a>
                        )}
                        {currentUser?.id === post.owner_user_id && (
                            <Link to={`/posts/${post.id}/edit`} className="post-edit-link" onClick={(event) => event.stopPropagation()}>
                                Edit
                            </Link>
                        )}
                        <Link to={`/posts/${post.id}`} className="view-link">
                            View
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                        </Link>
                    </div>
                </div>
            </div>
        </article>
    );
};

export default PostCard;
