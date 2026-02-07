import React from 'react';
import { Link } from 'react-router-dom';

const CollectionCard = ({ collection }) => {
    const formatDate = (value) => {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';
        return date.toLocaleDateString();
    };

    return (
        <article className="collection-card">
            <Link to={`/collections/${collection.id}`} className="collection-card-media">
                {collection.cover_url ? (
                    <img src={collection.cover_url} alt={collection.title} />
                ) : (
                    <div className="collection-card-placeholder">
                        {collection.title?.charAt(0)?.toUpperCase() || 'C'}
                    </div>
                )}
            </Link>
            <div className="collection-card-body">
                <div className="collection-card-meta">
                    <span>{collection.owner_name || 'Unknown'}</span>
                    <span>{formatDate(collection.created_at)}</span>
                </div>
                <Link to={`/collections/${collection.id}`} className="collection-card-title">
                    {collection.title}
                </Link>
                <p className="collection-card-description">
                    {collection.description || 'A curated set of learning artifacts.'}
                </p>
                <div className="collection-card-footer">
                    <span className="collection-chip">{collection.item_count || 0} items</span>
                    <Link to={`/collections/${collection.id}`} className="collection-card-link">
                        View
                    </Link>
                </div>
            </div>
        </article>
    );
};

export default CollectionCard;
