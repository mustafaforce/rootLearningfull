import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';

const CreatePostPage = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        source_type: 'youtube',
        source_url: '',
        cover_url: '',
        visibility: 'public'
    });
    const { notify } = useToast();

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
        if (!formData.title.trim()) {
            nextErrors.title = 'Title is required';
        }
        if (!isValidUrl(formData.source_url)) {
            nextErrors.source_url = 'Enter a valid URL';
        }
        if (!isValidUrl(formData.cover_url)) {
            nextErrors.cover_url = 'Enter a valid URL';
        }
        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setFormError('');
        if (!validate()) {
            setLoading(false);
            return;
        }

        try {
            const token = localStorage.getItem('token');
            const response = await api.post('/posts', formData, token);
            notify('Race created!', { type: 'success' });
            navigate(`/posts/${response.id}`);
        } catch (err) {
            setFormError(err.message);
            notify(err.message, { type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout>
            <div className="page-header">
                <div>
                    <h1 className="page-title">Create New Race</h1>
                    <p className="page-subtitle">Start a new learning journey and invite others to join.</p>
                </div>
            </div>

            <div className="card animate-fade-in" style={{ maxWidth: '600px', margin: '0' }}>
                <form onSubmit={handleSubmit}>
                    {formError && <div className="form-error">{formError}</div>}

                    <div className="form-group">
                        <label className="label">Title</label>
                        <Input
                            name="title"
                            placeholder="e.g., Learn Go in 30 Days"
                            value={formData.title}
                            onChange={handleChange}
                            error={errors.title}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="label">Description</label>
                        <textarea
                            name="description"
                            className={`input ${errors.description ? 'input-error' : ''}`}
                            rows="4"
                            placeholder="What is this learning race about?"
                            value={formData.description}
                            onChange={handleChange}
                            style={{ resize: 'vertical' }}
                        />
                        {errors.description && <span className="error-text">{errors.description}</span>}
                    </div>

                    <div className="grid grid-cols-2" style={{ gap: '1.25rem' }}>
                        <div className="form-group">
                            <label className="label">Source Platform</label>
                            <select
                                name="source_type"
                                className="input"
                                value={formData.source_type}
                                onChange={handleChange}
                            >
                                <option value="youtube">YouTube</option>
                                <option value="udemy">Udemy</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                        <div className="form-group">
                            <label className="label">Visibility</label>
                            <select
                                name="visibility"
                                className="input"
                                value={formData.visibility}
                                onChange={handleChange}
                            >
                                <option value="public">Public</option>
                                <option value="unlisted">Unlisted</option>
                            </select>
                        </div>
                    </div>

                    <div className="form-group">
                        <label className="label">Source URL</label>
                        <Input
                            name="source_url"
                            placeholder="Link to the playlist or course"
                            value={formData.source_url}
                            onChange={handleChange}
                            error={errors.source_url}
                        />
                    </div>

                    <div className="form-group">
                        <label className="label">Cover Image URL (Optional)</label>
                        <Input
                            name="cover_url"
                            placeholder="URL for the card cover image"
                            value={formData.cover_url}
                            onChange={handleChange}
                            error={errors.cover_url}
                        />
                    </div>

                    <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
                        <Button type="submit" disabled={loading} style={{ flex: 1 }}>
                            {loading ? 'Creating...' : 'Create Race'}
                        </Button>
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => navigate('/')}
                            style={{ flex: 0.5 }}
                        >
                            Cancel
                        </Button>
                    </div>
                </form>
            </div>
        </Layout>
    );
};

export default CreatePostPage;
