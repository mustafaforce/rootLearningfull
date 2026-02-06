import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import RichTextEditor from '../../../components/ui/RichTextEditor';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const EditBlogPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { token } = useUser();
    const { notify } = useToast();
    const [loading, setLoading] = useState(false);
    const [pageLoading, setPageLoading] = useState(true);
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

    useEffect(() => {
        const fetchBlog = async () => {
            try {
                const data = await api.get(`/blogs/${id}`, token);
                setFormData({
                    title: data.title || '',
                    cover_url: data.cover_url || '',
                    content: data.content || ''
                });
                setLinks(data.links || []);
            } catch (err) {
                setFormError(err.message);
            } finally {
                setPageLoading(false);
            }
        };

        fetchBlog();
    }, [id, token]);

    const contentText = useMemo(() => formData.content.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim(), [formData.content]);
    const totalChars = contentText.length;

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
        if (!contentText) {
            nextErrors.content = 'Content is required';
        }
        if (!pendingCoverFile && formData.cover_url && !isValidUrl(formData.cover_url)) {
            nextErrors.cover_url = 'Enter a valid cover URL';
        }

        links.forEach((link, idx) => {
            const label = (link.label || '').trim();
            const url = (link.url || '').trim();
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
                label: (link.label || '').trim(),
                url: (link.url || '').trim(),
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
                content: formData.content,
                cover_url: coverUrl,
                links: cleanedLinks
            };

            await api.put(`/blogs/${id}`, payload, token);
            notify('Blog updated!', { type: 'success' });
            navigate(`/blogs/${id}`);
        } catch (err) {
            setFormError(err.message);
            notify(err.message, { type: 'error' });
        } finally {
            setLoading(false);
            setUploadingCover(false);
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
            <div className="create-layout blog-form-layout">
                <section className="create-main">
                    <div className="create-hero blog-form-hero">
                        <div>
                            <div className="create-kicker">Edit blog</div>
                            <h1 className="create-title">Refine your story</h1>
                            <p className="create-subtitle">Update the content, links, and cover details.</p>
                        </div>
                        <div className="create-hero-actions">
                            <Button type="button" variant="secondary" onClick={() => navigate(`/blogs/${id}`)}>
                                Back to blog
                            </Button>
                        </div>
                    </div>

                    <div className="create-card blog-form-card">
                        <form onSubmit={handleSubmit} className="create-form">
                            {formError && <div className="form-error">{formError}</div>}

                            <div className="create-section">
                                <div className="create-section-header">
                                    <h2>Core details</h2>
                                    <p>Keep your blog headline sharp.</p>
                                </div>
                                <Input
                                    label="Title"
                                    id="edit-blog-title"
                                    name="title"
                                    placeholder="Blog title"
                                    value={formData.title}
                                    onChange={handleChange}
                                    error={errors.title}
                                    required
                                />
                                <Input
                                    label="Cover image URL (optional)"
                                    id="edit-blog-cover-url"
                                    name="cover_url"
                                    placeholder="https://"
                                    value={formData.cover_url}
                                    onChange={handleChange}
                                    error={errors.cover_url}
                                />
                                <div className="blog-cover-upload">
                                    <label className="label">Or upload a new cover</label>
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
                                </div>
                            </div>

                            <div className="create-section">
                                <div className="create-section-header">
                                    <h2>Helpful links</h2>
                                    <p>Refresh your references and resources.</p>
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
                                                        value={link.label || ''}
                                                        onChange={(event) => handleLinkChange(idx, 'label', event.target.value)}
                                                    />
                                                    {linkErrors[idx]?.label && <span className="error-text">{linkErrors[idx].label}</span>}
                                                </div>
                                                <div>
                                                    <input
                                                        className={`input ${linkErrors[idx]?.url ? 'input-error' : ''}`}
                                                        placeholder="https://"
                                                        value={link.url || ''}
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
                                    <p>Long-form writing with preserved line breaks.</p>
                                </div>
                                <RichTextEditor
                                    value={formData.content}
                                    onChange={(value) => setFormData((prev) => ({ ...prev, content: value }))}
                                    placeholder="Write your blog here..."
                                />
                                <div className="create-helper-row">
                                    {errors.content && <span className="error-text">{errors.content}</span>}
                                    <span className="create-counter">{totalChars} characters</span>
                                </div>
                            </div>

                            <div className="create-actions">
                                <Button type="submit" disabled={loading || uploadingCover}>
                                    {loading ? 'Saving...' : 'Save changes'}
                                </Button>
                                <Button type="button" variant="ghost" onClick={() => navigate(`/blogs/${id}`)}>
                                    Cancel
                                </Button>
                            </div>
                        </form>
                    </div>
                </section>

                <aside className="create-sidebar blog-form-sidebar">
                    <div className="create-panel">
                        <h3>Draft check</h3>
                        <ul>
                            <li className={formData.title.trim() ? 'done' : ''}>Title updated</li>
                            <li className={formData.content.trim() ? 'done' : ''}>Content updated</li>
                            <li className={cleanedLinks.length ? 'done' : ''}>Links refreshed</li>
                        </ul>
                    </div>
                </aside>
            </div>
        </Layout>
    );
};

export default EditBlogPage;
