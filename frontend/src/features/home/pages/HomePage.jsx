import React from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../../components/ui/Button';

const HomePage = () => {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user') || '{}');

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    return (
        <div className="container">
            <div className="card animate-fade-in" style={{ maxWidth: '600px', textAlign: 'center' }}>
                <div className="header">
                    <h1 className="title">Welcome, {user.name || 'User'}!</h1>
                    <p className="subtitle">You have successfully logged in.</p>
                </div>

                <div style={{ margin: '2rem 0', padding: '2rem', background: 'var(--muted)', borderRadius: 'var(--radius)' }}>
                    <p style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>
                        This is your temporary home page.
                        Your email is: <strong>{user.email || 'N/A'}</strong>
                    </p>
                </div>

                <Button onClick={handleLogout}>
                    Sign out
                </Button>
            </div>
        </div>
    );
};

export default HomePage;
