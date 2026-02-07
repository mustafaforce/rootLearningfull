import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import CollectionCard from '../components/CollectionCard';
import { api } from '../../../lib/api';
import { useUser } from '../../../lib/UserContext';

const CollectionsPage = () => {
    const navigate = useNavigate();
    const { token } = useUser();
    const [collections, setCollections] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [offset, setOffset] = useState(0);
    const [hasMore, setHasMore] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const pageSize = 9;

    const fetchCollections = useCallback(async ({ append = false, offsetValue = 0 } = {}) => {
        if (append) {
            setLoadingMore(true);
        } else {
            setLoading(true);
        }
        setError('');

        try {
            const data = await api.get(`/collections?limit=${pageSize}&offset=${offsetValue}`, token);
            const next = data || [];
            if (append) {
                setCollections((prev) => [...prev, ...next]);
            } else {
                setCollections(next);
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
        fetchCollections({ append: false, offsetValue: 0 });
    }, [fetchCollections]);

    return (
        <Layout contentClassName="main-content--full">
            <div className="collections-page">
                <section className="collections-hero">
                    <div>
                        <span className="collections-kicker">Curated sets</span>
                        <h1>Content Collections</h1>
                        <p>Bundle races, blogs, and code into a single shareable link.</p>
                    </div>
                    <div className="collections-hero-actions">
                        <Button type="button" onClick={() => navigate('/collections/new')}>
                            New collection
                        </Button>
                    </div>
                </section>

                {loading ? (
                    <div className="collections-empty">Loading collections...</div>
                ) : error ? (
                    <div className="collections-empty collections-empty--error">{error}</div>
                ) : collections.length === 0 ? (
                    <div className="collections-empty">
                        <p>No collections yet.</p>
                        <Link to="/collections/new">
                            <Button variant="secondary" size="sm">Create the first collection</Button>
                        </Link>
                    </div>
                ) : (
                    <div className="collections-grid">
                        {collections.map((collection) => (
                            <CollectionCard key={collection.id} collection={collection} />
                        ))}
                    </div>
                )}

                {hasMore && !loading && !error && (
                    <div className="collections-load-more">
                        <Button type="button" variant="secondary" onClick={() => fetchCollections({ append: true, offsetValue: offset })} disabled={loadingMore}>
                            {loadingMore ? 'Loading...' : 'Load more collections'}
                        </Button>
                    </div>
                )}
            </div>
        </Layout>
    );
};

export default CollectionsPage;
