const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

export const api = {
    get: async (endpoint, token) => {
        const response = await fetch(`${API_URL}${endpoint}`, {
            headers: {
                'Authorization': token ? `Bearer ${token}` : '',
            },
        });
        return response.json();
    },
    post: async (endpoint, data, token) => {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': token ? `Bearer ${token}` : '',
            },
            body: JSON.stringify(data),
        });
        return response.json();
    },
};
