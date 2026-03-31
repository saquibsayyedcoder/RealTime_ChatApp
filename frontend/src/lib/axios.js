// import axios from "axios";

// export const axiosInstance = axios.create({
//   baseURL: import.meta.env.MODE === "development" ? "http://localhost:5001/api" : "/api",
//   withCredentials: true,
// });

// ✅ frontend/src/lib/axios.js - PRODUCTION READY
import axios from 'axios';

// ✅ Safe baseURL construction (handles trailing slashes)
const getBaseURL = () => {
  const url = import.meta.env.VITE_API_URL?.trim();
  if (!url) {
    console.warn('⚠️ VITE_API_URL not set, using fallback');
    return 'http://localhost:5001';
  }
  // Remove trailing slash if present
  return url.replace(/\/$/, '');
};

export const axiosInstance = axios.create({
  baseURL: `${getBaseURL()}/api`,  // ✅ Always appends /api correctly
  withCredentials: true,            // ✅ CRITICAL: Send cookies with requests
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,  // ✅ 15 second timeout for production
});

// ✅ Request interceptor for debugging (dev only)
axiosInstance.interceptors.request.use(
  (config) => {
    if (import.meta.env.DEV) {
      console.log(`📤 ${config.method?.toUpperCase()} ${config.url}`);
    }
    return config;
  },
  (error) => {
    console.error('🚫 Request error:', error.message);
    return Promise.reject(error);
  }
);

// ✅ Response interceptor for centralized error handling
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    // ✅ Safe error extraction - never assume response exists
    const errorMessage = error.response?.data?.message 
      || error.request 
        ? 'No response from server. Please check your connection.' 
        : error.message || 'Request failed';
    
    const errorCode = error.response?.data?.code || 'UNKNOWN_ERROR';
    const status = error.response?.status;
    
    // ✅ Log in development only
    if (import.meta.env.DEV) {
      console.error('🚫 Response error:', {
        status,
        url: error.config?.url,
        message: errorMessage,
        code: errorCode,
      });
    }
    
    // ✅ Handle 401 globally - session expired
    if (status === 401) {
      // Avoid redirect loops
      if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/signup')) {
        // Store attempted URL for post-login redirect
        sessionStorage.setItem('redirectAfterLogin', window.location.pathname + window.location.search);
        // Optional: show user-friendly message
        // toast.error('Session expired. Please login again.');
      }
    }
    
    // ✅ Return structured error for components to handle
    return Promise.reject({
      message: errorMessage,
      code: errorCode,
      status,
      originalError: error,
    });
  }
);

export default axiosInstance;