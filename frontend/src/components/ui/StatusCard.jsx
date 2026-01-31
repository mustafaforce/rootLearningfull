import React from 'react';

const StatusCard = ({ title, message, icon: Icon, action, variant = 'empty' }) => {
    return (
        <div className={`empty-state ${variant === 'error' ? 'empty-state--error' : ''}`}>
            {Icon ? <Icon className="empty-state-icon" aria-hidden="true" /> : null}
            <h3 className="empty-state-title">{title}</h3>
            {message ? <p className="empty-state-text">{message}</p> : null}
            {action ? <div className="empty-state-actions">{action}</div> : null}
        </div>
    );
};

export default StatusCard;
