import React from 'react';
import { Link } from 'react-router-dom';

const typeLabels = {
    debug_diary: 'Debug Diary',
    build_log: 'Build Log',
    code_snippet: 'Code Snippet',
    tech_stack: 'Tech Stack',
    peer_review: 'Peer Review'
};

const CodeCard = ({ entry }) => {
    const formatDate = (value) => {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString();
    };

    const typeLabel = typeLabels[entry.type] || 'Code';

    return (
        <article className="code-card animate-fade-in">
            <div className="code-card-header">
                <span className="code-chip code-chip--accent">{typeLabel}</span>
                <span className="code-card-date">{formatDate(entry.created_at)}</span>
            </div>
            <Link to={`/code/entries/${entry.id}`} className="code-card-title">
                {entry.title}
            </Link>
            {entry.summary && <p className="code-card-summary">{entry.summary}</p>}
            {!entry.summary && entry.excerpt && <p className="code-card-summary">{entry.excerpt.replace(/<[^>]*>/g, '').trim()}</p>}
            {entry.tags && entry.tags.length > 0 && (
                <div className="code-card-tags">
                    {entry.tags.map((tag) => (
                        <span key={`${entry.id}-${tag}`} className="code-chip">{tag}</span>
                    ))}
                </div>
            )}
            <div className="code-card-footer">
                <span className="code-card-author">{entry.owner_name || 'Unknown'}</span>
                <Link to={`/code/entries/${entry.id}`} className="code-card-link">
                    View
                </Link>
            </div>
        </article>
    );
};

export default CodeCard;
