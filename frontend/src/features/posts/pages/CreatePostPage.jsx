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
        source_type: 'other',
        source_url: '',
        cover_url: '',
        episode_count: '',
        category: ''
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
        if (!formData.category.trim()) {
            nextErrors.category = 'Category is required';
        }
        const episodeCount = Number(formData.episode_count);
        if (!Number.isFinite(episodeCount) || episodeCount <= 0) {
            nextErrors.episode_count = 'Episode count must be at least 1';
        }
        if (!formData.source_url.trim()) {
            nextErrors.source_url = 'Source URL is required';
        } else if (!isValidUrl(formData.source_url)) {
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
            const response = await api.post('/posts', {
                ...formData,
                episode_count: Number(formData.episode_count)
            }, token);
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
                        <label className="label">Episode Count</label>
                        <Input
                            name="episode_count"
                            type="number"
                            min="1"
                            placeholder="e.g., 24"
                            value={formData.episode_count}
                            onChange={handleChange}
                            error={errors.episode_count}
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="label">Category</label>
                        <Input
                            name="category"
                            list="category-options"
                            placeholder="e.g., Programming, Design, Marketing"
                            value={formData.category}
                            onChange={handleChange}
                            error={errors.category}
                            required
                        />
                        <datalist id="category-options">
                            <option value="Programming" />
                            <option value="Data Science" />
                            <option value="AI & Machine Learning" />
                            <option value="Web Development" />
                            <option value="Mobile Development" />
                            <option value="Design" />
                            <option value="Product Management" />
                            <option value="Business" />
                            <option value="Marketing" />
                            <option value="Finance" />
                            <option value="Health & Fitness" />
                            <option value="Personal Development" />
                            <option value="Language Learning" />
                            <option value="Music" />
                        </datalist>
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

                    <div className="form-group">
                        <label className="label">Source URL</label>
                        <Input
                            name="source_url"
                            placeholder="Link to the playlist or course"
                            value={formData.source_url}
                            onChange={handleChange}
                            error={errors.source_url}
                            required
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
