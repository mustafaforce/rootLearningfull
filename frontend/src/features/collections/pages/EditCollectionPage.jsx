import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import CollectionForm from '../components/CollectionForm';
import { api } from '../../../lib/api';
import { useUser } from '../../../lib/UserContext';
import { useToast } from '../../../components/ui/ToastProvider';

const EditCollectionPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { token } = useUser();
    const { notify } = useToast();
    const [loading, setLoading] = useState(false);
    const [initialValues, setInitialValues] = useState(null);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchCollection = async () => {
            setError('');
            try {
                const data = await api.get(`/collections/${id}`, token);
                setInitialValues({
                    title: data.title || '',
                    description: data.description || '',
                    cover_url: data.cover_url || '',
                    items: data.items || []
                });
            } catch (err) {
                setError(err.message);
            }
        };
        fetchCollection();
    }, [id, token]);

    const handleSubmit = async (payload) => {
        setLoading(true);
        try {
            const response = await api.put(`/collections/${id}`, payload, token);
            notify('Collection updated.', { type: 'success' });
            navigate(`/collections/${response.id}`);
        } catch (err) {
            notify(err.message, { type: 'error' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout contentClassName="main-content--full">
            <div className="collection-editor">
                <div className="collection-editor-header">
                    <div>
                        <span className="collections-kicker">Edit collection</span>
                        <h1>Refine your curated list</h1>
                        <p>Update the narrative and reorder your items.</p>
                    </div>
                </div>
                {error ? (
                    <div className="collections-empty collections-empty--error">{error}</div>
                ) : !initialValues ? (
                    <div className="collections-empty">Loading collection...</div>
                ) : (
                    <CollectionForm
                        initialValues={initialValues}
                        submitLabel="Save changes"
                        loading={loading}
                        onSubmit={handleSubmit}
                    />
                )}
            </div>
        </Layout>
    );
};

export default EditCollectionPage;
