import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import RichTextEditor from '../../../components/ui/RichTextEditor';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const CodeQuestionDetailPage = () => {
    const { id } = useParams();
    const { token } = useUser();
    const { notify } = useToast();
    const [question, setQuestion] = useState(null);
    const [answers, setAnswers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [answerBody, setAnswerBody] = useState('');
    const [answerError, setAnswerError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const fetchQuestion = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const data = await api.get(`/code/questions/${id}`, token);
            setQuestion(data?.question || null);
            setAnswers(data?.answers || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }, [id, token]);

    useEffect(() => {
        fetchQuestion();
    }, [fetchQuestion]);

    const answerText = useMemo(() => answerBody.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim(), [answerBody]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setAnswerError('');
        if (!answerText) {
            setAnswerError('Please add a response before posting.');
            return;
        }

        setSubmitting(true);
        try {
            await api.post(`/code/questions/${id}/answers`, { body_html: answerBody }, token);
            notify('Answer posted!', { type: 'success' });
            setAnswerBody('');
            fetchQuestion();
        } catch (err) {
            setAnswerError(err.message);
            notify(err.message, { type: 'error' });
        } finally {
            setSubmitting(false);
        }
    };

    const formatDate = (value) => {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString();
    };

    if (loading) {
        return (
            <Layout contentClassName="main-content--full">
                <div className="code-empty">Loading question...</div>
            </Layout>
        );
    }

    if (error || !question) {
        return (
            <Layout contentClassName="main-content--full">
                <div className="code-empty code-empty--error">{error || 'Question not found.'}</div>
            </Layout>
        );
    }

    return (
        <Layout contentClassName="main-content--full">
            <div className="code-question-detail">
                <div className="code-detail-nav">
                    <Link to="/code/questions" className="code-detail-link">Back to Q&A</Link>
                    <Link to="/code/new" className="code-detail-link">Create Code</Link>
                </div>

                <div className="code-question-header">
                    <span className="code-chip code-chip--accent">Q&A</span>
                    <h1>{question.title}</h1>
                    <div className="code-detail-meta">
                        <span>{question.owner_name || 'Unknown'}</span>
                        <span>{formatDate(question.created_at)}</span>
                        <span>{question.answer_count || answers.length} answers</span>
                    </div>
                    {question.tags && question.tags.length > 0 && (
                        <div className="code-detail-tags">
                            {question.tags.map((tag) => (
                                <span key={tag} className="code-chip">{tag}</span>
                            ))}
                        </div>
                    )}
                </div>

                <article className="code-question-body" dangerouslySetInnerHTML={{ __html: question.body_html }} />

                <section className="code-answer-section">
                    <div className="code-answer-header">
                        <h2>Answers</h2>
                        <span>{answers.length} total</span>
                    </div>
                    {answers.length === 0 ? (
                        <div className="code-empty">
                            <p>No answers yet. Be the first to reply.</p>
                        </div>
                    ) : (
                        <div className="code-answer-list">
                            {answers.map((answer) => (
                                <div key={answer.id} className="code-answer-card">
                                    <div className="code-answer-meta">
                                        <span>{answer.owner_name || 'Unknown'}</span>
                                        <span>{formatDate(answer.created_at)}</span>
                                    </div>
                                    <div className="code-answer-body" dangerouslySetInnerHTML={{ __html: answer.body_html }} />
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <form className="code-answer-form" onSubmit={handleSubmit}>
                    <h3>Post an answer</h3>
                    {answerError && <div className="form-error">{answerError}</div>}
                    <RichTextEditor
                        value={answerBody}
                        onChange={setAnswerBody}
                        placeholder="Share your fix, suggestions, or questions..."
                    />
                    <div className="code-create-actions">
                        <Button type="submit" disabled={submitting}>{submitting ? 'Posting...' : 'Post answer'}</Button>
                    </div>
                </form>
            </div>
        </Layout>
    );
};

export default CodeQuestionDetailPage;
