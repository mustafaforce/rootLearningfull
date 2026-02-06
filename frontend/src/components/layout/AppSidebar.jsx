import React from 'react';
import { NavLink } from 'react-router-dom';

const AppSidebar = ({ children, className = '' }) => {
    return (
        <aside className={`app-sidebar ${className}`.trim()}>
            <NavLink to="/" className="sidebar-brand">
                Freemind
            </NavLink>
            <nav className="sidebar-nav">
                <NavLink to="/" end className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
                    Explore
                </NavLink>
                <NavLink to="/blogs" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
                    Blog
                </NavLink>
                <NavLink to="/posts/new" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
                    Share Something
                </NavLink>
            </nav>
            {children ? (
                <div className="sidebar-sections">
                    {children}
                </div>
            ) : null}
        </aside>
    );
};

export default AppSidebar;
