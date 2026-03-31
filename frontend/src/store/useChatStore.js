// ✅ frontend/src/store/useChatStore.js - PRODUCTION READY
import { create } from 'zustand';
import toast from 'react-hot-toast';
import { axiosInstance } from '../lib/axios';
import { useAuthStore } from './useAuthStore';

export const useChatStore = create((set, get) => ({
  messages: [],
  users: [],
  selectedUser: null,
  isUsersLoading: false,
  isMessagesLoading: false,
  chatError: null,

  // ✅ ONLY fetch users if authenticated
  getUsers: async () => {
    const { authUser, isCheckingAuth } = useAuthStore.getState();
    
    // ✅ Don't fetch if still checking auth or not authenticated
    if (isCheckingAuth || !authUser?._id) {
      if (import.meta.env.DEV && !authUser) {
        console.log('⏳ Skipping getUsers: not authenticated yet');
      }
      return;
    }
    
    set({ isUsersLoading: true, chatError: null });
    
    try {
      const res = await axiosInstance.get('/messages/users');
      set({ users: Array.isArray(res.data) ? res.data : [] });
    } catch (error) {
      const message = error?.message || 'Failed to load users';
      set({ chatError: message });
      
      // ✅ Handle 401 specially - session expired
      if (error?.status === 401) {
        toast.error('Session expired. Please login again.');
        // Optional: auto-redirect
        // window.location.href = '/login';
      } else {
        toast.error(message);
      }
    } finally {
      set({ isUsersLoading: false });
    }
  },

  getMessages: async (userId) => {
    const { authUser } = useAuthStore.getState();
    
    // ✅ Validate auth before fetching messages
    if (!authUser?._id) {
      set({ chatError: 'Please login to view messages' });
      return;
    }
    
    if (!userId) {
      set({ chatError: 'No user selected' });
      return;
    }
    
    set({ isMessagesLoading: true, chatError: null });
    
    try {
      const res = await axiosInstance.get(`/messages/${userId}`);
      set({ 
        messages: Array.isArray(res.data) ? res.data : [],
        chatError: null 
      });
    } catch (error) {
      const message = error?.message || 'Failed to load messages';
      set({ chatError: message });
      
      if (error?.status === 401) {
        toast.error('Session expired. Please login again.');
      } else {
        toast.error(message);
      }
    } finally {
      set({ isMessagesLoading: false });
    }
  },

  sendMessage: async (messageData) => {
    const { selectedUser, messages } = get();
    const { authUser } = useAuthStore.getState();
    
    // ✅ Validate before sending
    if (!authUser?._id) {
      toast.error('Please login to send messages');
      return { success: false };
    }
    
    if (!selectedUser?._id) {
      toast.error('No recipient selected');
      return { success: false };
    }
    
    try {
      const res = await axiosInstance.post(
        `/messages/send/${selectedUser._id}`, 
        messageData
      );
      
      // ✅ Optimistically update messages list
      const newMessage = res.data?.message || res.data;
      if (newMessage) {
        set({ messages: [...messages, newMessage] });
      }
      
      return { success: true, message: newMessage };
      
    } catch (error) {
      const message = error?.message || 'Failed to send message';
      
      if (error?.status === 401) {
        toast.error('Session expired. Please login again.');
      } else if (error?.status === 413) {
        toast.error('Image too large. Please try a smaller file.');
      } else {
        toast.error(message);
      }
      
      return { success: false, error: message };
    }
  },

  // ✅ Safe socket subscription
  subscribeToMessages: () => {
    const { selectedUser } = get();
    if (!selectedUser?._id) return;
    
    const socket = useAuthStore.getState().socket;
    if (!socket?.connected) {
      if (import.meta.env.DEV) {
        console.log('⏳ Socket not ready, skipping subscription');
      }
      return;
    }
    
    // ✅ Remove existing listener first to avoid duplicates
    socket.off('newMessage');
    
    socket.on('newMessage', (newMessage) => {
      // ✅ Only add messages from the selected conversation
      const isRelevant = 
        newMessage.senderId === selectedUser._id || 
        newMessage.receiverId === selectedUser._id;
      
      if (isRelevant) {
        set((state) => ({
          messages: [...state.messages, newMessage]
        }));
      }
    });
  },

  unsubscribeFromMessages: () => {
    const socket = useAuthStore.getState().socket;
    if (socket?.connected) {
      socket.off('newMessage');
    }
  },

  setSelectedUser: (selectedUser) => {
    // ✅ Unsubscribe from old user's messages first
    get().unsubscribeFromMessages();
    set({ selectedUser });
    // ✅ Subscribe to new user's messages after state update
    setTimeout(() => get().subscribeToMessages(), 50);
  },
  
  // ✅ Clear chat error manually
  clearChatError: () => set({ chatError: null }),
  
  // ✅ Reset chat state (for logout)
  reset: () => set({
    messages: [],
    users: [],
    selectedUser: null,
    chatError: null,
  }),
}));