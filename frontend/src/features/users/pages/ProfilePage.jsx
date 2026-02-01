import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import FollowListModal from '../components/FollowListModal';

const ProfilePage = () => {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [uploadingCover, setUploadingCover] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [errors, setErrors] = useState({});
    const [formData, setFormData] = useState({
        name: '',
        bio: '',
        avatar_url: '',
        cover_url: ''
    });
    const { notify } = useToast();
    const sharedRaces = profile?.shared_races || [];
    const scrollYRef = useRef(0);
    const lastUpdatedRef = useRef(0);
    const currentUser = useMemo(() => JSON.parse(localStorage.getItem('user') || '{}'), []);
    const cacheKey = 'profile_state_v1';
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
                formData,
                scrollY: scrollYRef.current
            }));
        } catch (err) {
            // Ignore cache write errors (e.g., storage full).
        }
    }, [cacheKey, currentUser?.id, formData, profile]);

    useEffect(() => {
        const handleScroll = () => {
            scrollYRef.current = window.scrollY;
        };
        window.addEventListener('scroll', handleScroll, { passive: true });
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const fetchProfile = useCallback(async () => {
        try {
            const token = localStorage.getItem('token');
            const data = await api.get('/me', token);
            setProfile(data);
            setFormData({
                name: data.name || '',
                bio: data.bio || '',
                avatar_url: data.avatar_url || '',
                cover_url: data.cover_url || ''
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const cached = readCache();
        if (cached) {
            setProfile(cached.profile || null);
            setFormData(cached.formData || {
                name: '',
                bio: '',
                avatar_url: '',
                cover_url: ''
            });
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

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const isValidUrl = (value) => {
        if (!value) return true;
        try {
            new URL(value);
            return true;
        } catch (err) {
            return false;
        }
    };

    const validate = () => {
        const nextErrors = {};
        if (!formData.name.trim()) {
            nextErrors.name = 'Name is required';
        }
        if (!isValidUrl(formData.avatar_url)) {
            nextErrors.avatar_url = 'Enter a valid URL';
        }
        if (!isValidUrl(formData.cover_url)) {
            nextErrors.cover_url = 'Enter a valid URL';
        }
        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleAvatarUpload = async (file) => {
        if (!file) return;
        setUploadingAvatar(true);
        try {
            const token = localStorage.getItem('token');
            const response = await api.upload('/uploads?kind=image', file, token);
            setFormData((prev) => ({ ...prev, avatar_url: response.url || '' }));
            notify('Avatar uploaded.', { type: 'success' });
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setUploadingAvatar(false);
        }
    };

    const handleCoverUpload = async (file) => {
        if (!file) return;
        setUploadingCover(true);
        try {
            const token = localStorage.getItem('token');
            const response = await api.upload('/uploads?kind=image', file, token);
            setFormData((prev) => ({ ...prev, cover_url: response.url || '' }));
            notify('Cover uploaded.', { type: 'success' });
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setUploadingCover(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');
        if (!validate()) {
            setLoading(false);
            return;
        }

        try {
            const token = localStorage.getItem('token');
            await api.patch('/me', formData, token);
            setSuccess('Profile updated successfully!');
            notify('Profile updated.', { type: 'success' });

            // Update local storage user info
            const user = JSON.parse(localStorage.getItem('user'));
            localStorage.setItem('user', JSON.stringify({ ...user, ...formData }));
        } catch (err) {
            setError(err.message);
            notify(err.message, { type: 'error' });
        } finally {
            setLoading(false);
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

    if (loading && !profile) {
        return (
            <Layout>
                <div className="card card--wide skeleton-card" style={{ maxWidth: '600px' }}>
                    <div className="skeleton skeleton-line skeleton-line--lg"></div>
                    <div className="skeleton skeleton-line"></div>
                    <div className="skeleton skeleton-line skeleton-line--sm"></div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="page-header">
                <div>
                    <h1 className="page-title">My Profile</h1>
                    <p className="page-subtitle">Keep your public profile fresh and updated.</p>
                </div>
            </div>

            <div className="profile-grid">
                <div className="card card--wide animate-fade-in profile-overview">
                    <div className="profile-cover">
                        {formData.cover_url ? (
                            <img src={formData.cover_url} alt="Cover" />
                        ) : (
                            <div className="profile-cover-overlay">
                                <span>Cover image</span>
                                <span className="profile-cover-hint">Coming soon</span>
                            </div>
                        )}
                    </div>
                    <div className="profile-main">
                        <div className="profile-avatar">
                            {formData.avatar_url ? (
                                <img src={formData.avatar_url} alt="Avatar" />
                            ) : (
                                <div className="profile-avatar-placeholder">
                                    {formData.name?.charAt(0).toUpperCase()}
                                </div>
                            )}
                        </div>
                        <div className="profile-meta">
                            <h3>{formData.name}</h3>
                            <p>{profile?.email}</p>
                            <div className="profile-stats">
                                <button type="button" className="profile-stat-button" onClick={openFollowers}>
                                    <span className="profile-stat-value">{profile?.followers_count || 0}</span>
                                    <span className="profile-stat-label">Followers</span>
                                </button>
                                <button type="button" className="profile-stat-button" onClick={openFollowing}>
                                    <span className="profile-stat-value">{profile?.following_count || 0}</span>
                                    <span className="profile-stat-label">Following</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="profile-bio">
                        <h4>About</h4>
                        <p>{formData.bio || 'Add a short bio to tell people about your learning journey.'}</p>
                    </div>

                    <div className="profile-links">
                        <div className="profile-links-header">
                            <h4>Links</h4>
                            <Button type="button" variant="ghost" size="sm" disabled>
                                Add link
                            </Button>
                        </div>
                        {profile?.links?.length ? (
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

                    <div className="profile-shared">
                        <div className="profile-links-header">
                            <h4>Shared Races</h4>
                            <Button type="button" variant="ghost" size="sm" disabled>
                                View all
                            </Button>
                        </div>
                        {sharedRaces.length === 0 ? (
                            <div className="empty-state">
                                <p className="empty-state-text">No shared races yet.</p>
                            </div>
                        ) : (
                            <div className="shared-races-grid">
                                {sharedRaces.slice(0, 3).map((race) => (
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
                        )}
                    </div>
                </div>

                <div className="card animate-fade-in profile-form">
                    <form onSubmit={handleSubmit}>
                        {error && <div className="form-error">{error}</div>}
                        {success && <div className="form-success">{success}</div>}

                        <div className="form-group">
                            <label className="label">Full Name</label>
                            <Input
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                error={errors.name}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label className="label">Bio</label>
                            <textarea
                                name="bio"
                                className="input"
                                rows="4"
                                placeholder="Tell us about yourself..."
                                value={formData.bio}
                                onChange={handleChange}
                                style={{ resize: 'vertical' }}
                            />
                        </div>

                        <div className="form-group">
                            <label className="label">Avatar URL</label>
                            <Input
                                name="avatar_url"
                                placeholder="Link to your profile picture"
                                value={formData.avatar_url}
                                onChange={handleChange}
                                error={errors.avatar_url}
                            />
                            <input
                                type="file"
                                accept="image/*"
                                className="input-file"
                                onChange={(e) => handleAvatarUpload(e.target.files?.[0])}
                                disabled={uploadingAvatar}
                            />
                            <div className="input-hint">
                                {uploadingAvatar ? 'Uploading avatar...' : 'Upload a profile photo (jpg, png, webp, gif).'}
                            </div>
                        </div>

                        <div className="form-group">
                            <label className="label">Cover Image URL</label>
                            <Input
                                name="cover_url"
                                placeholder="Link to your cover image"
                                value={formData.cover_url}
                                onChange={handleChange}
                                error={errors.cover_url}
                            />
                            <input
                                type="file"
                                accept="image/*"
                                className="input-file"
                                onChange={(e) => handleCoverUpload(e.target.files?.[0])}
                                disabled={uploadingCover}
                            />
                            <div className="input-hint">
                                {uploadingCover ? 'Uploading cover...' : 'Upload a cover image (jpg, png, webp, gif).'}
                            </div>
                        </div>

                        <div style={{ marginTop: '2rem' }}>
                            <Button type="submit" disabled={loading}>
                                {loading ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </div>
                    </form>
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

export default ProfilePage;
