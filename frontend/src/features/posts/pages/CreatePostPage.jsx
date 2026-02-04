import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const CreatePostPage = () => {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [uploadingCover, setUploadingCover] = useState(false);
    const [uploadingAssets, setUploadingAssets] = useState(false);
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [attachments, setAttachments] = useState([]);
    const [pendingCoverFile, setPendingCoverFile] = useState(null);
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
    const { token } = useUser();
    const totalChars = formData.description.length;
    const isValid = useMemo(() => {
        const episodeCount = formData.episode_count === '' ? null : Number(formData.episode_count);
        const isEpisodeValid = formData.episode_count === '' || (Number.isFinite(episodeCount) && episodeCount > 0);
        return Boolean(
            formData.title.trim() &&
            formData.category.trim() &&
            isEpisodeValid &&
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
        if (formData.episode_count !== '') {
            const episodeCount = Number(formData.episode_count);
            if (!Number.isFinite(episodeCount) || episodeCount <= 0) {
                nextErrors.episode_count = 'Episode count must be at least 1';
            }
        }
        if (!formData.source_url.trim()) {
            nextErrors.source_url = 'Source URL is required';
        } else if (!isValidUrl(formData.source_url)) {
            nextErrors.source_url = 'Enter a valid URL';
        }
        if (!pendingCoverFile && !isValidUrl(formData.cover_url)) {
            nextErrors.cover_url = 'Enter a valid URL';
        }
        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleCoverSelect = (file) => {
        if (!file) return;
        setPendingCoverFile(file);
    };

    const handleAttachmentsChange = (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        setAttachments((prev) => [...prev, ...files]);
        e.target.value = '';
    };

    const uploadAttachments = async (postId) => {
        if (!attachments.length) return;
        setUploadingAssets(true);
        try {
            for (const file of attachments) {
                await api.upload(`/posts/${postId}/assets`, file, token);
            }
        } finally {
            setUploadingAssets(false);
        }
    };

    const handleRemovePendingCover = () => {
        setPendingCoverFile(null);
    };

    const handleRemoveAttachment = (index) => {
        setAttachments((prev) => prev.filter((_, idx) => idx !== index));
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
            let coverUrl = formData.cover_url;
            if (pendingCoverFile) {
                setUploadingCover(true);
                const response = await api.upload('/uploads?kind=image', pendingCoverFile, token);
                coverUrl = response.url || '';
                setPendingCoverFile(null);
                setUploadingCover(false);
            }

            const response = await api.post('/posts', {
                ...formData,
                cover_url: coverUrl,
                episode_count: formData.episode_count === '' ? 0 : Number(formData.episode_count)
            }, token);
            let attachmentError = null;
            try {
                await uploadAttachments(response.id);
            } catch (err) {
                attachmentError = err;
            }
            sessionStorage.removeItem('home_state_v1');
            localStorage.removeItem('home_seen_posts_v1');
            setAttachments([]);
            notify('Race created!', { type: 'success' });
            if (attachmentError) {
                notify('Race created, but some files failed to upload.', { type: 'error' });
            }
            navigate(`/posts/${response.id}`);
        } catch (err) {
            setFormError(err.message);
            notify(err.message, { type: 'error' });
        } finally {
            setLoading(false);
            setUploadingCover(false);
            setUploadingAssets(false);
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
                                            placeholder="Optional (e.g., 24)"
                                            value={formData.episode_count}
                                            onChange={handleChange}
                                            error={errors.episode_count}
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
                                            {pendingCoverFile ? 'Cover image will upload when you create the race.' : 'Upload a cover image (jpg, png, webp, gif).'}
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
                                </div>
                            </div>

                            <div className="create-section">
                                <div className="create-section-header">
                                    <h2>Resources (Optional)</h2>
                                    <p>Upload PDFs, slides, spreadsheets, or extra images.</p>
                                </div>
                                <div className="form-group">
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/*,.pdf,.ppt,.pptx,.xls,.xlsx"
                                        className="input-file"
                                        onChange={handleAttachmentsChange}
                                        disabled={loading || uploadingAssets}
                                    />
                                    <div className="input-hint">
                                        {attachments.length ? `${attachments.length} file(s) ready to upload.` : 'No files selected.'}
                                    </div>
                                    {attachments.length > 0 && (
                                        <div className="asset-list">
                                            {attachments.map((file, index) => (
                                                <div key={`${file.name}-${index}`} className="asset-row asset-row--pending">
                                                    <div>
                                                        <div className="asset-name">{file.name}</div>
                                                        <div className="asset-meta">Ready to upload</div>
                                                    </div>
                                                    <button type="button" className="asset-remove" onClick={() => handleRemoveAttachment(index)}>
                                                        Remove
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="create-actions">
                                <Button type="submit" disabled={loading || uploadingAssets || uploadingCover || !isValid}>
                                    {loading || uploadingAssets || uploadingCover ? 'Creating...' : 'Create Race'}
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
                                <span>{formData.episode_count ? `${formData.episode_count} episodes` : 'Episode count optional'}</span>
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
