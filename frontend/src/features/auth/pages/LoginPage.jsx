import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { login } from '../api/auth';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const LoginPage = () => {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [loading, setLoading] = useState(false);
    const { notify } = useToast();
    const { setUser, setToken } = useUser();

    const validate = () => {
        const nextErrors = {};
        if (!email.trim()) {
            nextErrors.email = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            nextErrors.email = 'Enter a valid email';
        }

        if (!password) {
            nextErrors.password = 'Password is required';
        }

        setErrors(nextErrors);
        return Object.keys(nextErrors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError('');
        if (!validate()) return;
        setLoading(true);
        try {
            const data = await login({ email, password });
            if (data.error) {
                setFormError(data.error);
                notify(data.error, { type: 'error' });
            } else {
                setToken(data.token);
                setUser(data.user);
                notify('Welcome back!', { type: 'success' });
                navigate('/');
            }
        } catch (err) {
            setFormError('Something went wrong. Please try again.');
            notify('Something went wrong. Please try again.', { type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="container">
            <div className="card animate-fade-in">
                <div className="header">
                    <h1 className="title">Welcome back</h1>
                    <p className="subtitle">Enter your details to access your account</p>
                </div>

                <form onSubmit={handleSubmit}>
                    {formError && <div className="form-error">{formError}</div>}
                    <Input
                        label="Email address"
                        id="email"
                        type="email"
                        placeholder="name@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        error={errors.email}
                        required
                    />

                    <div style={{ marginBottom: '1.25rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                            <label className="label" htmlFor="password" style={{ marginBottom: 0 }}>Password</label>
                            <Link to="/forgot-password" style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
                                Forgot password?
                            </Link>
                        </div>
                        <Input
                            id="password"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            error={errors.password}
                            required
                            style={{ marginBottom: 0 }}
                        />
                    </div>

                    <Button
                        type="submit"
                        disabled={loading}
                        style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', opacity: loading ? 0.7 : 1 }}
                    >
                        {loading ? 'Signing in...' : 'Sign in'}
                        <ArrowRight size={16} />
                    </Button>
                </form>

                <p className="footer-text">
                    Don't have an account?{' '}
                    <Link to="/signup" className="footer-link">
                        Sign up
                    </Link>
                </p>
            </div>
        </div>
    );
};

export default LoginPage;
