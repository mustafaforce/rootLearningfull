import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../../../components/layout/Layout';
import CollectionForm from '../components/CollectionForm';
import { api } from '../../../lib/api';
import { useUser } from '../../../lib/UserContext';
import { useToast } from '../../../components/ui/ToastProvider';

const CreateCollectionPage = () => {
    const navigate = useNavigate();
    const { token } = useUser();
    const { notify } = useToast();
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (payload) => {
        setLoading(true);
        try {
            const response = await api.post('/collections', payload, token);
            notify('Collection created!', { type: 'success' });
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
                        <span className="collections-kicker">New collection</span>
                        <h1>Curate a learning trail</h1>
                        <p>Bundle races, blogs, and code in one shareable link.</p>
                    </div>
                </div>
                <CollectionForm
                    initialValues={{ title: '', description: '', cover_url: '', items: [] }}
                    submitLabel="Publish collection"
                    loading={loading}
                    onSubmit={handleSubmit}
                />
            </div>
        </Layout>
    );
};

export default CreateCollectionPage;
