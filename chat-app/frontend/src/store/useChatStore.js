import { create } from 'zustand';
import axios from '../lib/axios';
import { getSocket } from '../lib/socket';
import { useAuthStore } from './useAuthStore';

const playNotificationSound = () => {
  const sound = new Audio('/sounds/message.mp3');
  sound.volume = 0.4;
  sound.play().catch(() => {});
};

const showDesktopNotification = (senderName, previewText, icon) => {
  if (typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;
  new Notification(senderName, {
    body: previewText,
    icon: icon || '/favicon.ico',
  });
};

export const useChatStore = create((set, get) => ({
  messages: [],
  users: [],
  usersError: '',
  selectedUser: null,
  isUsersLoading: false,
  isMessagesLoading: false,
  replyingTo: null,
  setSelectedUser: (user) => set({ selectedUser: user }),
  setMessages: (messages) => set({ messages }),
  setReplyingTo: (message) => set({ replyingTo: message }),
  clearReplyingTo: () => set({ replyingTo: null }),

  getUsers: async () => {
    set({ isUsersLoading: true, usersError: '' });
    try {
      const res = await axios.get('/messages/users');
      set({ users: res.data });
    } catch (error) {
      const message =
        error.response?.data?.message ||
        'Unable to load users. Check backend and try again.';
      set({ users: [], usersError: message });
    } finally {
      set({ isUsersLoading: false });
    }
  },

  getMessages: async (userId) => {
    set({ isMessagesLoading: true });
    try {
      const res = await axios.get(`/messages/${userId}`);
      set({ messages: res.data });
      get().subscribeToMessages();
    } finally {
      set({ isMessagesLoading: false });
    }
  },

  markMessagesSeen: async (userId) => {
    try {
      await axios.put(`/messages/mark-seen/${userId}`);
    } catch (error) {
      console.error('Failed to mark seen:', error);
    }
  },

  clearChat: async (userId) => {
    await axios.delete(`/messages/clear/${userId}`);
    set({ messages: [] });
  },

  sendMessage: async (data) => {
    const { receiverId, formData } = data;
    if (!receiverId || !formData) return;

    try {
      const res = await axios.post(`/messages/send/${receiverId}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      set((state) => ({ messages: [...state.messages, res.data] }));
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  },

  deleteMessage: async (messageId, deleteType) => {
    if (!messageId || !deleteType) return;

    try {
      const socket = getSocket();
      const authUserId = useAuthStore.getState().authUser?._id;
      const localMessage = get().messages.find((msg) => msg._id === messageId);
      const resolvedReceiverId =
        localMessage &&
        (typeof localMessage.senderId === 'object'
          ? localMessage.senderId?._id
          : localMessage.senderId) === authUserId
          ? typeof localMessage.receiverId === 'object'
            ? localMessage.receiverId?._id
            : localMessage.receiverId
          : typeof localMessage.senderId === 'object'
            ? localMessage.senderId?._id
            : localMessage.senderId;

      const res = await axios.delete(`/messages/${messageId}`, {
        data: { deleteType },
      });

      if (deleteType === 'self') {
        set((state) => ({
          messages: state.messages.filter((msg) => msg._id !== messageId),
        }));
        return;
      }

      set((state) => ({
        messages: state.messages.map((msg) =>
          msg._id === messageId ? { ...msg, ...res.data } : msg
        ),
      }));

      if (deleteType === 'everyone' && socket && resolvedReceiverId) {
        socket.emit('messageDeleted', {
          receiverId: resolvedReceiverId,
          message: res.data,
        });
      }
    } catch (error) {
      console.error('Failed to delete message:', error);
    }
  },

  editMessage: async (messageId, newMessage) => {
    if (!messageId) return;

    try {
      const socket = getSocket();
      const authUserId = useAuthStore.getState().authUser?._id;
      const localMessage = get().messages.find((msg) => msg._id === messageId);
      const resolvedReceiverId =
        localMessage &&
        (typeof localMessage.senderId === 'object'
          ? localMessage.senderId?._id
          : localMessage.senderId) === authUserId
          ? typeof localMessage.receiverId === 'object'
            ? localMessage.receiverId?._id
            : localMessage.receiverId
          : typeof localMessage.senderId === 'object'
            ? localMessage.senderId?._id
            : localMessage.senderId;

      const res = await axios.put(`/messages/edit/${messageId}`, {
        message: newMessage,
      });

      set((state) => ({
        messages: state.messages.map((msg) =>
          msg._id === messageId ? { ...msg, ...res.data } : msg
        ),
      }));

      if (socket && resolvedReceiverId) {
        socket.emit('messageEdited', {
          receiverId: resolvedReceiverId,
          message: res.data,
        });
      }
    } catch (error) {
      console.error('Failed to edit message:', error);
    }
  },

  toggleStar: async (messageId) => {
    if (!messageId) return;

    try {
      const res = await axios.put(`/messages/star/${messageId}`);
      set((state) => ({
        messages: state.messages.map((msg) =>
          msg._id === messageId ? { ...msg, ...res.data } : msg
        ),
      }));
    } catch (error) {
      console.error('Failed to toggle star:', error);
    }
  },

  subscribeToMessages: () => {
    const socket = getSocket();
    if (!socket) return;

    socket.off('newMessage');
    socket.off('messagesSeen');
    socket.off('messageDelivered');
    socket.off('messageDeleted');
    socket.off('messageEdited');

    socket.on('newMessage', (newMessage) => {
      const selectedUser = get().selectedUser;
      const senderId =
        typeof newMessage.senderId === 'object'
          ? newMessage.senderId?._id
          : newMessage.senderId;

      const authState = useAuthStore.getState();
      const senderName =
        typeof newMessage.senderId === 'object'
          ? newMessage.senderId?.username || 'New message'
          : 'New message';
      const preview =
        authState.messagePreview && newMessage.message
          ? newMessage.message
          : 'New message';
      const shouldNotify = document.visibilityState !== 'visible';

      if (authState.notificationSound) {
        playNotificationSound();
      }

      if (authState.desktopNotifications && shouldNotify) {
        showDesktopNotification(senderName, preview, newMessage.senderId?.profilePic);
      }

      if (senderId === selectedUser?._id) {
        set((state) => ({ messages: [...state.messages, newMessage] }));
      }
    });

    socket.on('messagesSeen', ({ senderId, receiverId }) => {
      const authUserId = useAuthStore.getState().authUser?._id;
      if (authUserId !== senderId && authUserId !== receiverId) return;

      set((state) => ({
        messages: state.messages.map((msg) => {
          const mine =
            (typeof msg.senderId === 'object' ? msg.senderId?._id : msg.senderId) ===
            authUserId;
          return mine ? { ...msg, status: 'seen', seen: true } : msg;
        }),
      }));
    });

    socket.on('messageDelivered', ({ messageId }) => {
      const authUserId = useAuthStore.getState().authUser?._id;
      set((state) => ({
        messages: state.messages.map((msg) => {
          if (msg._id !== messageId) return msg;
          const mine =
            (typeof msg.senderId === 'object' ? msg.senderId?._id : msg.senderId) ===
            authUserId;
          return mine ? { ...msg, status: 'delivered' } : msg;
        }),
      }));
    });

    socket.on('messageDeleted', (deletedMessage) => {
      set((state) => ({
        messages: state.messages.map((msg) =>
          msg._id === deletedMessage._id ? { ...msg, ...deletedMessage } : msg
        ),
      }));
    });

    socket.on('messageEdited', (editedMessage) => {
      set((state) => ({
        messages: state.messages.map((msg) =>
          msg._id === editedMessage._id ? { ...msg, ...editedMessage } : msg
        ),
      }));
    });
  },

  unsubscribeFromMessages: () => {
    const socket = getSocket();
    socket?.off('newMessage');
    socket?.off('messagesSeen');
    socket?.off('messageDelivered');
    socket?.off('messageDeleted');
    socket?.off('messageEdited');
  },
}));
