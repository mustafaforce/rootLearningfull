import React, { useEffect, useRef } from 'react';

const RichTextEditor = ({ value, onChange, placeholder = '', className = '' }) => {
    const editorRef = useRef(null);

    useEffect(() => {
        if (!editorRef.current) return;
        if (value !== editorRef.current.innerHTML) {
            editorRef.current.innerHTML = value || '';
        }
    }, [value]);

    const emitChange = () => {
        if (!editorRef.current) return;
        onChange(editorRef.current.innerHTML);
    };

    const handleCommand = (command, commandValue = null) => {
        document.execCommand(command, false, commandValue);
        editorRef.current?.focus();
        emitChange();
    };

    const handleFontSize = (event) => {
        const size = event.target.value;
        if (!size) return;
        handleCommand('fontSize', size);
        event.target.value = '';
    };

    return (
        <div className={`rich-editor ${className}`.trim()}>
            <div className="rich-toolbar">
                <button type="button" className="rich-toolbar-button" onClick={() => handleCommand('bold')} aria-label="Bold">
                    <strong>B</strong>
                </button>
                <button type="button" className="rich-toolbar-button" onClick={() => handleCommand('italic')} aria-label="Italic">
                    <em>I</em>
                </button>
                <button type="button" className="rich-toolbar-button" onClick={() => handleCommand('underline')} aria-label="Underline">
                    <span className="rich-toolbar-underline">U</span>
                </button>
                <button type="button" className="rich-toolbar-button" onClick={() => handleCommand('insertUnorderedList')} aria-label="Bullet list">
                    • List
                </button>
                <button type="button" className="rich-toolbar-button" onClick={() => handleCommand('insertOrderedList')} aria-label="Numbered list">
                    1. List
                </button>
                <button type="button" className="rich-toolbar-button" onClick={() => handleCommand('formatBlock', 'blockquote')} aria-label="Quote">
                    Quote
                </button>
                <button type="button" className="rich-toolbar-button" onClick={() => handleCommand('formatBlock', 'h2')} aria-label="Heading">
                    H2
                </button>
                <select className="rich-toolbar-select" onChange={handleFontSize} defaultValue="">
                    <option value="">Font size</option>
                    <option value="1">Small</option>
                    <option value="3">Normal</option>
                    <option value="5">Large</option>
                    <option value="6">XL</option>
                    <option value="7">XXL</option>
                </select>
                <button type="button" className="rich-toolbar-button" onClick={() => handleCommand('removeFormat')} aria-label="Clear formatting">
                    Clear
                </button>
            </div>
            <div
                ref={editorRef}
                className="rich-editor-area"
                contentEditable
                role="textbox"
                data-placeholder={placeholder}
                onInput={emitChange}
                onBlur={emitChange}
                suppressContentEditableWarning
            />
        </div>
    );
};

export default RichTextEditor;
