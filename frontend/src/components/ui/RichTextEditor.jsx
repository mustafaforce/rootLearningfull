import React, { useEffect, useRef, useState } from 'react';

const RichTextEditor = ({ value, onChange, placeholder = '', className = '' }) => {
    const editorRef = useRef(null);
    const [isCodeBlockActive, setIsCodeBlockActive] = useState(false);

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

    const findClosest = (node, predicate) => {
        let current = node;
        while (current && current !== editorRef.current) {
            if (predicate(current)) return current;
            current = current.parentNode;
        }
        return null;
    };

    const updateCodeBlockState = () => {
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0 || !editorRef.current) {
            setIsCodeBlockActive(false);
            return;
        }
        const anchor = selection.anchorNode;
        if (!anchor || !editorRef.current.contains(anchor)) {
            setIsCodeBlockActive(false);
            return;
        }
        const pre = findClosest(anchor, (node) => node.nodeName === 'PRE' && node.classList.contains('rich-code-block'));
        setIsCodeBlockActive(Boolean(pre));
    };

    useEffect(() => {
        document.addEventListener('selectionchange', updateCodeBlockState);
        return () => document.removeEventListener('selectionchange', updateCodeBlockState);
    }, []);

    const toggleCodeBlock = () => {
        if (!editorRef.current) return;
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0) return;
        const range = selection.getRangeAt(0);

        if (!editorRef.current.contains(range.commonAncestorContainer)) {
            editorRef.current.focus();
        }

        const pre = findClosest(selection.anchorNode, (node) => node.nodeName === 'PRE' && node.classList.contains('rich-code-block'));
        if (pre) {
            const text = pre.innerText || '';
            const paragraph = document.createElement('p');
            paragraph.textContent = text;
            pre.replaceWith(paragraph);
            const newRange = document.createRange();
            newRange.selectNodeContents(paragraph);
            newRange.collapse(false);
            selection.removeAllRanges();
            selection.addRange(newRange);
            emitChange();
            return;
        }

        const code = document.createElement('code');
        code.textContent = '';
        const preBlock = document.createElement('pre');
        preBlock.className = 'rich-code-block';
        preBlock.setAttribute('data-lang', 'text');
        preBlock.appendChild(code);

        range.deleteContents();
        range.insertNode(preBlock);
        const newRange = document.createRange();
        newRange.selectNodeContents(code);
        newRange.collapse(true);
        selection.removeAllRanges();
        selection.addRange(newRange);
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
                <button
                    type="button"
                    className={`rich-toolbar-button${isCodeBlockActive ? ' is-active' : ''}`}
                    onClick={toggleCodeBlock}
                    aria-label="Code block"
                >
                    Code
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
