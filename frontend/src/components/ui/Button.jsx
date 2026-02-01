import React from 'react';

const Button = ({
    children,
    className = '',
    type = 'button',
    variant = 'primary',
    size = 'md',
    ...props
}) => {
    const classes = `btn btn--${variant} btn--${size} ${className}`.trim();

    return (
        <button
            type={type}
            className={classes}
            {...props}
        >
            {children}
        </button>
    );
};

export default Button;
