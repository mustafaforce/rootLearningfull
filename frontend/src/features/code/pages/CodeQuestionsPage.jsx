import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import RichTextEditor from '../../../components/ui/RichTextEditor';
import TagInput from '../components/TagInput';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const CodeQuestionsPage = () => {
    const { token } = useUser();
    const { notify } = useToast();
    const [questions, setQuestions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [tagFilter, setTagFilter] = useState('');
    const [formOpen, setFormOpen] = useState(false);
    const [formError, setFormError] = useState('');
    const [tags, setTags] = useState([]);
    const [formData, setFormData] = useState({ title: '', body_html: '' });

    const fetchQuestions = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const params = new URLSearchParams();
            if (tagFilter.trim()) {
                params.set('tag', tagFilter.trim().toLowerCase());
            }
            const data = await api.get(`/code/questions?${params.toString()}`, token);
            setQuestions(data || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [tagFilter, token]);

    useEffect(() => {
        fetchQuestions();
    }, [fetchQuestions]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setFormError('');
        if (!formData.title.trim() || !formData.body_html.replace(/<[^>]*>/g, '').trim()) {
            setFormError('Title and body are required.');
            return;
        }

        try {
            await api.post('/code/questions', {
                title: formData.title.trim(),
                body_html: formData.body_html,
                tags
            }, token);
            notify('Question posted!', { type: 'success' });
            setFormData({ title: '', body_html: '' });
            setTags([]);
            setFormOpen(false);
            fetchQuestions();
        } catch (err) {
            setFormError(err.message);
        }
    };

    return (
        <Layout contentClassName="main-content--full">
            <div className="code-questions">
                <div className="code-list-header">
                    <div>
                        <h1>Code Q&A</h1>
                        <p>Ask questions and help others debug faster.</p>
                    </div>
                    <Button type="button" onClick={() => setFormOpen((prev) => !prev)}>
                        {formOpen ? 'Close' : 'Ask a question'}
                    </Button>
                </div>

                {formOpen && (
                    <form className="code-question-form" onSubmit={handleSubmit}>
                        {formError && <div className="form-error">{formError}</div>}
                        <Input
                            label="Question title"
                            name="title"
                            value={formData.title}
                            onChange={(event) => setFormData((prev) => ({ ...prev, title: event.target.value }))}
                            placeholder="e.g., Why is my Go routine blocking?"
                        />
                        <div className="code-create-section">
                            <label className="label">Details</label>
                            <RichTextEditor
                                value={formData.body_html}
                                onChange={(value) => setFormData((prev) => ({ ...prev, body_html: value }))}
                                placeholder="Add context, code, or error logs."
                            />
                        </div>
                        <div className="code-create-section">
                            <label className="label">Tags</label>
                            <TagInput tags={tags} onChange={setTags} />
                        </div>
                        <div className="code-create-actions">
                            <Button type="submit">Post question</Button>
                        </div>
                    </form>
                )}

                <div className="code-filter">
                    <Input
                        label="Filter by tag"
                        name="tag"
                        placeholder="e.g., react, go"
                        value={tagFilter}
                        onChange={(event) => setTagFilter(event.target.value)}
                    />
                    <div className="code-filter-actions">
                        <Button type="button" size="sm" onClick={fetchQuestions}>Apply</Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setTagFilter('')}>Clear</Button>
                    </div>
                </div>

                {loading ? (
                    <div className="code-empty">Loading questions...</div>
                ) : error ? (
                    <div className="code-empty code-empty--error">{error}</div>
                ) : questions.length === 0 ? (
                    <div className="code-empty">
                        <p>No questions yet.</p>
                    </div>
                ) : (
                    <div className="code-question-list">
                        {questions.map((question) => (
                            <Link key={question.id} to={`/code/questions/${question.id}`} className="code-question-card">
                                <div>
                                    <h3>{question.title}</h3>
                                    <p>{question.body_html.replace(/<[^>]*>/g, '').slice(0, 140)}</p>
                                </div>
                                <div className="code-question-meta">
                                    <span>{question.answer_count || 0} answers</span>
                                    <span>{question.owner_name || 'Unknown'}</span>
                                </div>
                                {question.tags && question.tags.length > 0 && (
                                    <div className="code-card-tags">
                                        {question.tags.map((tag) => (
                                            <span key={`${question.id}-${tag}`} className="code-chip">{tag}</span>
                                        ))}
                                    </div>
                                )}
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </Layout>
    );
};

export default CodeQuestionsPage;
