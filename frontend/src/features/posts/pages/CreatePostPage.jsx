import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import RichTextEditor from '../../../components/ui/RichTextEditor';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const CreatePostPage = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [searchParams] = useSearchParams();
    const paramType = searchParams.get('type');
    const initialType = paramType === 'blog' || location.pathname.startsWith('/blogs') ? 'blog' : 'race';
    const [shareType, setShareType] = useState(initialType);
    const [loading, setLoading] = useState(false);
    const [uploadingCover, setUploadingCover] = useState(false);
    const [uploadingAssets, setUploadingAssets] = useState(false);
    const [errors, setErrors] = useState({});
    const [blogErrors, setBlogErrors] = useState({});
    const [blogLinkErrors, setBlogLinkErrors] = useState([]);
    const [formError, setFormError] = useState('');
    const [attachments, setAttachments] = useState([]);
    const [pendingCoverFile, setPendingCoverFile] = useState(null);
    const [pendingBlogCoverFile, setPendingBlogCoverFile] = useState(null);
    const [blogLinks, setBlogLinks] = useState([]);
    const [blogContent, setBlogContent] = useState('');
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        source_type: 'other',
        source_url: '',
        cover_url: '',
        episode_count: '',
        category: ''
    });
    const [blogData, setBlogData] = useState({
        title: '',
        cover_url: ''
    });
    const { notify } = useToast();
    const { token } = useUser();

    const totalChars = formData.description.length;
    const blogText = useMemo(() => blogContent.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim(), [blogContent]);
    const blogCharCount = blogText.length;

    const isRaceValid = useMemo(() => {
        const episodeCount = formData.episode_count === '' ? null : Number(formData.episode_count);
        const isEpisodeValid = formData.episode_count === '' || (Number.isFinite(episodeCount) && episodeCount > 0);
        return Boolean(
            formData.title.trim() &&
            formData.category.trim() &&
            isEpisodeValid &&
            formData.source_url.trim()
        );
    }, [formData]);

    const isBlogValid = useMemo(() => {
        return Boolean(blogData.title.trim() && blogText);
    }, [blogData.title, blogText]);

    const isValid = shareType === 'blog' ? isBlogValid : isRaceValid;

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleBlogChange = (e) => {
        setBlogData({ ...blogData, [e.target.name]: e.target.value });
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

    const validateRace = () => {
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

    const validateBlog = () => {
        const nextErrors = {};
        const nextLinkErrors = blogLinks.map(() => ({}));

        if (!blogData.title.trim()) {
            nextErrors.title = 'Title is required';
        }
        if (!blogText) {
            nextErrors.content = 'Content is required';
        }
        if (!pendingBlogCoverFile && blogData.cover_url && !isValidUrl(blogData.cover_url)) {
            nextErrors.cover_url = 'Enter a valid URL';
        }

        blogLinks.forEach((link, idx) => {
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

        setBlogErrors(nextErrors);
        setBlogLinkErrors(nextLinkErrors);
        return Object.keys(nextErrors).length === 0 && nextLinkErrors.every((err) => Object.keys(err).length === 0);
    };

    const handleCoverSelect = (file) => {
        if (!file) return;
        setPendingCoverFile(file);
    };

    const handleBlogCoverSelect = (file) => {
        if (!file) return;
        setPendingBlogCoverFile(file);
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

    const handleRemovePendingBlogCover = () => {
        setPendingBlogCoverFile(null);
    };

    const handleRemoveAttachment = (index) => {
        setAttachments((prev) => prev.filter((_, idx) => idx !== index));
    };

    const handleAddBlogLink = () => {
        setBlogLinks((prev) => [...prev, { label: '', url: '' }]);
    };

    const handleRemoveBlogLink = (index) => {
        setBlogLinks((prev) => prev.filter((_, idx) => idx !== index));
        setBlogLinkErrors((prev) => prev.filter((_, idx) => idx !== index));
    };

    const handleBlogLinkChange = (index, field, value) => {
        setBlogLinks((prev) => prev.map((link, idx) => (
            idx === index ? { ...link, [field]: value } : link
        )));
    };

    const cleanedBlogLinks = useMemo(() => (
        blogLinks
            .map((link, idx) => ({
                label: link.label.trim(),
                url: link.url.trim(),
                position: idx
            }))
            .filter((link) => link.label && link.url)
    ), [blogLinks]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setFormError('');

        try {
            if (shareType === 'blog') {
                if (!validateBlog()) {
                    setLoading(false);
                    return;
                }

                let coverUrl = blogData.cover_url.trim();
                if (pendingBlogCoverFile) {
                    setUploadingCover(true);
                    const response = await api.upload('/uploads?kind=image', pendingBlogCoverFile, token);
                    coverUrl = response.url || '';
                    setPendingBlogCoverFile(null);
                    setUploadingCover(false);
                }

                const response = await api.post('/blogs', {
                    title: blogData.title.trim(),
                    content: blogContent,
                    cover_url: coverUrl,
                    links: cleanedBlogLinks
                }, token);

                notify('Blog published!', { type: 'success' });
                navigate(`/blogs/${response.id}`);
                return;
            }

            if (!validateRace()) {
                setLoading(false);
                return;
            }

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

    const heroKicker = shareType === 'blog' ? 'Write a blog' : 'Start a race';
    const heroTitle = shareType === 'blog' ? 'Share your long-form story' : 'Share Something';
    const heroSubtitle = shareType === 'blog'
        ? 'Use rich formatting to make your writing easy to skim.'
        : 'Set a clear goal, share the source, and invite others to learn with you.';

    return (
        <Layout>
            <div className="create-layout">
                <section className="create-main">
                    <div className="share-toggle" aria-label="Share options">
                        <button
                            type="button"
                            className={`share-toggle-button ${shareType === 'race' ? 'active' : ''}`}
                            onClick={() => setShareType('race')}
                        >
                            Share as Race
                        </button>
                        <button
                            type="button"
                            className={`share-toggle-button ${shareType === 'blog' ? 'active' : ''}`}
                            onClick={() => setShareType('blog')}
                        >
                            Share as Blog
                        </button>
                    </div>

                    <div className="create-hero">
                        <div>
                            <div className="create-kicker">{heroKicker}</div>
                            <h1 className="create-title">{heroTitle}</h1>
                            <p className="create-subtitle">{heroSubtitle}</p>
                        </div>
                        <div className="create-hero-actions">
                            <Button type="button" variant="secondary" onClick={() => navigate(shareType === 'blog' ? '/blogs' : '/')}> 
                                Back
                            </Button>
                        </div>
                    </div>

                    <div className="create-card">
                        <form onSubmit={handleSubmit} className="create-form">
                            {formError && <div className="form-error">{formError}</div>}

                            {shareType === 'race' ? (
                                <>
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
                                </>
                            ) : (
                                <>
                                    <div className="create-section">
                                        <div className="create-section-header">
                                            <h2>Blog details</h2>
                                            <p>Give your story a clear headline and cover.</p>
                                        </div>
                                        <Input
                                            label="Title"
                                            id="blog-title"
                                            name="title"
                                            placeholder="e.g., How I Learned Go in 30 Days"
                                            value={blogData.title}
                                            onChange={handleBlogChange}
                                            error={blogErrors.title}
                                            required
                                        />
                                        <Input
                                            label="Cover image URL (optional)"
                                            id="blog-cover-url"
                                            name="cover_url"
                                            placeholder="https://"
                                            value={blogData.cover_url}
                                            onChange={handleBlogChange}
                                            error={blogErrors.cover_url}
                                        />
                                        <div className="blog-cover-upload">
                                            <label className="label">Or upload a cover</label>
                                            <input
                                                type="file"
                                                accept="image/*"
                                                className="input-file"
                                                onChange={(event) => handleBlogCoverSelect(event.target.files?.[0])}
                                                disabled={uploadingCover}
                                            />
                                            {pendingBlogCoverFile && (
                                                <div className="blog-cover-file">
                                                    <span>{pendingBlogCoverFile.name}</span>
                                                    <button type="button" className="blog-link-remove" onClick={handleRemovePendingBlogCover}>Remove</button>
                                                </div>
                                            )}
                                            <p className="input-hint">We recommend a landscape image for the best layout.</p>
                                        </div>
                                    </div>

                                    <div className="create-section">
                                        <div className="create-section-header">
                                            <h2>Content</h2>
                                            <p>Use the toolbar for bold, italic, underline, lists, and size changes.</p>
                                        </div>
                                        <RichTextEditor
                                            value={blogContent}
                                            onChange={setBlogContent}
                                            placeholder="Start writing your blog here..."
                                        />
                                        <div className="create-helper-row">
                                            {blogErrors.content && <span className="error-text">{blogErrors.content}</span>}
                                            <span className="create-counter">{blogCharCount} characters</span>
                                        </div>
                                    </div>

                                    <div className="create-section">
                                        <div className="create-section-header">
                                            <h2>Helpful links</h2>
                                            <p>Add references, resources, or project links (optional).</p>
                                        </div>
                                        <div className="blog-links-list">
                                            {blogLinks.length === 0 && (
                                                <div className="blog-links-empty">No links added yet.</div>
                                            )}
                                            {blogLinks.map((link, idx) => (
                                                <div className="blog-link-row" key={`link-${idx}`}>
                                                    <div className="blog-link-fields">
                                                        <div>
                                                            <input
                                                                className={`input ${blogLinkErrors[idx]?.label ? 'input-error' : ''}`}
                                                                placeholder="Label"
                                                                value={link.label}
                                                                onChange={(event) => handleBlogLinkChange(idx, 'label', event.target.value)}
                                                            />
                                                            {blogLinkErrors[idx]?.label && <span className="error-text">{blogLinkErrors[idx].label}</span>}
                                                        </div>
                                                        <div>
                                                            <input
                                                                className={`input ${blogLinkErrors[idx]?.url ? 'input-error' : ''}`}
                                                                placeholder="https://"
                                                                value={link.url}
                                                                onChange={(event) => handleBlogLinkChange(idx, 'url', event.target.value)}
                                                            />
                                                            {blogLinkErrors[idx]?.url && <span className="error-text">{blogLinkErrors[idx].url}</span>}
                                                        </div>
                                                    </div>
                                                    <button type="button" className="blog-link-remove" onClick={() => handleRemoveBlogLink(idx)}>
                                                        Remove
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                        <Button type="button" variant="secondary" size="sm" onClick={handleAddBlogLink}>
                                            Add a link
                                        </Button>
                                    </div>
                                </>
                            )}

                            <div className="create-actions">
                                <Button type="submit" disabled={loading || uploadingAssets || uploadingCover || !isValid}>
                                    {loading || uploadingAssets || uploadingCover
                                        ? 'Sharing...'
                                        : shareType === 'blog'
                                            ? 'Publish Blog'
                                            : 'Share Race'}
                                </Button>
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => navigate(shareType === 'blog' ? '/blogs' : '/')}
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
                        {shareType === 'blog' ? (
                            <ul>
                                <li className={blogData.title.trim() ? 'done' : ''}>Clear, descriptive title</li>
                                <li className={blogText ? 'done' : ''}>Long-form content written</li>
                                <li className={pendingBlogCoverFile || blogData.cover_url.trim() ? 'done' : ''}>Cover added</li>
                                <li className={cleanedBlogLinks.length ? 'done' : ''}>Optional resources linked</li>
                            </ul>
                        ) : (
                            <ul>
                                <li className={formData.title.trim() ? 'done' : ''}>Clear, descriptive title</li>
                                <li className={formData.category.trim() ? 'done' : ''}>Category selected</li>
                                <li className={Number(formData.episode_count) > 0 ? 'done' : ''}>Episode count added</li>
                                <li className={formData.source_url.trim() ? 'done' : ''}>Source URL linked</li>
                            </ul>
                        )}
                    </div>
                    <div className="create-panel">
                        <h3>Preview</h3>
                        {shareType === 'blog' ? (
                            <div className="create-preview">
                                <div className="create-preview-title">{blogData.title || 'Blog title'}</div>
                                <div className="create-preview-meta">
                                    <span>{blogCharCount} chars</span>
                                    <span>{cleanedBlogLinks.length} links</span>
                                </div>
                                <p>{blogText || 'Add a compelling story to inspire readers.'}</p>
                            </div>
                        ) : (
                            <div className="create-preview">
                                <div className="create-preview-title">{formData.title || 'Race title'}</div>
                                <div className="create-preview-meta">
                                    <span>{formData.category || 'Category'}</span>
                                    <span>{formData.episode_count ? `${formData.episode_count} episodes` : 'Episode count optional'}</span>
                                </div>
                                <p>{formData.description || 'Add a short description to help people understand the focus.'}</p>
                            </div>
                        )}
                    </div>
                </aside>
            </div>
        </Layout>
    );
};

export default CreatePostPage;
