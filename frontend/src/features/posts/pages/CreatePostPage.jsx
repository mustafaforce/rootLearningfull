import React, { useMemo, useState } from 'react';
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
    const totalChars = formData.description.length;
    const isValid = useMemo(() => {
        const episodeCount = Number(formData.episode_count);
        return Boolean(
            formData.title.trim() &&
            formData.category.trim() &&
            Number.isFinite(episodeCount) &&
            episodeCount > 0 &&
            formData.source_url.trim()
        );
    }, [formData]);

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
            <div className="create-layout">
                <section className="create-main">
                    <div className="create-hero">
                        <div>
                            <div className="create-kicker">Start a race</div>
                            <h1 className="create-title">Create New Race</h1>
                            <p className="create-subtitle">Set a clear goal, share the source, and invite others to learn with you.</p>
                        </div>
                        <div className="create-hero-actions">
                            <Button type="button" variant="secondary" onClick={() => navigate('/')}>
                                Back to feed
                            </Button>
                        </div>
                    </div>

                    <div className="create-card">
                        <form onSubmit={handleSubmit} className="create-form">
                            {formError && <div className="form-error">{formError}</div>}

                            <div className="create-section">
                                <div className="create-section-header">
                                    <h2>Core Details</h2>
                                    <p>Give your race a clear identity.</p>
                                </div>
                                <div className="create-grid">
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
                                </div>
                            </div>

                            <div className="create-section">
                                <div className="create-section-header">
                                    <h2>Description</h2>
                                    <p>Explain what this learning race covers.</p>
                                </div>
                                <div className="form-group">
                                    <textarea
                                        name="description"
                                        className={`input ${errors.description ? 'input-error' : ''}`}
                                        rows="5"
                                        placeholder="What is this learning race about?"
                                        value={formData.description}
                                        onChange={handleChange}
                                        style={{ resize: 'vertical' }}
                                    />
                                    <div className="create-helper-row">
                                        {errors.description && <span className="error-text">{errors.description}</span>}
                                        <span className="create-counter">{totalChars}/280</span>
                                    </div>
                                </div>
                            </div>

                            <div className="create-section">
                                <div className="create-section-header">
                                    <h2>Sources & Media</h2>
                                    <p>Share the primary learning link and optional cover image.</p>
                                </div>
                                <div className="create-grid">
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
                                </div>
                            </div>

                            <div className="create-actions">
                                <Button type="submit" disabled={loading || !isValid}>
                                    {loading ? 'Creating...' : 'Create Race'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => navigate('/')}
                                >
                                    Cancel
                                </Button>
                            </div>
                        </form>
                    </div>
                </section>

                <aside className="create-sidebar">
                    <div className="create-panel">
                        <h3>Publishing checklist</h3>
                        <ul>
                            <li className={formData.title.trim() ? 'done' : ''}>Clear, descriptive title</li>
                            <li className={formData.category.trim() ? 'done' : ''}>Category selected</li>
                            <li className={Number(formData.episode_count) > 0 ? 'done' : ''}>Episode count added</li>
                            <li className={formData.source_url.trim() ? 'done' : ''}>Source URL linked</li>
                        </ul>
                    </div>
                    <div className="create-panel">
                        <h3>Preview</h3>
                        <div className="create-preview">
                            <div className="create-preview-title">{formData.title || 'Race title'}</div>
                            <div className="create-preview-meta">
                                <span>{formData.category || 'Category'}</span>
                                <span>{formData.episode_count || 0} episodes</span>
                            </div>
                            <p>{formData.description || 'Add a short description to help people understand the focus.'}</p>
                        </div>
                    </div>
                </aside>
            </div>
        </Layout>
    );
};

export default CreatePostPage;
