import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import { signup } from '../api/auth';
import { useToast } from '../../../components/ui/ToastProvider';
import { useUser } from '../../../lib/UserContext';

const SignupPage = () => {
    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: ''
    });
    const [errors, setErrors] = useState({});
    const [formError, setFormError] = useState('');
    const [loading, setLoading] = useState(false);
    const { notify } = useToast();
    const { setUser, setToken } = useUser();

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.id]: e.target.value });
    };

    const validate = () => {
        const nextErrors = {};
        if (!formData.name.trim()) {
            nextErrors.name = 'Name is required';
        }
        if (!formData.email.trim()) {
            nextErrors.email = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
            nextErrors.email = 'Enter a valid email';
        }
        if (!formData.password) {
            nextErrors.password = 'Password is required';
        } else if (formData.password.length < 6) {
            nextErrors.password = 'Password should be at least 6 characters';
        }
        if (!formData.confirmPassword) {
            nextErrors.confirmPassword = 'Confirm your password';
        } else if (formData.password !== formData.confirmPassword) {
            nextErrors.confirmPassword = 'Passwords do not match';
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
            const data = await signup({
                name: formData.name,
                email: formData.email,
                password: formData.password
            });

            if (data.error) {
                setFormError(data.error);
                notify(data.error, { type: 'error' });
            } else {
                setToken(data.token);
                setUser(data.user);
                notify('Account created!', { type: 'success' });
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
                    <h1 className="title">Create an account</h1>
                    <p className="subtitle">Join us and start your journey today</p>
                </div>

                <form onSubmit={handleSubmit}>
                    {formError && <div className="form-error">{formError}</div>}
                    <Input
                        label="Full Name"
                        id="name"
                        type="text"
                        placeholder="John Doe"
                        value={formData.name}
                        onChange={handleChange}
                        error={errors.name}
                        required
                    />

                    <Input
                        label="Email address"
                        id="email"
                        type="email"
                        placeholder="name@example.com"
                        value={formData.email}
                        onChange={handleChange}
                        error={errors.email}
                        required
                    />

                    <Input
                        label="Password"
                        id="password"
                        type="password"
                        placeholder="••••••••"
                        value={formData.password}
                        onChange={handleChange}
                        error={errors.password}
                        required
                    />

                    <Input
                        label="Confirm Password"
                        id="confirmPassword"
                        type="password"
                        placeholder="••••••••"
                        value={formData.confirmPassword}
                        onChange={handleChange}
                        error={errors.confirmPassword}
                        required
                    />

                    <Button
                        type="submit"
                        disabled={loading}
                        style={{ marginTop: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', opacity: loading ? 0.7 : 1 }}
                    >
                        {loading ? 'Creating account...' : 'Get started'}
                        <ArrowRight size={16} />
                    </Button>
                </form>

                <p className="footer-text">
                    Already have an account?{' '}
                    <Link to="/login" className="footer-link">
                        Log in
                    </Link>
                </p>
            </div>
        </div>
    );
};

export default SignupPage;
