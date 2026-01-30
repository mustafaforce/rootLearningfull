import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Button from '../ui/Button';

const Navbar = () => {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user'));
    const [menuOpen, setMenuOpen] = useState(false);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    return (
        <nav className="navbar">
            <div className="navbar-container">
                <Link to="/" className="navbar-logo" onClick={() => setMenuOpen(false)}>
                    Root<span>Learning</span>
                </Link>
                <button className="nav-toggle" type="button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
                    {menuOpen ? <X size={18} /> : <Menu size={18} />}
                </button>
                <div className={`navbar-links ${menuOpen ? 'open' : ''}`}>
                    <Link to="/" className="nav-link" onClick={() => setMenuOpen(false)}>Feed</Link>
                    <Link to="/posts/new" className="nav-link" onClick={() => setMenuOpen(false)}>Create Post</Link>
                    <div className="nav-profile">
                        <Link to="/profile" className="profile-info" onClick={() => setMenuOpen(false)}>
                            {user?.avatar_url ? (
                                <img src={user.avatar_url} alt={user.name} className="nav-avatar" />
                            ) : (
                                <div className="nav-avatar-placeholder">
                                    {user?.name?.charAt(0).toUpperCase()}
                                </div>
                            )}
                            <span className="nav-username">{user?.name}</span>
                        </Link>
                        <Button variant="secondary" size="sm" onClick={() => { setMenuOpen(false); handleLogout(); }}>
                            Logout
                        </Button>
                    </div>
                </div>
            </div>
        </nav>
    );
};

export default Navbar;
