const API_URL = 'http://127.0.0.1:4000/employees';

const employees = {
    list: async () => {
        try {
            const response = await fetch(API_URL);
            if (!response.ok) throw new Error('Failed to fetch employees');
            return await response.json();
        } catch (error) {
            console.error("API Error (list):", error.message);
            return [];
        }
    },
    add: async (name, role, email) => {
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, role, email })
            });
            if (!response.ok) throw new Error('Failed to add employee');
            return await response.json();
        } catch (error) {
            console.error("API Error (add):", error.message);
            return null;
        }
    },
    update: async (id, updates) => {
        try {
            const response = await fetch(`${API_URL}/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });
            if (response.status === 404) return null;
            if (!response.ok) throw new Error('Failed to update employee');
            return await response.json();
        } catch (error) {
            console.error("API Error (update):", error.message);
            return null;
        }
    },
    delete: async (id) => {
        try {
            const response = await fetch(`${API_URL}/${id}`, {
                method: 'DELETE'
            });
            if (response.status === 404) return false;
            if (!response.ok) throw new Error('Failed to delete employee');
            return true;
        } catch (error) {
            console.error("API Error (delete):", error.message);
            return false;
        }
    }
};

module.exports = employees;
