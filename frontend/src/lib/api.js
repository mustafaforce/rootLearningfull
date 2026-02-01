const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

const handleResponse = async (response) => {
    if (response.status === 204) {
        return null;
    }

    const text = await response.text();
    let data = null;
    if (import.meta.env.DEV) {
        const preview = text ? text.slice(0, 500) : '';
        // eslint-disable-next-line no-console
        console.debug(`[API] ${response.status} ${response.url}`, preview);
    }

    if (text) {
        try {
            data = JSON.parse(text);
        } catch (err) {
            const snippet = text.slice(0, 200);
            throw new Error(`Invalid JSON response: ${snippet}`);
        }
    }

    if (!response.ok) {
        throw new Error((data && data.error) || 'Something went wrong');
    }
    return data;
};

export const api = {
    get: async (endpoint, token) => {
        const response = await fetch(`${API_URL}${endpoint}`, {
            headers: {
                'Authorization': token ? `Bearer ${token}` : '',
            },
        });
        return handleResponse(response);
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
        return handleResponse(response);
    },
    patch: async (endpoint, data, token) => {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': token ? `Bearer ${token}` : '',
            },
            body: JSON.stringify(data),
        });
        return handleResponse(response);
    },
    put: async (endpoint, data, token) => {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': token ? `Bearer ${token}` : '',
            },
            body: JSON.stringify(data),
        });
        return handleResponse(response);
    },
    delete: async (endpoint, token) => {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: 'DELETE',
            headers: {
                'Authorization': token ? `Bearer ${token}` : '',
            },
        });
        return handleResponse(response);
    },
    upload: async (endpoint, file, token, extraFields = {}) => {
        const formData = new FormData();
        formData.append('file', file);
        Object.entries(extraFields).forEach(([key, value]) => {
            formData.append(key, value);
        });
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: {
                'Authorization': token ? `Bearer ${token}` : '',
            },
            body: formData,
        });
        return handleResponse(response);
    },
};
