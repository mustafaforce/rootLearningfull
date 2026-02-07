import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';
import CollectionItemCard from '../components/CollectionItemCard';
import { api } from '../../../lib/api';
import { useUser } from '../../../lib/UserContext';
import { useToast } from '../../../components/ui/ToastProvider';

const CollectionDetailPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { token, user } = useUser();
    const { notify } = useToast();
    const [collection, setCollection] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [coverError, setCoverError] = useState(false);

    useEffect(() => {
        setCoverError(false);
    }, [collection?.cover_url]);

    useEffect(() => {
        const fetchCollection = async () => {
            setLoading(true);
            setError('');
            try {
                const data = await api.get(`/collections/${id}`, token);
                setCollection(data);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };
        fetchCollection();
    }, [id, token]);

    const isOwner = useMemo(() => user?.id && collection?.owner_user_id === user.id, [collection?.owner_user_id, user?.id]);

    const handleDelete = async () => {
        if (!collection) return;
        const confirmed = window.confirm('Delete this collection? This cannot be undone.');
        if (!confirmed) return;
        try {
            await api.delete(`/collections/${collection.id}`, token);
            notify('Collection deleted.', { type: 'success' });
            navigate('/collections');
        } catch (err) {
            notify(err.message, { type: 'error' });
        }
    };

    const handleCopyLink = async () => {
        if (!collection) return;
        try {
            await navigator.clipboard.writeText(window.location.href);
            notify('Link copied to clipboard.', { type: 'success' });
        } catch (err) {
            notify('Could not copy the link.', { type: 'error' });
        }
    };

    if (loading) {
        return (
            <Layout>
                <div className="collections-empty">Loading collection...</div>
            </Layout>
        );
    }

    if (error) {
        return (
            <Layout>
                <div className="collections-empty collections-empty--error">{error}</div>
            </Layout>
        );
    }

    if (!collection) {
        return (
            <Layout>
                <div className="collections-empty">Collection not found.</div>
            </Layout>
        );
    }

    return (
        <Layout contentClassName="main-content--full">
            <div className="collection-detail">
                <section className="collection-hero">
                    <div className="collection-hero-media">
                        {collection.cover_url && !coverError ? (
                            <img src={collection.cover_url} alt={collection.title} onError={() => setCoverError(true)} />
                        ) : (
                            <div className="collection-hero-placeholder">
                                {collection.title?.charAt(0)?.toUpperCase() || 'C'}
                            </div>
                        )}
                    </div>
                    <div className="collection-hero-body">
                        <div className="collection-hero-meta">
                            <span>{collection.owner_name || 'Unknown'}</span>
                            <span>{collection.item_count || 0} items</span>
                        </div>
                        <h1>{collection.title}</h1>
                        <p>{collection.description || 'A curated list of learning artifacts.'}</p>
                        <div className="collection-hero-actions">
                            {isOwner && (
                                <>
                                    <Button type="button" variant="secondary" onClick={() => navigate(`/collections/${collection.id}/edit`)}>
                                        Edit
                                    </Button>
                                    <Button type="button" variant="ghost" onClick={handleDelete}>
                                        Delete
                                    </Button>
                                </>
                            )}
                            <Button type="button" variant="secondary" onClick={handleCopyLink}>
                                Copy link
                            </Button>
                            <Link to="/collections">
                                <Button type="button" variant="secondary">All collections</Button>
                            </Link>
                        </div>
                    </div>
                </section>

                {collection.items?.length ? (
                    <div className="collection-items-grid">
                        {collection.items.map((item) => (
                            <CollectionItemCard key={`${item.content_type}-${item.content_id}`} item={item} />
                        ))}
                    </div>
                ) : (
                    <div className="collections-empty">
                        <p>This collection has no items yet.</p>
                    </div>
                )}
            </div>
        </Layout>
    );
};

export default CollectionDetailPage;
