import { create } from 'zustand';
import axios from '../lib/axios';
import { connectSocket, disconnectSocket, getSocket } from '../lib/socket';

const loadBool = (key, fallback) => {
  const value = localStorage.getItem(key);
  if (value === null) return fallback;
  return value === 'true';
};

const persistBool = (key, value) => {
  localStorage.setItem(key, String(value));
};

const wireOnlineUsersListener = (set) => {
  const socket = getSocket();
  if (!socket) return;
  socket.off('getOnlineUsers');
  socket.on('getOnlineUsers', (users) => set({ onlineUsers: users }));
};

const reconnectSocket = (authUser, showOnlineStatus, set) => {
  if (!authUser?._id) return;
  disconnectSocket();
  connectSocket(authUser._id, showOnlineStatus);
  wireOnlineUsersListener(set);
};

export const useAuthStore = create((set, get) => ({
  authUser: null,
  isLoggingIn: false,
  isRegistering: false,
  isCheckingAuth: true,
  onlineUsers: [],
  authError: null,
  settingsError: '',

  notificationSound: loadBool('notificationSound', true),
  messagePreview: loadBool('messagePreview', true),
  desktopNotifications: loadBool('desktopNotifications', false),
  showOnlineStatus: loadBool('showOnlineStatus', true),
  showReadReceipts: loadBool('showReadReceipts', true),
  enterToSend: loadBool('enterToSend', true),
  compactMode: loadBool('compactMode', false),
  showTimestamps: loadBool('showTimestamps', true),
  darkMode: loadBool('darkMode', true),

  setAuthUser: (authUser) => set({ authUser }),
  clearAuthError: () => set({ authError: null }),
  clearSettingsError: () => set({ settingsError: '' }),

  toggleNotificationSound: () =>
    set((state) => {
      const value = !state.notificationSound;
      persistBool('notificationSound', value);
      return { notificationSound: value };
    }),

  toggleMessagePreview: () =>
    set((state) => {
      const value = !state.messagePreview;
      persistBool('messagePreview', value);
      return { messagePreview: value };
    }),

  toggleDesktopNotifications: async () => {
    const enabled = get().desktopNotifications;
    if (enabled) {
      persistBool('desktopNotifications', false);
      set({ desktopNotifications: false, settingsError: '' });
      return;
    }

    if (typeof Notification === 'undefined') {
      set({ settingsError: 'Desktop notifications are not supported' });
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      persistBool('desktopNotifications', true);
      set({ desktopNotifications: true, settingsError: '' });
      return;
    }

    set({ settingsError: 'Permission denied by browser' });
  },

  toggleShowOnlineStatus: () =>
    set((state) => {
      const value = !state.showOnlineStatus;
      persistBool('showOnlineStatus', value);
      reconnectSocket(state.authUser, value, set);
      return { showOnlineStatus: value };
    }),

  toggleShowReadReceipts: () =>
    set((state) => {
      const value = !state.showReadReceipts;
      persistBool('showReadReceipts', value);
      return { showReadReceipts: value };
    }),

  toggleEnterToSend: () =>
    set((state) => {
      const value = !state.enterToSend;
      persistBool('enterToSend', value);
      return { enterToSend: value };
    }),

  toggleCompactMode: () =>
    set((state) => {
      const value = !state.compactMode;
      persistBool('compactMode', value);
      return { compactMode: value };
    }),

  toggleShowTimestamps: () =>
    set((state) => {
      const value = !state.showTimestamps;
      persistBool('showTimestamps', value);
      return { showTimestamps: value };
    }),

  toggleDarkMode: () =>
    set((state) => {
      const value = !state.darkMode;
      persistBool('darkMode', value);
      return { darkMode: value };
    }),

  applySettings: (patch) =>
    set((state) => {
      const nextState = { ...state, ...patch };
      Object.keys(patch).forEach((key) => {
        if (typeof patch[key] === 'boolean') {
          persistBool(key, patch[key]);
        }
      });
      if (Object.prototype.hasOwnProperty.call(patch, 'showOnlineStatus')) {
        reconnectSocket(nextState.authUser, nextState.showOnlineStatus, set);
      }
      return patch;
    }),

  login: async (data) => {
    set({ isLoggingIn: true, authError: null });
    try {
      const res = await axios.post('/auth/login', data);
      const token = res.data.token;
      const authUser = res.data.user || res.data;

      if (token) localStorage.setItem('token', token);
      set({ authUser });

      if (authUser?._id) {
        connectSocket(authUser._id, get().showOnlineStatus);
        wireOnlineUsersListener(set);
      }
    } catch (error) {
      const message = error.response?.data?.message || 'Login failed';
      set({ authError: message });
      throw error;
    } finally {
      set({ isLoggingIn: false });
    }
  },

  register: async (data) => {
    set({ isRegistering: true, authError: null });
    try {
      const res = await axios.post('/auth/register', data);
      const token = res.data.token;
      const authUser = res.data.user || res.data;

      if (token) localStorage.setItem('token', token);
      set({ authUser });

      if (authUser?._id) {
        connectSocket(authUser._id, get().showOnlineStatus);
        wireOnlineUsersListener(set);
      }
    } catch (error) {
      const message = error.response?.data?.message || 'Registration failed';
      set({ authError: message });
      throw error;
    } finally {
      set({ isRegistering: false });
    }
  },

  checkAuth: async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      set({ authUser: null, onlineUsers: [], isCheckingAuth: false });
      return;
    }

    try {
      const res = await axios.get('/auth/check');
      const authUser = res.data;
      set({ authUser });

      if (authUser?._id) {
        connectSocket(authUser._id, get().showOnlineStatus);
        wireOnlineUsersListener(set);
      }
    } catch {
      localStorage.removeItem('token');
      disconnectSocket();
      set({ authUser: null, onlineUsers: [] });
    } finally {
      set({ isCheckingAuth: false });
    }
  },

  deleteAccount: async () => {
    await axios.delete('/users/delete-account');
    localStorage.removeItem('token');
    disconnectSocket();
    set({ authUser: null, onlineUsers: [], authError: null });
  },

  logout: () => {
    localStorage.removeItem('token');
    disconnectSocket();
    set({ authUser: null, onlineUsers: [], authError: null });
  },
}));
