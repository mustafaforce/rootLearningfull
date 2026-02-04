import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import StatusCard from '../../../components/ui/StatusCard';
import { AlertTriangle } from 'lucide-react';
import FollowListModal from '../components/FollowListModal';
import { useUser } from '../../../lib/UserContext';

const UserProfilePage = () => {
    const { id } = useParams();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [followLoading, setFollowLoading] = useState(false);
    const { notify } = useToast();
    const scrollYRef = useRef(0);
    const lastUpdatedRef = useRef(0);
    const { user: currentUser, token } = useUser();
    const [avatarError, setAvatarError] = useState(false);
    const [coverError, setCoverError] = useState(false);
    const cacheKey = useMemo(() => `user_profile_state_v1_${id}`, [id]);
    const cacheTtlMs = 60 * 1000;
    const [followModalOpen, setFollowModalOpen] = useState(false);
    const [followModalTab, setFollowModalTab] = useState('followers');

    const readCache = useCallback(() => {
        try {
            const raw = sessionStorage.getItem(cacheKey);
            if (!raw) return null;
            const data = JSON.parse(raw);
            if (!data || typeof data !== 'object') return null;
            if (Date.now() - (data.timestamp || 0) > cacheTtlMs) {
                sessionStorage.removeItem(cacheKey);
                return null;
            }
            if (data.userId && currentUser?.id && data.userId !== currentUser.id) {
                sessionStorage.removeItem(cacheKey);
                return null;
            }
            lastUpdatedRef.current = data.timestamp || 0;
            return data;
        } catch (err) {
            return null;
        }
    }, [cacheKey, cacheTtlMs, currentUser?.id]);

    const writeCache = useCallback(() => {
        try {
            const timestamp = Date.now();
            lastUpdatedRef.current = timestamp;
            sessionStorage.setItem(cacheKey, JSON.stringify({
                timestamp,
                userId: currentUser?.id ?? null,
                profile,
                scrollY: scrollYRef.current
            }));
        } catch (err) {
            // Ignore cache write errors (e.g., storage full).
        }
    }, [cacheKey, currentUser?.id, profile]);

    useEffect(() => {
        const handleScroll = () => {
            scrollYRef.current = window.scrollY;
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    useEffect(() => {
        setAvatarError(false);
        setCoverError(false);
    }, [profile?.avatar_url, profile?.cover_url]);

    const fetchProfile = useCallback(async () => {
        try {
            const data = await api.get(`/users/${id}`, token);
            setProfile(data);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [id, token]);

    useEffect(() => {
        const cached = readCache();
        if (cached) {
            setProfile(cached.profile || null);
            setError('');
            setLoading(false);
            requestAnimationFrame(() => {
                window.scrollTo(0, cached.scrollY || 0);
            });
            return;
        }

        setLoading(true);
        fetchProfile();
    }, [fetchProfile, readCache]);

    useEffect(() => {
        const save = () => {
            if (!loading && profile) {
                writeCache();
            }
        };
        save();
        return save;
    }, [loading, profile, writeCache]);

    useEffect(() => {
        const handleFocus = () => {
            if (loading) return;
            const cached = readCache();
            const lastUpdated = cached?.timestamp || lastUpdatedRef.current || 0;
            if (Date.now() - lastUpdated > cacheTtlMs) {
                setLoading(true);
                fetchProfile();
            }
        };
        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [cacheTtlMs, fetchProfile, loading, readCache]);

    const handleFollowToggle = async () => {
        if (!profile || followLoading) return;
        try {
            setFollowLoading(true);
            if (profile.is_following) {
                await api.delete(`/users/${id}/follow`, token);
                setProfile((prev) => ({
                    ...prev,
                    is_following: false,
                    followers_count: Math.max(0, (prev.followers_count || 0) - 1)
                }));
                notify('Unfollowed.', { type: 'info' });
            } else {
                await api.post(`/users/${id}/follow`, {}, token);
                setProfile((prev) => ({
                    ...prev,
                    is_following: true,
                    followers_count: (prev.followers_count || 0) + 1
                }));
                notify('Following now.', { type: 'success' });
            }
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setFollowLoading(false);
        }
    };

    const openFollowers = () => {
        setFollowModalTab('followers');
        setFollowModalOpen(true);
    };

    const openFollowing = () => {
        setFollowModalTab('following');
        setFollowModalOpen(true);
    };

    const socialLinks = [
        { label: 'Website', value: profile?.website_url },
        { label: 'Twitter', value: profile?.twitter_url },
        { label: 'GitHub', value: profile?.github_url },
        { label: 'LinkedIn', value: profile?.linkedin_url }
    ].filter((link) => link.value);

    if (loading) {
        return (
            <Layout>
                <div className="card card--wide skeleton-card" style={{ maxWidth: '720px' }}>
                    <div className="skeleton skeleton-line skeleton-line--lg"></div>
                    <div className="skeleton skeleton-line"></div>
                    <div className="skeleton skeleton-line skeleton-line--sm"></div>
                </div>
            </Layout>
        );
    }

    if (error) {
        return (
            <Layout>
                <StatusCard
                    title="Couldn't load this profile"
                    message={error}
                    icon={AlertTriangle}
                    variant="error"
                />
            </Layout>
        );
    }
    if (!profile) {
        return (
            <Layout>
                <StatusCard
                    title="User not found"
                    message="This profile may have been removed."
                />
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="profile-grid">
                <div className="card card--wide animate-fade-in profile-overview">
                    <div className="profile-cover">
                        {profile.cover_url && !coverError ? (
                            <img
                                src={profile.cover_url}
                                alt="Cover"
                                onError={() => setCoverError(true)}
                            />
                        ) : (
                            <div className="profile-cover-overlay">
                                <span>Cover image</span>
                            </div>
                        )}
                    </div>
                    <div className="profile-main">
                        <div className="profile-avatar">
                            {profile.avatar_url && !avatarError ? (
                                <img
                                    src={profile.avatar_url}
                                    alt={profile.name}
                                    onError={() => setAvatarError(true)}
                                />
                            ) : (
                                <div className="profile-avatar-placeholder">
                                    {profile.name?.charAt(0).toUpperCase()}
                                </div>
                            )}
                        </div>
                        <div className="profile-meta">
                            <h3>{profile.name}</h3>
                            <p>{profile.email}</p>
                            <div className="profile-stats">
                                <button type="button" className="profile-stat-button" onClick={openFollowers}>
                                    <span className="profile-stat-value">{profile.followers_count || 0}</span>
                                    <span className="profile-stat-label">Followers</span>
                                </button>
                                <button type="button" className="profile-stat-button" onClick={openFollowing}>
                                    <span className="profile-stat-value">{profile.following_count || 0}</span>
                                    <span className="profile-stat-label">Following</span>
                                </button>
                            </div>
                        </div>
                        <div className="profile-actions">
                            <Button
                                type="button"
                                variant={profile.is_following ? 'secondary' : 'primary'}
                                size="sm"
                                disabled={followLoading}
                                onClick={handleFollowToggle}
                            >
                                {profile.is_following ? 'Following' : 'Follow'}
                            </Button>
                        </div>
                    </div>

                    <div className="profile-bio">
                        <h4>About</h4>
                        <p>{profile.bio || 'No bio added yet.'}</p>
                    </div>

                    <div className="profile-links">
                        <div className="profile-links-header">
                            <h4>Links</h4>
                        </div>
                        {profile.links?.length ? (
                            <div className="profile-links-grid">
                                {profile.links.map((link) => (
                                    <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" className="profile-link-pill">
                                        <span>{link.label}</span>
                                    </a>
                                ))}
                            </div>
                        ) : (
                            <div className="empty-state">
                                <p className="empty-state-text">No links added yet.</p>
                            </div>
                        )}
                    </div>

                    <div className="profile-links profile-social">
                        <div className="profile-links-header">
                            <h4>Social</h4>
                        </div>
                        {socialLinks.length ? (
                            <div className="profile-links-grid">
                                {socialLinks.map((link) => (
                                    <a key={link.label} href={link.value} target="_blank" rel="noopener noreferrer" className="profile-link-pill">
                                        <span>{link.label}</span>
                                    </a>
                                ))}
                            </div>
                        ) : (
                            <div className="empty-state">
                                <p className="empty-state-text">No social links yet.</p>
                            </div>
                        )}
                    </div>

                    <div className="profile-shared">
                        <div className="profile-links-header">
                            <h4>Shared Races</h4>
                        </div>
                        {profile.shared_races?.length ? (
                            <div className="shared-races-grid">
                                {profile.shared_races.slice(0, 3).map((race) => (
                                    <div key={race.id} className="shared-race-card">
                                        <div>
                                            <h5>{race.title}</h5>
                                            <p>{race.description}</p>
                                        </div>
                                        <div className="shared-race-meta">
                                            <span>{race.episode_count ? `${race.episode_count} episodes` : 'Episode count optional'}</span>
                                            <span>{race.star_count || 0} stars</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="empty-state">
                                <p className="empty-state-text">No shared races yet.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
            <FollowListModal
                isOpen={followModalOpen}
                onClose={() => setFollowModalOpen(false)}
                userId={profile?.id}
                initialTab={followModalTab}
                currentUserId={currentUser?.id}
                onFollowingCountChange={(delta) => {
                    setProfile((prev) => (
                        prev
                            ? { ...prev, following_count: Math.max(0, (prev.following_count || 0) + delta) }
                            : prev
                    ));
                }}
            />
        </Layout>
    );
};

export default UserProfilePage;
