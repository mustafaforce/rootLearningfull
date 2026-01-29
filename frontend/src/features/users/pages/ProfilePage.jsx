import React, { useState, useEffect } from 'react';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { api } from '../../../lib/api';

const ProfilePage = () => {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [formData, setFormData] = useState({
        name: '',
        bio: '',
        avatar_url: ''
    });

    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const token = localStorage.getItem('token');
                const data = await api.get('/me', token);
                setProfile(data);
                setFormData({
                    name: data.name || '',
                    bio: data.bio || '',
                    avatar_url: data.avatar_url || ''
                });
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchProfile();
    }, []);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const token = localStorage.getItem('token');
            await api.patch('/me', formData, token);
            setSuccess('Profile updated successfully!');

            // Update local storage user info
            const user = JSON.parse(localStorage.getItem('user'));
            localStorage.setItem('user', JSON.stringify({ ...user, ...formData }));
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    if (loading && !profile) return <Layout><div>Loading...</div></Layout>;

    return (
        <Layout>
            <div className="page-header">
                <div>
                    <h1 className="page-title">My Profile</h1>
                    <p className="page-subtitle">Manage your account information and bio.</p>
                </div>
            </div>

            <div className="card animate-fade-in" style={{ maxWidth: '600px', margin: '0' }}>
                <form onSubmit={handleSubmit}>
                    {error && <div className="error-message" style={{ color: 'red', marginBottom: '1rem' }}>{error}</div>}
                    {success && <div className="success-message" style={{ color: 'green', marginBottom: '1rem' }}>{success}</div>}

                    <div className="profile-preview" style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '2rem' }}>
                        {formData.avatar_url ? (
                            <img src={formData.avatar_url} alt="Avatar" style={{ width: '80px', height: '80px', borderRadius: '50%', objectFit: 'cover' }} />
                        ) : (
                            <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: '#3b82f6', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', fontWeight: 700 }}>
                                {formData.name?.charAt(0).toUpperCase()}
                            </div>
                        )}
                        <div>
                            <h3 style={{ fontWeight: 700 }}>{formData.name}</h3>
                            <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem' }}>{profile?.email}</p>
                        </div>
                    </div>

                    <div className="form-group">
                        <label className="label">Full Name</label>
                        <Input
                            name="name"
                            value={formData.name}
                            onChange={handleChange}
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
                        />
                    </div>

                    <div style={{ marginTop: '2rem' }}>
                        <Button type="submit" disabled={loading}>
                            {loading ? 'Saving...' : 'Save Changes'}
                        </Button>
                    </div>
                </form>
            </div>
        </Layout>
    );
};

export default ProfilePage;
