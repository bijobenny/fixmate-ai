import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import { Platform } from 'react-native';

const STORAGE_KEYS = {
  API_URL: '@fixmate_api_base_url',
  TOKEN: '@fixmate_auth_token',
};

export function getDefaultBaseUrl() {
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:8000';
  }
  return 'http://localhost:8000';
}

const apiClient = axios.create({
  baseURL: getDefaultBaseUrl(),
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  try {
    const [savedUrl, token] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.API_URL),
      AsyncStorage.getItem(STORAGE_KEYS.TOKEN),
    ]);
    if (savedUrl) {
      config.baseURL = savedUrl.replace(/\/+$/, '');
    }
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Fall back to default baseURL
  }
  return config;
});

async function appendFileToFormData(formData, fieldName, fileAsset, fallbackName, fallbackType) {
  const filename = fileAsset.fileName || fileAsset.name || fallbackName;
  const mimeType = fileAsset.mimeType || fallbackType;

  if (Platform.OS === 'web') {
    if (fileAsset.file instanceof File || fileAsset.file instanceof Blob) {
      formData.append(fieldName, fileAsset.file, filename);
      return;
    }
    const resp = await fetch(fileAsset.uri);
    const blob = await resp.blob();
    formData.append(fieldName, blob, filename);
    return;
  }

  formData.append(fieldName, {
    uri: fileAsset.uri,
    name: filename,
    type: mimeType,
  });
}

