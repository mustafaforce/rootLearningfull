import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../../../components/ui/Button';
import { api } from '../../../lib/api';

const FollowListModal = ({
    isOpen,
    onClose,
    userId,
    initialTab = 'followers',
    currentUserId,
    onFollowingCountChange
}) => {
    const [activeTab, setActiveTab] = useState(initialTab);
    const [items, setItems] = useState([]);
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState('');
    const [actionId, setActionId] = useState(null);
    const limit = 12;

    const isSelf = useMemo(() => Boolean(userId && currentUserId && userId === currentUserId), [currentUserId, userId]);

    useEffect(() => {
        if (isOpen) {
            setActiveTab(initialTab);
        }
    }, [initialTab, isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKey = (event) => {
            if (event.key === 'Escape') {
                onClose?.();
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [isOpen, onClose]);

    const endpoint = activeTab === 'following' ? 'following' : 'followers';

    const fetchUsers = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (!userId) return;
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        setError('');

        try {
            const token = localStorage.getItem('token');
            const params = new URLSearchParams();
            params.set('limit', String(limit));
            params.set('offset', String(offsetValue));
            const data = await api.get(`/users/${userId}/${endpoint}?${params.toString()}`, token);
            const nextItems = Array.isArray(data) ? data : [];
            if (append) {
                setItems((prev) => [...prev, ...nextItems]);
            } else {
                setItems(nextItems);
            }
            setOffset(offsetValue + nextItems.length);
            setHasMore(nextItems.length === limit);
        } catch (err) {
            setError(err.message);
        } finally {
            if (append) {
                setLoadingMore(false);
            } else {
                setLoading(false);
            }
        }
    }, [endpoint, limit, userId]);

    useEffect(() => {
        if (!isOpen || !userId) return;
        setItems([]);
        setOffset(0);
        setHasMore(false);
        fetchUsers({ append: false, offsetValue: 0 });
    }, [activeTab, fetchUsers, isOpen, userId]);

    const handleLoadMore = () => {
        if (!hasMore || loadingMore) return;
        fetchUsers({ append: true, offsetValue: offset });
    };

    const handleToggleFollow = async (targetId, isFollowing) => {
        if (!targetId || actionId) return;
        setActionId(targetId);
        try {
            const token = localStorage.getItem('token');
            if (isFollowing) {
                await api.delete(`/users/${targetId}/follow`, token);
            } else {
                await api.post(`/users/${targetId}/follow`, {}, token);
            }
            setItems((prev) => {
                if (activeTab === 'following' && isFollowing) {
                    return prev.filter((item) => item.id !== targetId);
                }
                return prev.map((item) => (
                    item.id === targetId ? { ...item, is_following: !isFollowing } : item
                ));
            });
            if (isSelf && onFollowingCountChange) {
                onFollowingCountChange(isFollowing ? -1 : 1);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setActionId(null);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="follow-modal-overlay" role="dialog" aria-modal="true" onClick={onClose}>
            <div className="follow-modal-card" onClick={(event) => event.stopPropagation()}>
                <div className="follow-modal-header">
                    <div>
                        <p className="follow-modal-kicker">Connections</p>
                        <h3 className="follow-modal-title">{activeTab === 'following' ? 'Following' : 'Followers'}</h3>
                    </div>
                    <button type="button" className="follow-modal-close" onClick={onClose} aria-label="Close">
                        ✕
                    </button>
                </div>
                <div className="follow-modal-tabs">
                    <button
                        type="button"
                        className={`follow-modal-tab ${activeTab === 'followers' ? 'active' : ''}`}
                        onClick={() => setActiveTab('followers')}
                    >
                        Followers
                    </button>
                    <button
                        type="button"
                        className={`follow-modal-tab ${activeTab === 'following' ? 'active' : ''}`}
                        onClick={() => setActiveTab('following')}
                    >
                        Following
                    </button>
                </div>
                <div className="follow-modal-body">
                    {loading ? (
                        <div className="follow-modal-status">Loading connections...</div>
                    ) : error ? (
                        <div className="follow-modal-status is-error">{error}</div>
                    ) : items.length === 0 ? (
                        <div className="follow-modal-status">No {activeTab} yet.</div>
                    ) : (
                        items.map((item) => {
                            const isCurrentUser = currentUserId && item.id === currentUserId;
                            return (
                                <div key={item.id} className="follow-row">
                                    <Link to={`/users/${item.id}`} className="follow-row-link" onClick={onClose}>
                                        {item.avatar_url ? (
                                            <img src={item.avatar_url} alt={item.name} className="follow-avatar" />
                                        ) : (
                                            <div className="follow-avatar-placeholder">
                                                {item.name?.charAt(0)?.toUpperCase() || 'U'}
                                            </div>
                                        )}
                                        <span className="follow-name">{item.name}</span>
                                    </Link>
                                    <div className="follow-row-actions">
                                        {isCurrentUser ? (
                                            <span className="follow-self">You</span>
                                        ) : (
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={item.is_following ? 'secondary' : 'primary'}
                                                onClick={() => handleToggleFollow(item.id, item.is_following)}
                                                disabled={actionId === item.id}
                                            >
                                                {item.is_following ? 'Following' : 'Follow'}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
                {(hasMore || loadingMore) && (
                    <div className="follow-modal-footer">
                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={handleLoadMore}
                            disabled={loadingMore}
                        >
                            {loadingMore ? 'Loading...' : 'Load more'}
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default FollowListModal;
