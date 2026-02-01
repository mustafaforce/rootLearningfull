import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';

const EditPostPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { notify } = useToast();
    const [loading, setLoading] = useState(false);
    const [pageLoading, setPageLoading] = useState(true);
    const [uploadingCover, setUploadingCover] = useState(false);
    const [uploadingAssets, setUploadingAssets] = useState(false);
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [assets, setAssets] = useState([]);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        source_url: '',
        cover_url: '',
        episode_count: '',
        category: ''
    });

    useEffect(() => {
        const fetchPost = async () => {
            try {
                const token = localStorage.getItem('token');
                const data = await api.get(`/posts/${id}`, token);
                setFormData({
                    title: data.title || '',
                    description: data.description || '',
                    source_url: data.source_url || '',
                    cover_url: data.cover_url || '',
                    episode_count: data.episode_count || '',
                    category: data.category || ''
                });
                setAssets(data.assets || []);
            } catch (err) {
                setFormError(err.message);
            } finally {
                setPageLoading(false);
            }
        };

        fetchPost();
    }, [id]);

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
        if (!isValidUrl(formData.cover_url)) {
            nextErrors.cover_url = 'Enter a valid URL';
        }
        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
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

    const handleAttachmentsChange = async (e) => {
        const input = e.target;
        const files = Array.from(input.files || []);
        if (!files.length) return;
        setUploadingAssets(true);
        try {
            const token = localStorage.getItem('token');
            const uploaded = [];
            for (const file of files) {
                const result = await api.upload(`/posts/${id}/assets`, file, token);
                uploaded.push(result);
            }
            setAssets((prev) => [...uploaded, ...prev]);
            notify('Resources uploaded.', { type: 'success' });
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setUploadingAssets(false);
            input.value = '';
        }
    };

    const formatFileSize = (size) => {
        if (!Number.isFinite(size) || size <= 0) return '0 B';
        const units = ['B', 'KB', 'MB', 'GB'];
        let idx = 0;
        let value = size;
        while (value >= 1024 && idx < units.length - 1) {
            value /= 1024;
            idx += 1;
        }
        return `${value.toFixed(value >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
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
            const payload = {
                ...formData,
                episode_count: formData.episode_count === '' ? 0 : Number(formData.episode_count)
            };
            await api.put(`/posts/${id}`, payload, token);
            notify('Race updated!', { type: 'success' });
            navigate(`/posts/${id}`);
        } catch (err) {
            setFormError(err.message);
            notify(err.message, { type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    if (pageLoading) {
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
                    <h1 className="page-title">Edit Race</h1>
                    <p className="page-subtitle">Update details to keep your race current.</p>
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
                            placeholder="Optional (e.g., 24)"
                            value={formData.episode_count}
                            onChange={handleChange}
                            error={errors.episode_count}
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
                            className="input"
                            rows="4"
                            placeholder="What is this learning race about?"
                            value={formData.description}
                            onChange={handleChange}
                            style={{ resize: 'vertical' }}
                        />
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

                    <div className="form-group">
                        <label className="label">Resources (Optional)</label>
                        <input
                            type="file"
                            multiple
                            accept="image/*,.pdf,.ppt,.pptx,.xls,.xlsx"
                            className="input-file"
                            onChange={handleAttachmentsChange}
                            disabled={uploadingAssets}
                        />
                        <div className="input-hint">
                            {uploadingAssets ? 'Uploading resources...' : 'Upload PDFs, slides, spreadsheets, or extra images.'}
                        </div>
                        {assets.length ? (
                            <div className="asset-list">
                                {assets.map((asset) => (
                                    <a key={asset.id || asset.file_url} href={asset.file_url} target="_blank" rel="noopener noreferrer" className="asset-link">
                                        <span className="asset-name">{asset.file_name}</span>
                                        <span className="asset-meta">{formatFileSize(asset.size_bytes)}</span>
                                    </a>
                                ))}
                            </div>
                        ) : (
                            <div className="input-hint">No resources uploaded yet.</div>
                        )}
                    </div>

                    <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
                        <Button type="submit" disabled={loading || uploadingAssets} style={{ flex: 1 }}>
                            {loading || uploadingAssets ? 'Saving...' : 'Save Changes'}
                        </Button>
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => navigate(`/posts/${id}`)}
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

export default EditPostPage;
