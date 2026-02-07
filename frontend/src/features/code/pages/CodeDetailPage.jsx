import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import { api } from '../../../lib/api';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const typeLabels = {
    debug_diary: 'Debug Diary',
    build_log: 'Build Log',
    code_snippet: 'Code Snippet',
    tech_stack: 'Tech Stack',
    peer_review: 'Peer Review'
};

const reactionOptions = [
    { id: 'helpful', label: 'Helpful' },
    { id: 'inspiring', label: 'Inspiring' },
    { id: 'tried_it', label: 'Tried it' }
];

const CodeDetailPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { token } = useUser();
    const { notify } = useToast();
    const [entry, setEntry] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [reacting, setReacting] = useState('');

    useEffect(() => {
        const fetchEntry = async () => {
            setLoading(true);
            setError('');
            try {
                const data = await api.get(`/code/entries/${id}`, token);
                setEntry(data);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchEntry();
    }, [id, token]);

    const formatDate = (value) => {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString();
    };

    if (loading) {
        return (
            <Layout contentClassName="main-content--full">
                <div className="code-empty">Loading entry...</div>
            </Layout>
        );
    }

    if (error || !entry) {
        return (
            <Layout contentClassName="main-content--full">
                <div className="code-empty code-empty--error">{error || 'Entry not found.'}</div>
            </Layout>
        );
    }

    const handleToggleSave = async () => {
        if (!entry || saving) return;
        setSaving(true);
        try {
            const result = await api.post(`/code/entries/${entry.id}/save`, {}, token);
            setEntry((prev) => (prev ? { ...prev, saved: Boolean(result?.saved) } : prev));
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleReaction = async (reactionType) => {
        if (!entry || reacting) return;
        setReacting(reactionType);
        try {
            const result = await api.post(`/code/entries/${entry.id}/reactions`, { type: reactionType }, token);
            setEntry((prev) => (prev
                ? { ...prev, reactions: result?.reactions || prev.reactions, user_reaction: result?.user_reaction || '' }
                : prev
            ));
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setReacting('');
        }
    };

    const reactions = entry.reactions || { helpful: 0, inspiring: 0, tried_it: 0 };

    return (
        <Layout contentClassName="main-content--full">
            <div className="code-detail">
                <div className="code-detail-nav">
                    <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
                        Back
                    </Button>
                    <div className="code-detail-actions">
                        <Button type="button" variant="secondary" onClick={handleToggleSave} disabled={saving}>
                            {entry.saved ? 'Saved' : 'Save'}
                        </Button>
                        <Link to="/code/new" className="code-detail-link">Create Code</Link>
                    </div>
                </div>

                <div className="code-detail-header">
                    <span className="code-chip code-chip--accent">{typeLabels[entry.type] || 'Code'}</span>
                    <h1>{entry.title}</h1>
                    <div className="code-detail-meta">
                        <span>{entry.owner_name || 'Unknown'}</span>
                        <span>{formatDate(entry.created_at)}</span>
                    </div>
                    {entry.tags && entry.tags.length > 0 && (
                        <div className="code-detail-tags">
                            {entry.tags.map((tag) => (
                                <span key={tag} className="code-chip">{tag}</span>
                            ))}
                        </div>
                    )}
                </div>

                <div className="reaction-bar code-reaction-bar">
                    {reactionOptions.map((option) => (
                        <button
                            key={option.id}
                            type="button"
                            className={`reaction-chip${entry.user_reaction === option.id ? ' is-active' : ''}`}
                            onClick={() => handleReaction(option.id)}
                            disabled={reacting === option.id}
                        >
                            {option.label}
                            <span className="reaction-chip-count">{reactions[option.id]}</span>
                        </button>
                    ))}
                </div>

                {entry.summary && (
                    <div className="code-detail-summary">
                        {entry.summary}
                    </div>
                )}

                <article className="code-detail-body" dangerouslySetInnerHTML={{ __html: entry.body_html }} />

                {entry.blocks && entry.blocks.length > 0 && (
                    <div className="code-detail-blocks">
                        <h2>Code Blocks</h2>
                        {entry.blocks.map((block) => (
                            <div key={block.id || `${block.language}-${block.position}`} className="code-block">
                                <div className="code-block-label">{block.language}</div>
                                <pre><code>{block.code_text}</code></pre>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </Layout>
    );
};

export default CodeDetailPage;
