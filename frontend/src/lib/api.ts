const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api';

// Helper to get token
const getAuthHeaders = (): HeadersInit => {
  if (typeof window === 'undefined') return {};
  const token = localStorage.getItem('di_token');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

// Generic fetch wrapper
async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const headers = {
    ...getAuthHeaders(),
    ...(options.headers || {}),
  };
  
  const response = await fetch(url, {
    ...options,
    headers,
  });
  
  if (response.status === 204) {
    return {} as T;
  }
  
  if (!response.ok) {
    let errorMessage = 'An error occurred';
    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorMessage;
    } catch {
      errorMessage = `HTTP Error ${response.status}: ${response.statusText}`;
    }
    throw new Error(errorMessage);
  }
  
  return response.json();
}

export const api = {
  // Auth API
  auth: {
    register: async (email: string, password: str, fullName?: string) => {
      return apiFetch<{ id: number; email: string; full_name?: string }>('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, full_name: fullName }),
      });
    },
    login: async (email: string, password: str) => {
      // Use Form URL encoded parameters for OAuth2PasswordRequestForm
      const formData = new URLSearchParams();
      formData.append('username', email);
      formData.append('password', password);
      
      const response = await apiFetch<{
        access_token: string;
        token_type: string;
        user: { id: number; email: string; full_name?: string; created_at: string };
      }>('/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString(),
      });
      
      if (response.access_token) {
        localStorage.setItem('di_token', response.access_token);
        localStorage.setItem('di_user', JSON.stringify(response.user));
      }
      return response;
    },
    logout: () => {
      localStorage.removeItem('di_token');
      localStorage.removeItem('di_user');
    },
    getMe: async () => {
      return apiFetch<{ id: number; email: string; full_name?: string }>('/auth/me');
    },
    isAuthenticated: (): boolean => {
      if (typeof window === 'undefined') return false;
      return !!localStorage.getItem('di_token');
    },
    getUser: () => {
      if (typeof window === 'undefined') return null;
      const userStr = localStorage.getItem('di_user');
      return userStr ? JSON.parse(userStr) : null;
    }
  },

  // Dataset API
  datasets: {
    upload: async (file: File, name?: string): Promise<any> => {
      const formData = new FormData();
      formData.append('file', file);
      if (name) formData.append('name', name);
      
      return apiFetch<any>('/datasets/upload', {
        method: 'POST',
        // Fetch will automatically determine boundary for FormData, do not set Content-Type header manually
        body: formData,
      });
    },
    paste: async (pastedData: string, name?: string): Promise<any> => {
      const formData = new FormData();
      formData.append('pasted_data', pastedData);
      if (name) formData.append('name', name);
      
      return apiFetch<any>('/datasets/upload', {
        method: 'POST',
        body: formData,
      });
    },
    list: async (): Promise<any[]> => {
      return apiFetch<any[]>('/datasets');
    },
    get: async (id: number): Promise<any> => {
      return apiFetch<any>(`/datasets/${id}`);
    },
    delete: async (id: number): Promise<void> => {
      return apiFetch<void>(`/datasets/${id}`, { method: 'DELETE' });
    },
    preview: async (id: number, limit = 100): Promise<any[]> => {
      return apiFetch<any[]>(`/datasets/${id}/preview?limit=${limit}`);
    },
    getQuality: async (id: number): Promise<any> => {
      return apiFetch<any>(`/datasets/${id}/quality`);
    },
    getEDA: async (id: number): Promise<any> => {
      return apiFetch<any>(`/datasets/${id}/eda`);
    },
    getInsights: async (id: number): Promise<any> => {
      return apiFetch<any>(`/datasets/${id}/insights`);
    },
    getReportPdfUrl: (id: number): string => {
      const token = localStorage.getItem('di_token');
      return `${API_BASE_URL}/datasets/${id}/report/pdf?token=${token}`; // Token query fallback if needed or link tag standard
    },
    getReportExcelUrl: (id: number): string => {
      const token = localStorage.getItem('di_token');
      return `${API_BASE_URL}/datasets/${id}/report/excel?token=${token}`;
    }
  },

  // Predictions API
  predictions: {
    train: async (payload: {
      dataset_id: number;
      target_column: string;
      features: string[];
      model_type: 'regression' | 'classification';
      algorithm: 'linear' | 'random_forest' | 'xgboost';
    }): Promise<any> => {
      return apiFetch<any>('/predictions/train', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },
    list: async (datasetId?: number): Promise<any[]> => {
      const endpoint = datasetId ? `/predictions?dataset_id=${datasetId}` : '/predictions';
      return apiFetch<any[]>(endpoint);
    },
    delete: async (id: number): Promise<void> => {
      return apiFetch<void>(`/predictions/${id}`, { method: 'DELETE' });
    },
    predict: async (modelId: number, data: any[]): Promise<{ predictions: (number | string)[] }> => {
      return apiFetch<{ predictions: (number | string)[] }>(`/predictions/${modelId}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    }
  },

  // Conversational Chat API
  chat: {
    createSession: async (datasetId: number, title?: string): Promise<any> => {
      return apiFetch<any>('/chat/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataset_id: datasetId, title }),
      });
    },
    listSessions: async (datasetId?: number): Promise<any[]> => {
      const endpoint = datasetId ? `/chat/sessions?dataset_id=${datasetId}` : '/chat/sessions';
      return apiFetch<any[]>(endpoint);
    },
    getSession: async (sessionId: number): Promise<any> => {
      return apiFetch<any>(`/chat/sessions/${sessionId}`);
    },
    deleteSession: async (sessionId: number): Promise<void> => {
      return apiFetch<void>(`/chat/sessions/${sessionId}`, { method: 'DELETE' });
    },
    sendMessage: async (sessionId: number, message: string): Promise<any> => {
      return apiFetch<any>(`/chat/sessions/${sessionId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
    }
  }
};
