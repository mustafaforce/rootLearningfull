import React from 'react';

const Input = ({ label, id, error, className = '', style = {}, ...props }) => {
    return (
        <div className={`form-group ${className}`} style={style}>
            {label && <label className="label" htmlFor={id}>{label}</label>}
            <input
                id={id}
                className={`input ${error ? 'input-error' : ''}`}
                {...props}
            />
            {error && <span className="error-text">{error}</span>}
        </div>
    );
};

export default Input;
