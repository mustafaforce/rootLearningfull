import React from 'react';

const Input = ({ label, id, error, ...props }) => {
    return (
        <div className="form-group">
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
