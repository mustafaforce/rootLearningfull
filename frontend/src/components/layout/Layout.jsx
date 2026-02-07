import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import Navbar from './Navbar';
import AppSidebar from './AppSidebar';

const Layout = ({ children, sidebar, contentClassName = '' }) => {
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const location = useLocation();

    useEffect(() => {
        const handleShortcut = (event) => {
            const key = event.key.toLowerCase();
            const activeElement = document.activeElement;
            const isEditable = activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA' || activeElement.isContentEditable);

            if ((event.metaKey || event.ctrlKey) && key === 'k') {
                event.preventDefault();
                const input = document.querySelector('.topbar-search-input');
                input?.focus();
                input?.select?.();
                return;
            }

            if (!event.metaKey && !event.ctrlKey && key === '/' && !isEditable) {
                event.preventDefault();
                const input = document.querySelector('.topbar-search-input');
                input?.focus();
                input?.select?.();
            }
        };

        window.addEventListener('keydown', handleShortcut);
        return () => window.removeEventListener('keydown', handleShortcut);
    }, []);

    useEffect(() => {
        setMobileNavOpen(false);
    }, [location.pathname, location.search]);

    const toggleMobileNav = () => {
        setMobileNavOpen((prev) => !prev);
    };

    const closeMobileNav = () => {
        setMobileNavOpen(false);
    };

    return (
        <div className="app-shell">
            <AppSidebar className="app-sidebar--desktop">
                {sidebar}
            </AppSidebar>
            <div className="app-shell-main">
                <Navbar onMenuClick={toggleMobileNav} />
                <main className={`main-content ${contentClassName}`.trim()}>
                    {children}
                </main>
            </div>

            <div className={`mobile-nav ${mobileNavOpen ? 'is-open' : ''}`} aria-hidden={!mobileNavOpen}>
                <div className="mobile-nav-header">
                    <Link to="/" className="sidebar-brand" onClick={closeMobileNav}>
                        Freemind
                    </Link>
                    <button type="button" className="mobile-nav-close" onClick={closeMobileNav} aria-label="Close navigation">
                        X
                    </button>
                </div>
                <nav className="mobile-nav-links">
                    <NavLink to="/" end className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={closeMobileNav}>
                        Explore
                    </NavLink>
                    <NavLink to="/blogs" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={closeMobileNav}>
                        Blog
                    </NavLink>
                    <NavLink to="/collections" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={closeMobileNav}>
                        Collections
                    </NavLink>
                    <NavLink to="/posts/new" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={closeMobileNav}>
                        Share Something
                    </NavLink>
                </nav>
                <div className="sidebar-section">
                    <div className="sidebar-section-title">Code</div>
                    <div className="mobile-nav-links">
                        <NavLink to="/code/before-zero" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={closeMobileNav}>
                            Before One
                        </NavLink>
                        <NavLink to="/code/saved" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={closeMobileNav}>
                            Saved Code
                        </NavLink>
                        <NavLink to="/code/new" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={closeMobileNav}>
                            Create Code
                        </NavLink>
                        <NavLink to="/code/questions" className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`} onClick={closeMobileNav}>
                            Q&A
                        </NavLink>
                    </div>
                </div>
                {sidebar ? (
                    <div className="mobile-nav-sections">
                        {sidebar}
                    </div>
                ) : null}
            </div>
            {mobileNavOpen && <button type="button" className="mobile-nav-overlay" onClick={closeMobileNav} aria-label="Close navigation overlay"></button>}
        </div>
    );
};

export default Layout;
