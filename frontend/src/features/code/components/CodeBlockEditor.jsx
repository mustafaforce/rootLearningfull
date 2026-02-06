import React from 'react';

const languages = ['javascript', 'typescript', 'go', 'python', 'java', 'csharp', 'ruby', 'php', 'sql', 'bash', 'html', 'css', 'json', 'text'];

const CodeBlockEditor = ({ blocks, onChange }) => {
    const handleAdd = () => {
        const next = [...blocks, { language: 'text', code_text: '', position: blocks.length }];
        onChange(next);
    };

    const handleRemove = (index) => {
        const next = blocks.filter((_, idx) => idx !== index).map((block, idx) => ({ ...block, position: idx }));
        onChange(next);
    };

    const handleMove = (index, direction) => {
        const target = index + direction;
        if (target < 0 || target >= blocks.length) return;
        const next = [...blocks];
        const temp = next[index];
        next[index] = next[target];
        next[target] = temp;
        onChange(next.map((block, idx) => ({ ...block, position: idx })));
    };

    const handleChange = (index, field, value) => {
        const next = blocks.map((block, idx) => (
            idx === index ? { ...block, [field]: value } : block
        ));
        onChange(next);
    };

    return (
        <div className="code-block-editor">
            <div className="code-block-editor-header">
                <h3>Code Blocks</h3>
                <button type="button" className="code-block-add" onClick={handleAdd}>Add block</button>
            </div>
            {blocks.length === 0 && (
                <div className="code-block-empty">No code blocks yet.</div>
            )}
            {blocks.map((block, idx) => (
                <div key={`block-${idx}`} className="code-block-row">
                    <div className="code-block-row-header">
                        <select
                            className="input"
                            value={block.language}
                            onChange={(event) => handleChange(idx, 'language', event.target.value)}
                        >
                            {languages.map((language) => (
                                <option key={language} value={language}>{language}</option>
                            ))}
                        </select>
                        <div className="code-block-actions">
                            <button type="button" onClick={() => handleMove(idx, -1)} disabled={idx === 0}>Up</button>
                            <button type="button" onClick={() => handleMove(idx, 1)} disabled={idx === blocks.length - 1}>Down</button>
                            <button type="button" className="code-block-remove" onClick={() => handleRemove(idx)}>Remove</button>
                        </div>
                    </div>
                    <textarea
                        className="input code-block-textarea"
                        rows="6"
                        placeholder="Paste or write code here..."
                        value={block.code_text}
                        onChange={(event) => handleChange(idx, 'code_text', event.target.value)}
                    />
                </div>
            ))}
        </div>
    );
};

export default CodeBlockEditor;
