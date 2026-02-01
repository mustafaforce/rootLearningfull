import React from 'react';
import Button from './Button';
import StatusCard from './StatusCard';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
        this.handleReload = this.handleReload.bind(this);
        this.handleHome = this.handleHome.bind(this);
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, info) {
        // eslint-disable-next-line no-console
        console.error('[ErrorBoundary]', error, info);
    }

    handleReload() {
        window.location.reload();
    }

    handleHome() {
        window.location.assign('/');
    }

    render() {
        if (!this.state.hasError) {
            return this.props.children;
        }

        return (
            <div className="error-boundary">
                <div className="error-boundary-card">
                    <StatusCard
                        title="Something went wrong"
                        message="Try reloading the page. If the problem keeps happening, head back home."
                        variant="error"
                        action={(
                            <>
                                <Button type="button" onClick={this.handleReload}>
                                    Reload
                                </Button>
                                <Button type="button" variant="secondary" onClick={this.handleHome}>
                                    Go Home
                                </Button>
                            </>
                        )}
                    />
                </div>
            </div>
        );
    }
}

export default ErrorBoundary;
