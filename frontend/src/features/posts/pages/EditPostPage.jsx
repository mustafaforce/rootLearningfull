import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const EditPostPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { notify } = useToast();
    const { token } = useUser();
    const [loading, setLoading] = useState(false);
    const [pageLoading, setPageLoading] = useState(true);
    const [uploadingCover, setUploadingCover] = useState(false);
    const [uploadingAssets, setUploadingAssets] = useState(false);
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [assets, setAssets] = useState([]);
    const [pendingCoverFile, setPendingCoverFile] = useState(null);
    const [pendingAssets, setPendingAssets] = useState([]);
    const [removingAssetIds, setRemovingAssetIds] = useState(() => new Set());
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
    }, [id, token]);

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
        const input = e.target;
        const files = Array.from(input.files || []);
        if (!files.length) return;
        setPendingAssets((prev) => [...files, ...prev]);
        input.value = '';
    };

    const handleRemovePendingCover = () => {
        setPendingCoverFile(null);
    };

    const handleRemovePendingAsset = (index) => {
        setPendingAssets((prev) => prev.filter((_, idx) => idx !== index));
    };

    const handleRemoveAsset = async (assetId) => {
        if (!assetId || removingAssetIds.has(assetId)) return;
        setRemovingAssetIds((prev) => new Set(prev).add(assetId));
        try {
            await api.delete(`/posts/${id}/assets/${assetId}`, token);
            setAssets((prev) => prev.filter((asset) => asset.id !== assetId));
            notify('Resource removed.', { type: 'success' });
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setRemovingAssetIds((prev) => {
                const next = new Set(prev);
                next.delete(assetId);
                return next;
            });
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
            let coverUrl = formData.cover_url;
            if (pendingCoverFile) {
                setUploadingCover(true);
                const response = await api.upload('/uploads?kind=image', pendingCoverFile, token);
                coverUrl = response.url || '';
                setPendingCoverFile(null);
                setUploadingCover(false);
            }

            if (pendingAssets.length) {
                setUploadingAssets(true);
                const uploaded = [];
                for (const file of pendingAssets) {
                    const result = await api.upload(`/posts/${id}/assets`, file, token);
                    uploaded.push(result);
                }
                setAssets((prev) => [...uploaded, ...prev]);
                setPendingAssets([]);
                setUploadingAssets(false);
            }

            const payload = {
                ...formData,
                cover_url: coverUrl,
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
            setUploadingCover(false);
            setUploadingAssets(false);
        }
    };

    if (pageLoading) {
        return (
            <Layout contentClassName="main-content--full">
                <div className="card card--wide skeleton-card">
                    <div className="skeleton skeleton-line skeleton-line--lg"></div>
                    <div className="skeleton skeleton-line"></div>
                    <div className="skeleton skeleton-line skeleton-line--sm"></div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout contentClassName="main-content--full">
            <div className="page-header">
                <div>
                    <h1 className="page-title">Edit Race</h1>
                    <p className="page-subtitle">Update details to keep your race current.</p>
                </div>
            </div>

            <div className="card card--wide edit-post-card animate-fade-in">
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
                        <label className="label">Resources (Optional)</label>
                        <input
                            type="file"
                            multiple
                            accept="image/*,.pdf,.ppt,.pptx,.xls,.xlsx"
                            className="input-file"
                            onChange={handleAttachmentsChange}
                            disabled={uploadingAssets || loading}
                        />
                        <div className="input-hint">
                            {pendingAssets.length ? 'Files will upload when you save.' : 'Upload PDFs, slides, spreadsheets, or extra images.'}
                        </div>
                        {pendingAssets.length > 0 && (
                            <div className="asset-list">
                                {pendingAssets.map((asset, index) => (
                                    <div key={`${asset.name}-${index}`} className="asset-row asset-row--pending">
                                        <div>
                                            <div className="asset-name">{asset.name}</div>
                                            <div className="asset-meta">Ready to upload</div>
                                        </div>
                                        <button type="button" className="asset-remove" onClick={() => handleRemovePendingAsset(index)}>
                                            Remove
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        {assets.length ? (
                            <div className="asset-list">
                                {assets.map((asset) => (
                                    <div key={asset.id || asset.file_url} className="asset-row">
                                        <a href={asset.file_url} target="_blank" rel="noopener noreferrer" className="asset-link asset-link--full">
                                            <span className="asset-name">{asset.file_name}</span>
                                            <span className="asset-meta">{formatFileSize(asset.size_bytes)}</span>
                                        </a>
                                        {asset.id && (
                                            <button
                                                type="button"
                                                className="asset-remove"
                                                onClick={() => handleRemoveAsset(asset.id)}
                                                disabled={removingAssetIds.has(asset.id)}
                                            >
                                                {removingAssetIds.has(asset.id) ? 'Removing...' : 'Remove'}
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            !pendingAssets.length && <div className="input-hint">No resources uploaded yet.</div>
                        )}
                    </div>

                    <div className="edit-post-actions">
                        <Button type="submit" disabled={loading || uploadingAssets || uploadingCover} style={{ flex: 1 }}>
                            {loading || uploadingAssets || uploadingCover ? 'Saving...' : 'Save Changes'}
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
