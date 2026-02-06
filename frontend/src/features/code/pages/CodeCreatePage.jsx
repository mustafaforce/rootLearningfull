import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import RichTextEditor from '../../../components/ui/RichTextEditor';
import CodeBlockEditor from '../components/CodeBlockEditor';
import TagInput from '../components/TagInput';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const typeOptions = [
    { value: 'debug_diary', label: 'Debug Diary' },
    { value: 'build_log', label: 'Build Log' },
    { value: 'code_snippet', label: 'Code Snippet' },
    { value: 'tech_stack', label: 'Tech Stack Collection' },
    { value: 'peer_review', label: 'Peer Review Thread' }
];

const CodeCreatePage = () => {
    const navigate = useNavigate();
    const { token } = useUser();
    const { notify } = useToast();
    const [loading, setLoading] = useState(false);
    const [formError, setFormError] = useState('');
    const [errors, setErrors] = useState({});
    const [tags, setTags] = useState([]);
    const [blocks, setBlocks] = useState([]);
    const [formData, setFormData] = useState({
        type: 'debug_diary',
        title: '',
        summary: '',
        body_html: ''
    });

    const bodyText = useMemo(() => formData.body_html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim(), [formData.body_html]);

    const handleChange = (event) => {
        setFormData({ ...formData, [event.target.name]: event.target.value });
    };

    const validate = () => {
        const nextErrors = {};
        if (!formData.title.trim()) {
            nextErrors.title = 'Title is required';
        }
        if (!bodyText) {
            nextErrors.body_html = 'Content is required';
        }
        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setFormError('');
        if (!validate()) return;

        setLoading(true);
        try {
            const payload = {
                type: formData.type,
                title: formData.title.trim(),
                summary: formData.summary.trim(),
                body_html: formData.body_html,
                tags,
                blocks: blocks.map((block, idx) => ({
                    language: block.language,
                    code_text: block.code_text,
                    position: idx
                }))
            };

            const response = await api.post('/code/entries', payload, token);
            notify('Code entry created!', { type: 'success' });
            navigate(`/code/entries/${response.id}`);
        } catch (err) {
            setFormError(err.message);
            notify(err.message, { type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout contentClassName="main-content--full">
            <div className="code-create">
                    <div className="code-create-header">
                    <div>
                        <div className="code-kicker">Create Code</div>
                        <h1>Share with developers</h1>
                        <p>Pick a type, add rich context, and attach code blocks.</p>
                    </div>
                    <Button type="button" variant="secondary" onClick={() => navigate('/code/before-zero')}>
                        Back to Code
                    </Button>
                </div>

                <form className="code-create-form" onSubmit={handleSubmit}>
                    {formError && <div className="form-error">{formError}</div>}

                    <div className="code-create-section">
                        <label className="label">Type</label>
                        <select
                            className="input"
                            name="type"
                            value={formData.type}
                            onChange={handleChange}
                        >
                            {typeOptions.map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                        </select>
                    </div>

                    <Input
                        label="Title"
                        name="title"
                        value={formData.title}
                        onChange={handleChange}
                        error={errors.title}
                        placeholder="e.g., Postgres deadlock fix"
                        required
                    />

                    <Input
                        label="Summary (optional)"
                        name="summary"
                        value={formData.summary}
                        onChange={handleChange}
                        placeholder="Short summary for the list view"
                    />

                    <div className="code-create-section">
                        <label className="label">Body</label>
                        <RichTextEditor
                            value={formData.body_html}
                            onChange={(value) => setFormData((prev) => ({ ...prev, body_html: value }))}
                            placeholder="Write your story or explanation here..."
                        />
                        {errors.body_html && <span className="error-text">{errors.body_html}</span>}
                    </div>

                    <div className="code-create-section">
                        <CodeBlockEditor blocks={blocks} onChange={setBlocks} />
                    </div>

                    <div className="code-create-section">
                        <label className="label">Tags</label>
                        <TagInput tags={tags} onChange={setTags} />
                    </div>

                    <div className="code-create-actions">
                        <Button type="submit" disabled={loading}>{loading ? 'Creating...' : 'Create entry'}</Button>
                        <Button type="button" variant="ghost" onClick={() => navigate('/code/before-zero')}>Cancel</Button>
                    </div>
                </form>
            </div>
        </Layout>
    );
};

export default CodeCreatePage;
