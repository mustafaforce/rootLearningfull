import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import CodeCard from '../components/CodeCard';
import { api } from '../../../lib/api';
import { useUser } from '../../../lib/UserContext';

const BeforeZeroPage = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const { token } = useUser();
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [tag, setTag] = useState(searchParams.get('tag') || '');
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const pageSize = 12;

    const fetchEntries = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        setError('');

        try {
            const params = new URLSearchParams();
            params.set('limit', pageSize);
            params.set('offset', Math.max(0, offsetValue));
            if (tag.trim()) {
                params.set('tag', tag.trim().toLowerCase());
            }
            const data = await api.get(`/code/entries?${params.toString()}`, token);
            const next = data || [];
            if (append) {
                setEntries((prev) => [...prev, ...next]);
            } else {
                setEntries(next);
            }
            setOffset(offsetValue + next.length);
            setHasMore(next.length === pageSize);
        } catch (err) {
            setError(err.message);
        } finally {
            if (append) {
                setLoadingMore(false);
            } else {
                setLoading(false);
            }
        }
    }, [pageSize, tag, token]);

    useEffect(() => {
        fetchEntries({ append: false, offsetValue: 0 });
    }, [fetchEntries]);

    const handleTagSubmit = (event) => {
        event.preventDefault();
        const nextTag = tag.trim();
        const nextParams = new URLSearchParams(searchParams);
        if (nextTag) {
            nextParams.set('tag', nextTag);
        } else {
            nextParams.delete('tag');
        }
        setSearchParams(nextParams);
        fetchEntries({ append: false, offsetValue: 0 });
    };

    const handleClearTag = () => {
        setTag('');
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('tag');
        setSearchParams(nextParams);
        fetchEntries({ append: false, offsetValue: 0 });
    };

    return (
        <Layout contentClassName="main-content--full">
            <div className="code-feed">
                <section className="code-hero">
                    <div>
                        <div className="code-kicker">Before Zero</div>
                        <h1>Before Zero</h1>
                        <p>A calm feed of every code entry, from debug diaries to peer reviews.</p>
                    </div>
                    <div className="code-hero-actions">
                        <Link to="/code/new">
                            <Button>Create Code</Button>
                        </Link>
                        <Link to="/code/questions" className="code-hero-link">Visit Q&A</Link>
                    </div>
                </section>

                <form className="code-filter" onSubmit={handleTagSubmit}>
                    <Input
                        label="Filter by tag"
                        name="tag"
                        placeholder="e.g., go, react, sql"
                        value={tag}
                        onChange={(event) => setTag(event.target.value)}
                    />
                    <div className="code-filter-actions">
                        <Button type="submit" size="sm">Apply</Button>
                        <Button type="button" variant="ghost" size="sm" onClick={handleClearTag}>Clear</Button>
                    </div>
                </form>

                {loading ? (
                    <div className="code-empty">Loading entries...</div>
                ) : error ? (
                    <div className="code-empty code-empty--error">{error}</div>
                ) : entries.length === 0 ? (
                    <div className="code-empty">
                        <p>No entries yet.</p>
                        <Link to="/code/new">
                            <Button variant="secondary" size="sm">Create the first entry</Button>
                        </Link>
                    </div>
                ) : (
                    <div className="code-list-grid">
                        {entries.map((entry) => (
                            <CodeCard key={entry.id} entry={entry} />
                        ))}
                    </div>
                )}

                {hasMore && !loading && !error && (
                    <div className="code-load-more">
                        <Button type="button" variant="secondary" onClick={() => fetchEntries({ append: true, offsetValue: offset })} disabled={loadingMore}>
                            {loadingMore ? 'Loading...' : 'Load more'}
                        </Button>
                    </div>
                )}
            </div>
        </Layout>
    );
};

export default BeforeZeroPage;
