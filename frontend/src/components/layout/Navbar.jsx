import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../ui/Button';

const Navbar = () => {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user'));

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    return (
        <nav className="navbar">
            <div className="navbar-container">
                <Link to="/" className="navbar-logo">
                    Root<span>Learning</span>
                </Link>
                <div className="navbar-links">
                    <Link to="/" className="nav-link">Feed</Link>
                    <Link to="/posts/new" className="nav-link">Create Post</Link>
                    <div className="nav-profile">
                        <Link to="/profile" className="profile-info">
                            {user?.avatar_url ? (
                                <img src={user.avatar_url} alt={user.name} className="nav-avatar" />
                            ) : (
                                <div className="nav-avatar-placeholder">
                                    {user?.name?.charAt(0).toUpperCase()}
                                </div>
                            )}
                            <span className="nav-username">{user?.name}</span>
                        </Link>
                        <Button variant="secondary" size="sm" onClick={handleLogout}>
                            Logout
                        </Button>
                    </div>
                </div>
            </div>
        </nav>
    );
};

export default Navbar;
