import React, { useCallback, useEffect, useRef, useState } from 'react';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import FollowListModal from '../components/FollowListModal';
import PostCard from '../../posts/components/PostCard';
import { useUser } from '../../../lib/UserContext';

const ProfilePage = () => {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [uploadingCover, setUploadingCover] = useState(false);
    const [pendingAvatarFile, setPendingAvatarFile] = useState(null);
    const [pendingCoverFile, setPendingCoverFile] = useState(null);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [errors, setErrors] = useState({});
    const [editOpen, setEditOpen] = useState(false);
    const [linkForm, setLinkForm] = useState({ label: '', url: '' });
    const [linkError, setLinkError] = useState('');
    const [linkSaving, setLinkSaving] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        bio: '',
        avatar_url: '',
        cover_url: '',
        website_url: '',
        twitter_url: '',
        github_url: '',
        linkedin_url: ''
    });
    const [avatarError, setAvatarError] = useState(false);
    const [coverError, setCoverError] = useState(false);
    const { notify } = useToast();
    const [races, setRaces] = useState([]);
    const [racesLoading, setRacesLoading] = useState(true);
    const [racesError, setRacesError] = useState('');
    const [racesOffset, setRacesOffset] = useState(0);
    const [racesHasMore, setRacesHasMore] = useState(false);
    const [racesLoadingMore, setRacesLoadingMore] = useState(false);
    const racesLoadRef = useRef(null);
    const scrollYRef = useRef(0);
    const lastUpdatedRef = useRef(0);
    const { user: currentUser, setUser, token } = useUser();
    const cacheKey = 'profile_state_v1';
    const cacheTtlMs = 60 * 1000;
    const [followModalOpen, setFollowModalOpen] = useState(false);
    const [followModalTab, setFollowModalTab] = useState('followers');
    const pageSize = 6;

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

    useEffect(() => {
        setAvatarError(false);
    }, [formData.avatar_url]);

    useEffect(() => {
        setCoverError(false);
    }, [formData.cover_url]);


    const fetchProfile = useCallback(async () => {
        try {
            const data = await api.get('/me', token);
            setProfile(data);
            setFormData({
                name: data.name || '',
                bio: data.bio || '',
                avatar_url: data.avatar_url || '',
                cover_url: data.cover_url || '',
                website_url: data.website_url || '',
                twitter_url: data.twitter_url || '',
                github_url: data.github_url || '',
                linkedin_url: data.linkedin_url || ''
            });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        const cached = readCache();
        if (cached) {
            setProfile(cached.profile || null);
            setFormData(cached.formData || {
                name: '',
                bio: '',
                avatar_url: '',
                cover_url: '',
                website_url: '',
                twitter_url: '',
                github_url: '',
                linkedin_url: ''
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
        if (!pendingAvatarFile && !isValidUrl(formData.avatar_url)) {
            nextErrors.avatar_url = 'Enter a valid URL';
        }
        if (!pendingCoverFile && !isValidUrl(formData.cover_url)) {
            nextErrors.cover_url = 'Enter a valid URL';
        }
        if (!isValidUrl(formData.website_url)) {
            nextErrors.website_url = 'Enter a valid URL';
        }
        if (!isValidUrl(formData.twitter_url)) {
            nextErrors.twitter_url = 'Enter a valid URL';
        }
        if (!isValidUrl(formData.github_url)) {
            nextErrors.github_url = 'Enter a valid URL';
        }
        if (!isValidUrl(formData.linkedin_url)) {
            nextErrors.linkedin_url = 'Enter a valid URL';
        }
        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleAvatarSelect = (file) => {
        if (!file) return;
        setPendingAvatarFile(file);
    };

    const handleCoverSelect = (file) => {
        if (!file) return;
        setPendingCoverFile(file);
    };

    const handleRemovePendingAvatar = () => {
        setPendingAvatarFile(null);
    };

    const handleRemovePendingCover = () => {
        setPendingCoverFile(null);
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
            let avatarUrl = formData.avatar_url;
            let coverUrl = formData.cover_url;
            if (pendingAvatarFile) {
                setUploadingAvatar(true);
                const response = await api.upload('/uploads?kind=image', pendingAvatarFile, token);
                avatarUrl = response.url || '';
                setPendingAvatarFile(null);
                setUploadingAvatar(false);
            }
            if (pendingCoverFile) {
                setUploadingCover(true);
                const response = await api.upload('/uploads?kind=image', pendingCoverFile, token);
                coverUrl = response.url || '';
                setPendingCoverFile(null);
                setUploadingCover(false);
            }

            const payload = {
                ...formData,
                avatar_url: avatarUrl,
                cover_url: coverUrl
            };
            await api.patch('/me', payload, token);
            setSuccess('Profile updated successfully!');
            notify('Profile updated.', { type: 'success' });
            setEditOpen(false);

            setFormData(payload);
            const mergedUser = { ...(currentUser || {}), ...payload };
            setUser(mergedUser);
        } catch (err) {
            setError(err.message);
            notify(err.message, { type: 'error' });
        } finally {
            setLoading(false);
            setUploadingAvatar(false);
            setUploadingCover(false);
        }
    };

    const handleLinkChange = (e) => {
        setLinkForm({ ...linkForm, [e.target.name]: e.target.value });
    };

    const handleAddLink = async () => {
        setLinkError('');
        const label = linkForm.label.trim();
        const url = linkForm.url.trim();
        if (!label) {
            setLinkError('Label is required');
            return;
        }
        if (!url) {
            setLinkError('URL is required');
            return;
        }
        if (!isValidUrl(url)) {
            setLinkError('Enter a valid URL');
            return;
        }
        try {
            setLinkSaving(true);
            const result = await api.post('/me/links', { label, url }, token);
            setProfile((prev) => (
                prev
                    ? { ...prev, links: [{ id: result.id, label, url }, ...(prev.links || [])] }
                    : prev
            ));
            setLinkForm({ label: '', url: '' });
            notify('Link added.', { type: 'success' });
        } catch (err) {
            setLinkError(err.message);
        } finally {
            setLinkSaving(false);
        }
    };

    const handleDeleteLink = async (linkId) => {
        try {
            await api.delete(`/me/links/${linkId}`, token);
            setProfile((prev) => (
                prev
                    ? { ...prev, links: (prev.links || []).filter((link) => link.id !== linkId) }
                    : prev
            ));
            notify('Link removed.', { type: 'success' });
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };


    const mergeUnique = useCallback((current, next) => {
        const seen = new Set(current.map((post) => post.id));
        const merged = [...current];
        next.forEach((post) => {
            if (!seen.has(post.id)) {
                seen.add(post.id);
                merged.push(post);
            }
        });
        return merged;
    }, []);

    const fetchRaces = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        const ownerId = currentUser?.id || profile?.id;
        if (!ownerId) return;

        if (append) {
            setRacesLoadingMore(true);
        } else {
            setRacesLoading(true);
        }
        setRacesError('');

        try {
            const data = await api.get(`/posts?owner_id=${ownerId}&limit=${pageSize}&offset=${offsetValue}`, token);
            const nextPosts = data || [];
            if (append) {
                setRaces((prev) => mergeUnique(prev, nextPosts));
            } else {
                setRaces(nextPosts);
            }
            setRacesOffset(offsetValue + nextPosts.length);
            setRacesHasMore(nextPosts.length === pageSize);
        } catch (err) {
            setRacesError(err.message);
        } finally {
            if (append) {
                setRacesLoadingMore(false);
            } else {
                setRacesLoading(false);
            }
        }
    }, [currentUser?.id, mergeUnique, pageSize, profile?.id, token]);

    useEffect(() => {
        if (!profile) return;
        fetchRaces({ append: false, offsetValue: 0 });
    }, [fetchRaces, profile]);

    useEffect(() => {
        const node = racesLoadRef.current;
        const canLoadMore = racesHasMore && !racesLoading && !racesLoadingMore && !racesError;
        if (!node || !canLoadMore) return;

        const observer = new IntersectionObserver((entries) => {
            if (entries[0]?.isIntersecting && racesHasMore && !racesLoading && !racesLoadingMore && !racesError) {
                fetchRaces({ append: true, offsetValue: racesOffset });
            }
        }, { rootMargin: '200px' });

        observer.observe(node);
        return () => observer.disconnect();
    }, [fetchRaces, racesError, racesHasMore, racesLoading, racesLoadingMore, racesOffset]);

    const handleToggleStar = async (postId) => {
        if (!token) {
            throw new Error('Please log in to star posts');
        }
        const result = await api.post(`/posts/${postId}/star`, {}, token);
        setRaces((prev) => prev.map((post) => (
            post.id === postId
                ? { ...post, star_count: result.star_count, starred: result.starred }
                : post
        )));
        return result;
    };

    const handleToggleSave = async (postId) => {
        if (!token) {
            throw new Error('Please log in to save posts');
        }
        const result = await api.post(`/posts/${postId}/save`, {}, token);
        setRaces((prev) => prev.map((post) => (
            post.id === postId
                ? { ...post, saved: result.saved }
                : post
        )));
        return result;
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
        { label: 'Website', value: formData.website_url },
        { label: 'Twitter', value: formData.twitter_url },
        { label: 'GitHub', value: formData.github_url },
        { label: 'LinkedIn', value: formData.linkedin_url }
    ].filter((link) => link.value);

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
        <Layout contentClassName="main-content--full">
            <div className="profile-page">
                <section className="profile-hero">
                    <div className="profile-hero-cover">
                        {formData.cover_url && !coverError ? (
                            <img
                                src={formData.cover_url}
                                alt="Cover"
                                onError={() => setCoverError(true)}
                            />
                        ) : (
                            <div className="profile-hero-cover-placeholder">
                                <span>Cover image</span>
                                <span className="profile-cover-hint">Add a cover to personalize your page.</span>
                            </div>
                        )}
                        <div className="profile-hero-cover-fade" aria-hidden="true"></div>
                    </div>
                    <div className="profile-hero-body">
                        <div className="profile-hero-avatar">
                            {formData.avatar_url && !avatarError ? (
                                <img
                                    src={formData.avatar_url}
                                    alt="Avatar"
                                    onError={() => setAvatarError(true)}
                                />
                            ) : (
                                <div className="profile-hero-avatar-placeholder">
                                    {formData.name?.charAt(0).toUpperCase()}
                                </div>
                            )}
                        </div>
                        <div className="profile-hero-info">
                            <div className="profile-hero-title-row">
                                <div>
                                    <p className="profile-hero-kicker">My Profile</p>
                                    <h1 className="profile-hero-name">{formData.name}</h1>
                                    <p className="profile-hero-email">{profile?.email}</p>
                                </div>
                                <div className="profile-hero-actions">
                                    <Button type="button" onClick={() => { setEditOpen(true); setError(''); setSuccess(''); }}>
                                        Edit Profile
                                    </Button>
                                </div>
                            </div>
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
                </section>

                <div className="profile-content-grid">
                    <div className="profile-main-column">
                        <div className="card card--wide profile-section-card profile-about-card">
                            <div className="profile-about-grid">
                                <div className="profile-bio">
                                    <h4>About</h4>
                                    <p>{formData.bio || 'Add a short bio to tell people about your learning journey.'}</p>
                                </div>
                                <div className="profile-links">
                                <div className="profile-links-header">
                                    <h4>Links</h4>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => { setEditOpen(true); setError(''); setSuccess(''); }}
                                    >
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
                                <div className="profile-social">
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
                            </div>
                        </div>

                        <div className="card card--wide profile-section-card">
                            <div className="profile-shared">
                                <div className="profile-links-header">
                                    <h4>Shared Races</h4>
                                </div>
                                {racesLoading ? (
                                    <p className="feed-muted">Loading races...</p>
                                ) : racesError ? (
                                    <p className="feed-muted">{racesError}</p>
                                ) : races.length === 0 ? (
                                    <div className="empty-state">
                                        <p className="empty-state-text">No shared races yet.</p>
                                    </div>
                                ) : (
                                    <div className="profile-races-grid">
                                        {races.map((race) => (
                                            <PostCard key={race.id} post={race} onStarToggle={handleToggleStar} onSaveToggle={handleToggleSave} />
                                        ))}
                                    </div>
                                )}
                                {(racesLoadingMore || racesHasMore) && (
                                    <div className="feed-load-more">
                                        {racesLoadingMore ? 'Loading more races...' : 'Scroll for more'}
                                    </div>
                                )}
                                <div ref={racesLoadRef} className="feed-load-sentinel" aria-hidden="true"></div>
                            </div>
                        </div>

                    </div>
                </div>
            </div>

            {editOpen && (
                <div className="profile-edit-overlay" role="dialog" aria-modal="true" onClick={() => setEditOpen(false)}>
                    <div className="profile-edit-card" onClick={(event) => event.stopPropagation()}>
                        <div className="profile-edit-header">
                            <div>
                                <p className="profile-edit-kicker">Profile settings</p>
                                <h3 className="profile-edit-title">Edit Profile</h3>
                            </div>
                            <button type="button" className="profile-edit-close" onClick={() => setEditOpen(false)} aria-label="Close">
                                ✕
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="profile-edit-body">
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
                                    onChange={(e) => {
                                        handleAvatarSelect(e.target.files?.[0]);
                                        e.target.value = '';
                                    }}
                                    disabled={uploadingAvatar || loading}
                                />
                                <div className="input-hint">
                                    {pendingAvatarFile ? 'Profile photo will upload when you save.' : 'Upload a profile photo (jpg, png, webp, gif).'}
                                </div>
                                {pendingAvatarFile && (
                                    <div className="asset-row asset-row--pending">
                                        <div>
                                            <div className="asset-name">{pendingAvatarFile.name}</div>
                                            <div className="asset-meta">Ready to upload</div>
                                        </div>
                                        <button type="button" className="asset-remove" onClick={handleRemovePendingAvatar}>
                                            Remove
                                        </button>
                                    </div>
                                )}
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
                                    onChange={(e) => {
                                        handleCoverSelect(e.target.files?.[0]);
                                        e.target.value = '';
                                    }}
                                    disabled={uploadingCover || loading}
                                />
                                <div className="input-hint">
                                    {pendingCoverFile ? 'Cover image will upload when you save.' : 'Upload a cover image (jpg, png, webp, gif).'}
                                </div>
                                {pendingCoverFile && (
                                    <div className="asset-row asset-row--pending">
                                        <div>
                                            <div className="asset-name">{pendingCoverFile.name}</div>
                                            <div className="asset-meta">Ready to upload</div>
                                        </div>
                                        <button type="button" className="asset-remove" onClick={handleRemovePendingCover}>
                                            Remove
                                        </button>
                                    </div>
                                )}
                            </div>

                            <div className="form-group">
                                <label className="label">Links</label>
                                <div className="profile-link-editor">
                                    <div className="profile-link-row">
                                        <Input
                                            name="label"
                                            placeholder="Label (e.g., Portfolio)"
                                            value={linkForm.label}
                                            onChange={handleLinkChange}
                                        />
                                        <Input
                                            name="url"
                                            placeholder="https://example.com"
                                            value={linkForm.url}
                                            onChange={handleLinkChange}
                                        />
                                        <Button type="button" variant="secondary" onClick={handleAddLink} disabled={linkSaving}>
                                            {linkSaving ? 'Adding...' : 'Add'}
                                        </Button>
                                    </div>
                                    {linkError && <div className="error-text">{linkError}</div>}
                                    {(profile?.links || []).length ? (
                                        <div className="profile-link-list">
                                            {(profile.links || []).map((link) => (
                                                <div key={link.id} className="profile-link-item">
                                                    <div>
                                                        <div className="profile-link-label">{link.label}</div>
                                                        <div className="profile-link-url">{link.url}</div>
                                                    </div>
                                                    <button type="button" className="profile-link-remove" onClick={() => handleDeleteLink(link.id)}>
                                                        Remove
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="input-hint">No links added yet.</div>
                                    )}
                                </div>
                            </div>

                            <div className="form-group">
                                <label className="label">Social</label>
                                <div className="profile-social-grid">
                                    <div className="profile-social-field">
                                        <label className="label">Website</label>
                                        <Input
                                            name="website_url"
                                            placeholder="https://your-site.com"
                                            value={formData.website_url}
                                            onChange={handleChange}
                                            error={errors.website_url}
                                        />
                                    </div>
                                    <div className="profile-social-field">
                                        <label className="label">Twitter</label>
                                        <Input
                                            name="twitter_url"
                                            placeholder="https://twitter.com/username"
                                            value={formData.twitter_url}
                                            onChange={handleChange}
                                            error={errors.twitter_url}
                                        />
                                    </div>
                                    <div className="profile-social-field">
                                        <label className="label">GitHub</label>
                                        <Input
                                            name="github_url"
                                            placeholder="https://github.com/username"
                                            value={formData.github_url}
                                            onChange={handleChange}
                                            error={errors.github_url}
                                        />
                                    </div>
                                    <div className="profile-social-field">
                                        <label className="label">LinkedIn</label>
                                        <Input
                                            name="linkedin_url"
                                            placeholder="https://linkedin.com/in/username"
                                            value={formData.linkedin_url}
                                            onChange={handleChange}
                                            error={errors.linkedin_url}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="profile-edit-actions">
                                <Button type="button" variant="secondary" onClick={() => setEditOpen(false)} disabled={loading}>
                                    Cancel
                                </Button>
                                <Button type="submit" disabled={loading}>
                                    {loading ? 'Saving...' : 'Save Changes'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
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
