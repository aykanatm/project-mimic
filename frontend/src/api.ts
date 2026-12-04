import axios from 'axios';

const API_BASE_URL = ''; 
// Using an empty string allows axios to use the current origin (e.g., http://localhost)
// This is essential for the Nginx reverse proxy setup to work without CORS issues.

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface Bin {
  id: string;
  created_at: string;
  description: string | null;
  mock_status: number;
  mock_body: string | null;
  mock_headers: string | null;
  is_file_download: number;
  is_streaming: number;
  file_size: number;
}

export interface RequestLog {
  id: number;
  bin_id: string;
  method: string;
  url: string;
  headers: string;
  body: string | null;
  query_params: string | null;
  timestamp: string;
}

export interface BinsResponse {
  data: Bin[];
  total: number;
  page: number;
  limit: number;
}

export const binService = {
  async getBins(page = 1, limit = 10, search = ''): Promise<BinsResponse> {
    const response = await api.get(`/api/bins?page=${page}&limit=${limit}${search ? `&search=${encodeURIComponent(search)}` : ''}`);
    return response.data;
  },

  async createBin(config: { 
    description?: string, 
    mock_status?: number, 
    mock_body?: any, 
    mock_headers?: any,
    is_file_download?: boolean,
    is_streaming?: boolean, // FIX-08: include in the type (modals send it)
    file_size?: number
  }): Promise<{ id: string }> {
    const response = await api.post('/api/bins', config);
    return response.data;
  },

  async deleteBin(id: string): Promise<void> {
    await api.delete(`/api/bins/${id}`);
  },

  async updateConfig(id: string, config: { 
    description: string,
    mock_status: number, 
    mock_body: any, 
    mock_headers: any,
    is_file_download: boolean,
    is_streaming: boolean, // FIX-08: include in the type (modal sends it)
    file_size: number
  }): Promise<void> {
    await api.put(`/api/bins/${id}/config`, config);
  },

  async getRequests(id: string): Promise<RequestLog[]> {
    const response = await api.get(`/api/bins/${id}/requests`);
    return response.data;
  },

  async clearRequests(id: string): Promise<void> {
    await api.delete(`/api/bins/${id}/requests`);
  },

  async getBin(id: string): Promise<Bin> {
    // Note: The backend doesn't have a GET /api/bins/:id yet, 
    // but we can use the existing logic or add it.
    // For now, let's assume we need to add this endpoint to the backend too.
    const response = await api.get(`/api/bins/${id}`);
    return response.data;
  },
};

export default api;