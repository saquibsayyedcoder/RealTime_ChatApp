// ✅ frontend/src/store/useAuthStore.js - PRODUCTION READY
import { create } from 'zustand';
import { axiosInstance } from '../lib/axios.js';
import toast from 'react-hot-toast';
import { io } from 'socket.io-client';

const BASE_URL = import.meta.env.VITE_API_URL?.replace(/\/$/, '') || 'http://localhost:5001';

export const useAuthStore = create((set, get) => ({
  authUser: null,
  isSigningUp: false,
  isLoggingIn: false,
  isUpdatingProfile: false,
  isCheckingAuth: true,
  onlineUsers: [],
  socket: null,
  authError: null,

  // ✅ Check auth status on app load
  checkAuth: async () => {
    try {
      const res = await axiosInstance.get('/auth/check');
      const userData = res.data?.user || res.data;
      
      set({ 
        authUser: userData,
        authError: null 
      });
      
      // ✅ Only connect socket AFTER auth is confirmed
      if (userData?._id) {
        // Small delay to ensure cookie is fully established
        setTimeout(() => get().connectSocket(), 100);
      }
    } catch (error) {
      // ✅ Safe error handling
      const message = error?.message || 'Authentication check failed';
      
      if (import.meta.env.DEV) {
        console.log('ℹ️ CheckAuth error (expected if not logged in):', message);
      }
      
      set({ 
        authUser: null,
        authError: message 
      });
    } finally {
      set({ isCheckingAuth: false });
    }
  },

  // ✅ Signup with proper async flow
  signup: async (data) => {
    set({ isSigningUp: true, authError: null });
    
    try {
      const res = await axiosInstance.post('/auth/signup', data);
      const userData = res.data?.user || res.data;
      
      // ✅ Update state FIRST, then connect socket
      set({ authUser: userData });
      
      // ✅ Small delay ensures cookie is stored before socket connects
      setTimeout(() => {
        get().connectSocket();
        toast.success('Account created successfully');
        
        // ✅ Redirect to chat after successful signup
        const redirectPath = sessionStorage.getItem('redirectAfterLogin') || '/';
        sessionStorage.removeItem('redirectAfterLogin');
        if (window.location.pathname !== redirectPath) {
          window.location.href = redirectPath;
        }
      }, 150);
      
      return { success: true, user: userData };
      
    } catch (error) {
      const message = error?.message || 'Signup failed. Please try again.';
      set({ authError: message });
      toast.error(message);
      return { success: false, error: message };
    } finally {
      set({ isSigningUp: false });
    }
  },

  // ✅ Login with proper async flow
  login: async (data) => {
    set({ isLoggingIn: true, authError: null });
    
    try {
      const res = await axiosInstance.post('/auth/login', data);
      const userData = res.data?.user || res.data;
      
      set({ authUser: userData });
      
      // ✅ Delay socket connection to ensure cookie is ready
      setTimeout(() => {
        get().connectSocket();
        toast.success('Logged in successfully');
        
        // ✅ Handle post-login redirect
        const redirectPath = sessionStorage.getItem('redirectAfterLogin') || '/';
        sessionStorage.removeItem('redirectAfterLogin');
        if (window.location.pathname !== redirectPath) {
          window.location.href = redirectPath;
        }
      }, 150);
      
      return { success: true, user: userData };
      
    } catch (error) {
      const message = error?.message || 'Login failed. Please check your credentials.';
      set({ authError: message });
      toast.error(message);
      return { success: false, error: message };
    } finally {
      set({ isLoggingIn: false });
    }
  },

  logout: async () => {
    try {
      await axiosInstance.post('/auth/logout');
      get().disconnectSocket();
      set({ authUser: null, authError: null });
      toast.success('Logged out successfully');
      // ✅ Redirect to login after logout
      window.location.href = '/login';
    } catch (error) {
      const message = error?.message || 'Logout failed';
      toast.error(message);
      // Still clear local state even if backend call fails
      get().disconnectSocket();
      set({ authUser: null });
    }
  },

  updateProfile: async (data) => {
    set({ isUpdatingProfile: true });
    
    try {
      const res = await axiosInstance.put('/auth/update-profile', data);
      const userData = res.data?.user || res.data;
      
      set({ authUser: userData });
      toast.success('Profile updated successfully');
      return { success: true, user: userData };
      
    } catch (error) {
      const message = error?.message || 'Failed to update profile';
      toast.error(message);
      return { success: false, error: message };
    } finally {
      set({ isUpdatingProfile: false });
    }
  },

  // ✅ Socket connection with safety checks
  connectSocket: () => {
    const { authUser, socket } = get();
    
    // ✅ Don't connect if no user or already connected
    if (!authUser?._id || socket?.connected) {
      return;
    }
    
    try {
      const newSocket = io(BASE_URL, {
        query: { userId: authUser._id },
        transports: ['websocket', 'polling'], // ✅ Fallback transport
        reconnection: true,
        reconnectionAttempts: 5,
      });
      
      newSocket.on('connect', () => {
        if (import.meta.env.DEV) {
          console.log('🔌 Socket connected:', newSocket.id);
        }
      });
      
      newSocket.on('connect_error', (err) => {
        console.error('🚫 Socket connection error:', err.message);
      });
      
      newSocket.on('getOnlineUsers', (userIds) => {
        set({ onlineUsers: Array.isArray(userIds) ? userIds : [] });
      });
      
      set({ socket: newSocket });
      
    } catch (error) {
      console.error('❌ Failed to connect socket:', error);
    }
  },
  
  disconnectSocket: () => {
    const { socket } = get();
    if (socket?.connected) {
      socket.disconnect();
      if (import.meta.env.DEV) {
        console.log('🔌 Socket disconnected');
      }
    }
    set({ socket: null, onlineUsers: [] });
  },
  
  // ✅ Clear auth error manually if needed
  clearAuthError: () => set({ authError: null }),
}));