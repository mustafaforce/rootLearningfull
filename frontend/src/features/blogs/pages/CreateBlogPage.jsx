import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const CreateBlogPage = () => {
    const navigate = useNavigate();
    const { token } = useUser();
    const { notify } = useToast();
    const [loading, setLoading] = useState(false);
    const [uploadingCover, setUploadingCover] = useState(false);
    const [errors, setErrors] = useState({});
    const [linkErrors, setLinkErrors] = useState([]);
    const [formError, setFormError] = useState('');
    const [pendingCoverFile, setPendingCoverFile] = useState(null);
    const [links, setLinks] = useState([]);
    const [formData, setFormData] = useState({
        title: '',
        cover_url: '',
        content: ''
    });

    const totalChars = formData.content.length;

    const handleChange = (event) => {
        setFormData({ ...formData, [event.target.name]: event.target.value });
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

    const handleCoverSelect = (file) => {
        if (!file) return;
        setPendingCoverFile(file);
    };

    const handleRemovePendingCover = () => {
        setPendingCoverFile(null);
    };

    const handleAddLink = () => {
        setLinks((prev) => ([...prev, { label: '', url: '' }]));
    };

    const handleRemoveLink = (index) => {
        setLinks((prev) => prev.filter((_, idx) => idx !== index));
        setLinkErrors((prev) => prev.filter((_, idx) => idx !== index));
    };

    const handleLinkChange = (index, field, value) => {
        setLinks((prev) => prev.map((link, idx) => (
            idx === index ? { ...link, [field]: value } : link
        )));
    };

    const validate = () => {
        const nextErrors = {};
        const nextLinkErrors = links.map(() => ({}));

        if (!formData.title.trim()) {
            nextErrors.title = 'Title is required';
        }
        if (!formData.content.trim()) {
            nextErrors.content = 'Content is required';
        }
        if (!pendingCoverFile && formData.cover_url && !isValidUrl(formData.cover_url)) {
            nextErrors.cover_url = 'Enter a valid cover URL';
        }

        links.forEach((link, idx) => {
            const label = link.label.trim();
            const url = link.url.trim();
            if (!label && !url) {
                return;
            }
            if (!label) {
                nextLinkErrors[idx].label = 'Label required';
            }
            if (!url) {
                nextLinkErrors[idx].url = 'URL required';
            } else if (!isValidUrl(url)) {
                nextLinkErrors[idx].url = 'Enter a valid URL';
            }
        });

        setErrors(nextErrors);
        setLinkErrors(nextLinkErrors);
        return Object.keys(nextErrors).length === 0 && nextLinkErrors.every((err) => Object.keys(err).length === 0);
    };

    const cleanedLinks = useMemo(() => (
        links
            .map((link, idx) => ({
                label: link.label.trim(),
                url: link.url.trim(),
                position: idx
            }))
            .filter((link) => link.label && link.url)
    ), [links]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setFormError('');
        if (!validate()) {
            return;
        }

        setLoading(true);
        try {
            let coverUrl = formData.cover_url.trim();
            if (pendingCoverFile) {
                setUploadingCover(true);
                const response = await api.upload('/uploads?kind=image', pendingCoverFile, token);
                coverUrl = response.url || '';
                setPendingCoverFile(null);
                setUploadingCover(false);
            }

            const payload = {
                title: formData.title.trim(),
                content: formData.content.trim(),
                cover_url: coverUrl,
                links: cleanedLinks
            };

            const response = await api.post('/blogs', payload, token);
            notify('Blog published!', { type: 'success' });
            navigate(`/blogs/${response.id}`);
        } catch (err) {
            setFormError(err.message);
            notify(err.message, { type: 'error' });
        } finally {
            setLoading(false);
            setUploadingCover(false);
        }
    };

    return (
        <Layout contentClassName="main-content--full">
            <div className="create-layout blog-form-layout">
                <section className="create-main">
                    <div className="create-hero blog-form-hero">
                        <div>
                            <div className="create-kicker">Write a blog</div>
                            <h1 className="create-title">Share your long-form story</h1>
                            <p className="create-subtitle">Draft a thoughtful post and publish it to the community.</p>
                        </div>
                        <div className="create-hero-actions">
                            <Button type="button" variant="secondary" onClick={() => navigate('/blogs')}>
                                Back to blogs
                            </Button>
                        </div>
                    </div>

                    <div className="create-card blog-form-card">
                        <form onSubmit={handleSubmit} className="create-form">
                            {formError && <div className="form-error">{formError}</div>}

                            <div className="create-section">
                                <div className="create-section-header">
                                    <h2>Core details</h2>
                                    <p>Set the tone and title for your blog.</p>
                                </div>
                                <Input
                                    label="Title"
                                    id="blog-title"
                                    name="title"
                                    placeholder="e.g., The framework I wish I had before" 
                                    value={formData.title}
                                    onChange={handleChange}
                                    error={errors.title}
                                    required
                                />
                                <Input
                                    label="Cover image URL (optional)"
                                    id="blog-cover-url"
                                    name="cover_url"
                                    placeholder="https://"
                                    value={formData.cover_url}
                                    onChange={handleChange}
                                    error={errors.cover_url}
                                />
                                <div className="blog-cover-upload">
                                    <label className="label">Or upload a cover</label>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="input-file"
                                        onChange={(event) => handleCoverSelect(event.target.files?.[0])}
                                        disabled={uploadingCover}
                                    />
                                    {pendingCoverFile && (
                                        <div className="blog-cover-file">
                                            <span>{pendingCoverFile.name}</span>
                                            <button type="button" className="blog-link-remove" onClick={handleRemovePendingCover}>Remove</button>
                                        </div>
                                    )}
                                    <p className="input-hint">We recommend a landscape image for the best layout.</p>
                                </div>
                            </div>

                            <div className="create-section">
                                <div className="create-section-header">
                                    <h2>Helpful links</h2>
                                    <p>Add references, resources, or project links (optional).</p>
                                </div>
                                <div className="blog-links-list">
                                    {links.length === 0 && (
                                        <div className="blog-links-empty">No links added yet.</div>
                                    )}
                                    {links.map((link, idx) => (
                                        <div className="blog-link-row" key={`link-${idx}`}>
                                            <div className="blog-link-fields">
                                                <div>
                                                    <input
                                                        className={`input ${linkErrors[idx]?.label ? 'input-error' : ''}`}
                                                        placeholder="Label"
                                                        value={link.label}
                                                        onChange={(event) => handleLinkChange(idx, 'label', event.target.value)}
                                                    />
                                                    {linkErrors[idx]?.label && <span className="error-text">{linkErrors[idx].label}</span>}
                                                </div>
                                                <div>
                                                    <input
                                                        className={`input ${linkErrors[idx]?.url ? 'input-error' : ''}`}
                                                        placeholder="https://"
                                                        value={link.url}
                                                        onChange={(event) => handleLinkChange(idx, 'url', event.target.value)}
                                                    />
                                                    {linkErrors[idx]?.url && <span className="error-text">{linkErrors[idx].url}</span>}
                                                </div>
                                            </div>
                                            <button type="button" className="blog-link-remove" onClick={() => handleRemoveLink(idx)}>
                                                Remove
                                            </button>
                                        </div>
                                    ))}
                                </div>
                                <Button type="button" variant="secondary" size="sm" onClick={handleAddLink}>
                                    Add a link
                                </Button>
                            </div>

                            <div className="create-section">
                                <div className="create-section-header">
                                    <h2>Content</h2>
                                    <p>Write your long-form post. Line breaks will be preserved.</p>
                                </div>
                                <div className="form-group">
                                    <textarea
                                        name="content"
                                        className={`input blog-content-input ${errors.content ? 'input-error' : ''}`}
                                        rows="12"
                                        placeholder="Start writing your blog here..."
                                        value={formData.content}
                                        onChange={handleChange}
                                    />
                                    <div className="create-helper-row">
                                        {errors.content && <span className="error-text">{errors.content}</span>}
                                        <span className="create-counter">{totalChars} characters</span>
                                    </div>
                                </div>
                            </div>

                            <div className="create-actions">
                                <Button type="submit" disabled={loading || uploadingCover}>
                                    {loading ? 'Publishing...' : 'Publish blog'}
                                </Button>
                                <Button type="button" variant="ghost" onClick={() => navigate('/blogs')}>
                                    Cancel
                                </Button>
                            </div>
                        </form>
                    </div>
                </section>

                <aside className="create-sidebar blog-form-sidebar">
                    <div className="create-panel">
                        <h3>Before you publish</h3>
                        <ul>
                            <li className={formData.title.trim() ? 'done' : ''}>Add a clear title</li>
                            <li className={formData.content.trim() ? 'done' : ''}>Write your full story</li>
                            <li className={cleanedLinks.length ? 'done' : ''}>Optional resources</li>
                        </ul>
                    </div>
                    <div className="create-panel">
                        <h3>Preview</h3>
                        <div className="create-preview">
                            <div className="create-preview-title">{formData.title || 'Untitled blog'}</div>
                            <div className="create-preview-meta">
                                <span>{totalChars} chars</span>
                                <span>{cleanedLinks.length} links</span>
                            </div>
                        </div>
                    </div>
                </aside>
            </div>
        </Layout>
    );
};

export default CreateBlogPage;
