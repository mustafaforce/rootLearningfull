import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import CodeCard from '../components/CodeCard';
import { api } from '../../../lib/api';
import { useUser } from '../../../lib/UserContext';

const CodeSavedPage = () => {
    const { token } = useUser();
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const pageSize = 12;

    const fetchSaved = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        setError('');

        try {
            const data = await api.get(`/code/entries/saved?limit=${pageSize}&offset=${offsetValue}`, token);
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
    }, [pageSize, token]);

    useEffect(() => {
        fetchSaved({ append: false, offsetValue: 0 });
    }, [fetchSaved]);

    return (
        <Layout contentClassName="main-content--full">
            <div className="code-list-page">
                <div className="code-list-header">
                    <div>
                        <h1>Saved Code</h1>
                        <p>Your bookmarked code entries, all in one place.</p>
                    </div>
                    <Link to="/code/new">
                        <Button>Create Code</Button>
                    </Link>
                </div>

                {loading ? (
                    <div className="code-empty">Loading saved entries...</div>
                ) : error ? (
                    <div className="code-empty code-empty--error">{error}</div>
                ) : entries.length === 0 ? (
                    <div className="code-empty">
                        <p>No saved entries yet.</p>
                        <Link to="/code/before-zero">
                            <Button variant="secondary" size="sm">Explore Code</Button>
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
                        <Button type="button" variant="secondary" onClick={() => fetchSaved({ append: true, offsetValue: offset })} disabled={loadingMore}>
                            {loadingMore ? 'Loading...' : 'Load more'}
                        </Button>
                    </div>
                )}
            </div>
        </Layout>
    );
};

export default CodeSavedPage;
