import React, { useState } from 'react';

const TagInput = ({ tags, onChange, placeholder = 'Add tags' }) => {
    const [value, setValue] = useState('');

    const addTag = (raw) => {
        const label = raw.trim().toLowerCase();
        if (!label) return;
        if (tags.includes(label)) return;
        onChange([...tags, label]);
    };

    const handleKeyDown = (event) => {
        if (event.key === 'Enter' || event.key === ',') {
            event.preventDefault();
            addTag(value);
            setValue('');
        }
    };

    const handleBlur = () => {
        if (value.trim()) {
            addTag(value);
            setValue('');
        }
    };

    const handleRemove = (label) => {
        onChange(tags.filter((tag) => tag !== label));
    };

    return (
        <div className="tag-input">
            <div className="tag-input-list">
                {tags.map((tag) => (
                    <span key={tag} className="code-chip code-chip--pill">
                        {tag}
                        <button type="button" onClick={() => handleRemove(tag)}>x</button>
                    </span>
                ))}
                <input
                    className="tag-input-field"
                    placeholder={placeholder}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    onKeyDown={handleKeyDown}
                    onBlur={handleBlur}
                />
            </div>
            <p className="input-hint">Press Enter or comma to add tags.</p>
        </div>
    );
};

export default TagInput;
