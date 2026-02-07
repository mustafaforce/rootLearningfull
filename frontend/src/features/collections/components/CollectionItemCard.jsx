import React from 'react';
import { Link } from 'react-router-dom';

const typeLabels = {
    race: 'Race',
    blog: 'Blog',
    code: 'Code'
};

const buildLink = (item) => {
    if (item.content_type === 'race') return `/posts/${item.content_id}`;
    if (item.content_type === 'blog') return `/blogs/${item.content_id}`;
    return `/code/entries/${item.content_id}`;
};

const CollectionItemCard = ({ item }) => {
    const link = buildLink(item);
    const typeLabel = typeLabels[item.content_type] || 'Item';
    const excerpt = (item.excerpt || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();

    return (
        <article className="collection-item-card">
            <Link to={link} className="collection-item-media">
                {item.cover_url ? (
                    <img src={item.cover_url} alt={item.title} />
                ) : (
                    <div className="collection-item-placeholder">
                        {typeLabel.charAt(0)}
                    </div>
                )}
            </Link>
            <div className="collection-item-body">
                <div className="collection-item-meta">
                    <span className="collection-chip collection-chip--muted">{typeLabel}</span>
                    <span>{item.owner_name || 'Unknown'}</span>
                </div>
                <Link to={link} className="collection-item-title">
                    {item.title}
                </Link>
                <p className="collection-item-excerpt">{excerpt || 'Open to view details.'}</p>
                <Link to={link} className="collection-item-link">
                    Open
                </Link>
            </div>
        </article>
    );
};

export default CollectionItemCard;
