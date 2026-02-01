import React, { useEffect } from 'react';
import Navbar from './Navbar';
import AppSidebar from './AppSidebar';

const Layout = ({ children, sidebar, contentClassName = '' }) => {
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

    return (
        <div className="app-shell">
            <AppSidebar>
                {sidebar}
            </AppSidebar>
            <div className="app-shell-main">
                <Navbar />
                <main className={`main-content ${contentClassName}`.trim()}>
                    {children}
                </main>
            </div>
        </div>
    );
};

export default Layout;