export const apiService = {
  async getBaseUrl() {
    const saved = await AsyncStorage.getItem(STORAGE_KEYS.API_URL);
    return saved || getDefaultBaseUrl();
  },

  async setBaseUrl(url) {
    const clean = url.trim().replace(/\/+$/, '');
    await AsyncStorage.setItem(STORAGE_KEYS.API_URL, clean);
    apiClient.defaults.baseURL = clean;
    return clean;
  },

  async setAuthToken(token) {
    if (!token) {
      await AsyncStorage.removeItem(STORAGE_KEYS.TOKEN);
    } else {
      await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, token);
    }
  },

  async getAuthToken() {
    return AsyncStorage.getItem(STORAGE_KEYS.TOKEN);
  },

  async checkHealth() {
    const { data } = await apiClient.get('/api/health');
    return data;
  },

  // Auth
  async register({ full_name, email, password, preferred_language = 'en' }) {
    const { data } = await apiClient.post('/api/auth/register', {
      full_name,
      email,
      password,
      preferred_language,
    });
    return data;
  },

  async login({ email, password }) {
    const { data } = await apiClient.post('/api/auth/login', {
      email,
      password,
    });
    return data;
  },

  async getMe() {
    const { data } = await apiClient.get('/api/auth/me');
    return data;
  },

  async updateLanguage(preferred_language) {
    const { data } = await apiClient.patch('/api/auth/language', {
      preferred_language,
    });
    return data;
  },

  // RAG Chat & History
  async sendChat({
    question,
    category = null,
    conversation_id = null,
    language = 'en',
    is_error_explanation = false,
    similarity_threshold = null,
  }) {
    const body = {
      question,
      category,
      conversation_id,
      language,
      is_error_explanation,
    };
    if (similarity_threshold !== null) {
      body.similarity_threshold = similarity_threshold;
    }
    const { data } = await apiClient.post('/api/chat', body);
    return data;
  },

  async sendHybridChat({
    question,
    category = null,
    conversation_id = null,
    language = 'en',
    search_mode = 'internal_first',
    device_context = null,
    similarity_threshold = null,
  }) {
    const body = {
      question,
      category,
      conversation_id,
      language,
      search_mode,
    };
    if (device_context) {
      body.device_context = device_context;
    }
    if (similarity_threshold !== null) {
      body.similarity_threshold = similarity_threshold;
    }
    const { data } = await apiClient.post('/api/chat/hybrid', body);
    return data;
  },

  async submitFeedback({ message_id, is_helpful, comment = null }) {
    const { data } = await apiClient.post('/api/chat/feedback', {
      message_id,
      is_helpful,
      comment,
    });
    return data;
  },

  async listHistory() {
    const { data } = await apiClient.get('/api/history');
    return data;
  },

  async getConversationDetail(conversationId) {
    const { data } = await apiClient.get(`/api/history/${conversationId}`);
    return data;
  },

  async deleteConversation(conversationId) {
    const { data } = await apiClient.delete(`/api/history/${conversationId}`);
    return data;
  },

  // Interactive Diagnosis
  async saveDeviceInfo(devicePayload) {
    const { data } = await apiClient.post('/api/diagnosis/device', devicePayload);
    return data;
  },

  async getLatestDeviceInfo() {
    const { data } = await apiClient.get('/api/diagnosis/device/latest');
    return data;
  },

  async sendPersonalizedChat(payload) {
    const { data } = await apiClient.post('/api/chat/personalized', payload);
    return data;
  },

  async startDiagnosis({ problem, category = null, language = 'en' }) {
    const { data } = await apiClient.post('/api/diagnosis/start', {
      problem,
      category,
      language,
    });
    return data;
  },

  async answerDiagnosis({ session_id, answer }) {
    const { data } = await apiClient.post('/api/diagnosis/answer', {
      session_id,
      answer,
    });
    return data;
  },

  async skipDiagnosis({ session_id }) {
    const { data } = await apiClient.post('/api/diagnosis/skip', {
      session_id,
    });
    return data;
  },

  // Screenshot Image Analysis
  async analyzeErrorImage({ imageAsset, user_note = '', language = 'en' }) {
    const formData = new FormData();
    await appendFileToFormData(
      formData,
      'file',
      imageAsset,
      'error_screenshot.png',
      'image/png'
    );
    formData.append('user_note', user_note || '');
    formData.append('language', language);

    const { data } = await apiClient.post('/api/image/analyze', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  // Error Log & Code Analyzer
  async analyzeErrorLog({
    error_text,
    category = null,
    language = 'en',
    similarity_threshold = null,
  }) {
    const body = { error_text, category, language };
    if (similarity_threshold !== null) {
      body.similarity_threshold = similarity_threshold;
    }
    const { data } = await apiClient.post('/api/errors/analyze', body);
    return data;
  },

  async getErrorHistory() {
    const { data } = await apiClient.get('/api/errors/history');
    return data;
  },

  // Interactive Step-by-Step Troubleshooting
  async startTroubleshooting({
    problem_title,
    category = 'general',
    steps,
    conversation_id = null,
    message_id = null,
  }) {
    const { data } = await apiClient.post('/api/troubleshooting/start', {
      problem_title,
      category,
      steps,
      conversation_id,
      message_id,
    });
    return data;
  },

  async stepTroubleshooting({ runId, action, note = null }) {
    const { data } = await apiClient.post(`/api/troubleshooting/${runId}/step`, {
      action,
      note,
    });
    return data;
  },

  async feedbackTroubleshooting({ runId, resolved, note = null }) {
    const { data } = await apiClient.post(`/api/troubleshooting/${runId}/feedback`, {
      resolved,
      note,
    });
    return data;
  },

  // Admin Knowledge Base Management
  async listKbDocuments() {
    const { data } = await apiClient.get('/api/kb/documents');
    return data;
  },

  async uploadKbDocument({ fileAsset, category, replace_existing = true }) {
    const formData = new FormData();
    await appendFileToFormData(
      formData,
      'file',
      fileAsset,
      'document.pdf',
      'application/pdf'
    );
    formData.append('category', category);
    formData.append('replace_existing', replace_existing ? 'true' : 'false');

    const { data } = await apiClient.post('/api/kb/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async deleteKbDocument(docId) {
    const { data } = await apiClient.delete(`/api/kb/documents/${docId}`);
    return data;
  },

  async triggerIngest(forceReindex = false) {
    const { data } = await apiClient.post(
      `/api/rag/ingest?force_reindex=${forceReindex ? 'true' : 'false'}`
    );
    return data;
  },

  // Admin Analytics
  async getAnalyticsOverview() {
    const { data } = await apiClient.get('/api/analytics/overview');
    return data;
  },

  // Research Evaluation
  async getEvaluationDataset() {
    const { data } = await apiClient.get('/api/evaluation/dataset');
    return data;
  },

  async runEvaluation({
    run_name = 'RAG vs Baseline Comparison',
    top_k = 4,
    similarity_threshold = 0.25,
    include_live_gemini = false,
  }) {
    const { data } = await apiClient.post('/api/evaluation/run', {
      run_name,
      top_k,
      similarity_threshold,
      include_live_gemini,
    });
    return data;
  },

  async listEvaluationHistory() {
    const { data } = await apiClient.get('/api/evaluation/history');
    return data;
  },
};

export function extractApiError(error) {
  if (error?.response?.data?.detail) {
    const detail = error.response.data.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
      return detail.map((d) => d.msg || JSON.stringify(d)).join(', ');
    }
  }
  if (error?.code === 'ECONNABORTED') {
    return 'Request timed out. Please verify the FastAPI backend is running.';
  }
  if (error?.message === 'Network Error') {
    return 'Cannot reach FastAPI backend. Check server URL in Settings and ensure uvicorn is running.';
  }
  return error?.message || 'An unexpected error occurred.';
}
