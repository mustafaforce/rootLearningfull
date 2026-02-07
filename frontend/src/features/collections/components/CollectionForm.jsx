import React, { useEffect, useMemo, useState } from 'react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const typeLabels = {
    race: 'Race',
    blog: 'Blog',
    code: 'Code'
};

const parseItemInput = (value, selectedType) => {
    const trimmed = value.trim();
    if (!trimmed) return null;

    const matchers = [
        { type: 'race', regex: /\/posts\/(\d+)/ },
        { type: 'blog', regex: /\/blogs\/(\d+)/ },
        { type: 'code', regex: /\/code\/entries\/(\d+)/ }
    ];

    for (const matcher of matchers) {
        const match = trimmed.match(matcher.regex);
        if (match) {
            return { content_type: matcher.type, content_id: Number(match[1]) };
        }
    }

    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && numeric > 0) {
        return { content_type: selectedType, content_id: numeric };
    }

    return null;
};

const CollectionForm = ({ initialValues, onSubmit, submitLabel, loading }) => {
    const [title, setTitle] = useState(initialValues?.title || '');
    const [description, setDescription] = useState(initialValues?.description || '');
    const [coverUrl, setCoverUrl] = useState(initialValues?.cover_url || '');
    const [items, setItems] = useState(initialValues?.items || []);
    const [itemType, setItemType] = useState('race');
    const [itemValue, setItemValue] = useState('');
    const [formError, setFormError] = useState('');
    const [itemError, setItemError] = useState('');

    useEffect(() => {
        setTitle(initialValues?.title || '');
        setDescription(initialValues?.description || '');
        setCoverUrl(initialValues?.cover_url || '');
        setItems(initialValues?.items || []);
    }, [initialValues]);

    const itemCount = items.length;

    const cleanedItems = useMemo(() => (
        items.map((item, index) => ({
            content_type: item.content_type,
            content_id: item.content_id,
            position: index
        }))
    ), [items]);

    const handleAddItem = () => {
        setItemError('');
        const parsed = parseItemInput(itemValue, itemType);
        if (!parsed) {
            setItemError('Paste a valid URL or numeric ID.');
            return;
        }
        const exists = items.some((item) => item.content_type === parsed.content_type && item.content_id === parsed.content_id);
        if (exists) {
            setItemError('That item is already in the collection.');
            return;
        }
        setItems((prev) => ([...prev, parsed]));
        setItemValue('');
    };

    const handleRemoveItem = (index) => {
        setItems((prev) => prev.filter((_, idx) => idx !== index));
    };

    const handleMoveItem = (index, direction) => {
        setItems((prev) => {
            const next = [...prev];
            const targetIndex = index + direction;
            if (targetIndex < 0 || targetIndex >= next.length) return prev;
            const temp = next[index];
            next[index] = next[targetIndex];
            next[targetIndex] = temp;
            return next;
        });
    };

    const handleSubmit = (event) => {
        event.preventDefault();
        setFormError('');
        if (!title.trim()) {
            setFormError('Title is required.');
            return;
        }
        if (items.length === 0) {
            setFormError('Add at least one item.');
            return;
        }
        onSubmit({
            title: title.trim(),
            description: description.trim() ? description.trim() : '',
            cover_url: coverUrl.trim() ? coverUrl.trim() : '',
            items: cleanedItems
        });
    };

    return (
        <form className="collection-form" onSubmit={handleSubmit}>
            {formError && <div className="form-error">{formError}</div>}
            <Input
                label="Collection title"
                name="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g., Zero to One Sprint"
            />
            <div className="collection-form-section">
                <label className="label">Description</label>
                <textarea
                    className="input collection-textarea"
                    rows="4"
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Describe why these pieces belong together."
                />
            </div>
            <Input
                label="Cover image URL (optional)"
                name="cover_url"
                value={coverUrl}
                onChange={(event) => setCoverUrl(event.target.value)}
                placeholder="https://..."
            />

            <div className="collection-form-section">
                <label className="label">Add content</label>
                <div className="collection-add-row">
                    <select className="input collection-select" value={itemType} onChange={(event) => setItemType(event.target.value)}>
                        <option value="race">Race</option>
                        <option value="blog">Blog</option>
                        <option value="code">Code</option>
                    </select>
                    <input
                        className="input"
                        placeholder="Paste link or ID (e.g., /posts/12)"
                        value={itemValue}
                        onChange={(event) => setItemValue(event.target.value)}
                    />
                    <Button type="button" variant="secondary" size="sm" onClick={handleAddItem}>
                        Add
                    </Button>
                </div>
                {itemError && <div className="input-hint input-hint--error">{itemError}</div>}
                <div className="collection-items">
                    {itemCount === 0 && (
                        <p className="collection-empty">No items yet.</p>
                    )}
                    {items.map((item, index) => {
                        const label = typeLabels[item.content_type] || 'Item';
                        return (
                            <div key={`${item.content_type}-${item.content_id}`} className="collection-item-row">
                                <div>
                                    <span className="collection-chip collection-chip--muted">{label}</span>
                                    <span className="collection-item-id">#{item.content_id}</span>
                                    {item.title && <span className="collection-item-title">{item.title}</span>}
                                </div>
                                <div className="collection-item-actions">
                                    <button type="button" className="collection-link" onClick={() => handleMoveItem(index, -1)} disabled={index === 0}>
                                        Up
                                    </button>
                                    <button type="button" className="collection-link" onClick={() => handleMoveItem(index, 1)} disabled={index === itemCount - 1}>
                                        Down
                                    </button>
                                    <button type="button" className="collection-link" onClick={() => handleRemoveItem(index)}>
                                        Remove
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="collection-form-actions">
                <Button type="submit" disabled={loading}>
                    {loading ? 'Saving...' : submitLabel}
                </Button>
            </div>
        </form>
    );
};

export default CollectionForm;
