import React from 'react';
import { Link } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import Button from '../../../components/ui/Button';

const cards = [
    {
        type: 'debug_diary',
        title: 'Debug Diaries',
        description: 'Share the story behind a tricky bug and how you fixed it.'
    },
    {
        type: 'build_log',
        title: 'Build Logs',
        description: 'Document ongoing builds, milestones, and learnings.'
    },
    {
        type: 'code_snippet',
        title: 'Code Snippets',
        description: 'Post reusable code blocks with context and explanations.'
    },
    {
        type: 'tech_stack',
        title: 'Tech Stack Collections',
        description: 'Capture stack choices and tradeoffs for your projects.'
    },
    {
        type: 'peer_review',
        title: 'Peer Review Threads',
        description: 'Ask for feedback on decisions, architecture, or code.'
    }
];

const CodeHubPage = () => {
    return (
        <Layout contentClassName="main-content--full">
            <div className="code-hub">
                <section className="code-hero">
                    <div>
                        <div className="code-kicker">Code Platform</div>
                        <h1>Freemind Code</h1>
                        <p>Debug stories, snippets, and peer reviews in one dedicated space.</p>
                    </div>
                    <div className="code-hero-actions">
                        <Link to="/code/new">
                            <Button>Create Code</Button>
                        </Link>
                        <Link to="/code/questions" className="code-hero-link">Visit Q&A</Link>
                    </div>
                </section>

                <div className="code-grid">
                    {cards.map((card) => (
                        <Link key={card.type} to={`/code/${card.type}`} className="code-hub-card">
                            <h3>{card.title}</h3>
                            <p>{card.description}</p>
                            <span className="code-hub-link">Explore</span>
                        </Link>
                    ))}
                    <Link to="/code/questions" className="code-hub-card code-hub-card--accent">
                        <h3>Q&A Board</h3>
                        <p>Ask questions, get answers, and help other developers.</p>
                        <span className="code-hub-link">Open Q&A</span>
                    </Link>
                </div>
            </div>
        </Layout>
    );
};

export default CodeHubPage;
