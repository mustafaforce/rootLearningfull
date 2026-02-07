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
                <NavLink to="/collections" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
                    Collections
                </NavLink>
                <NavLink to="/posts/new" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
                    Share Something
                </NavLink>
            </nav>
            <div className="sidebar-section">
                <div className="sidebar-section-title">Code</div>
                <div className="sidebar-nav">
                    <NavLink to="/code/before-zero" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
                        Before Zero
                    </NavLink>
                    <NavLink to="/code/saved" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
                        Saved Code
                    </NavLink>
                    <NavLink to="/code/new" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
                        Create Code
                    </NavLink>
                    <NavLink to="/code/questions" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}>
                        Q&A
                    </NavLink>
                </div>
            </div>
            {children ? (
                <div className="sidebar-sections">
                    {children}
                </div>
            ) : null}
        </aside>
    );
};

export default AppSidebar;
