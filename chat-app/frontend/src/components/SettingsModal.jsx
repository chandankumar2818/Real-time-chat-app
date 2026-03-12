import { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { useChatStore } from '../store/useChatStore';
import axios from '../lib/axios';

const tabs = [
  { key: 'profile', label: 'Profile', icon: '\uD83D\uDC64' },
  { key: 'appearance', label: 'Appearance', icon: '\uD83C\uDFA8' },
  { key: 'notifications', label: 'Notifications', icon: '\uD83D\uDD14' },
  { key: 'privacy', label: 'Privacy', icon: '\uD83D\uDD12' },
  { key: 'chat', label: 'Chat', icon: '\uD83D\uDCAC' },
];

const findTabFromSearch = (query) => {
  const q = query.toLowerCase();
  if (!q) return null;
  if (q.includes('profile') || q.includes('username')) return 'profile';
  if (q.includes('theme') || q.includes('appearance') || q.includes('dark'))
    return 'appearance';
  if (
    q.includes('notification') ||
    q.includes('sound') ||
    q.includes('preview') ||
    q.includes('desktop')
  )
    return 'notifications';
  if (q.includes('privacy') || q.includes('online') || q.includes('receipt'))
    return 'privacy';
  if (q.includes('chat') || q.includes('timestamp') || q.includes('compact') || q.includes('enter'))
    return 'chat';
  return null;
};

function ToggleRow({ title, subtext, checked, onChange }) {
  return (
    <div className="toggle-row">
      <div>
        <h4>{title}</h4>
        <p>{subtext}</p>
      </div>
      <label className="switch">
        <input type="checkbox" checked={checked} onChange={onChange} />
        <span className="slider"></span>
      </label>
    </div>
  );
}

function SettingsModal({ onClose }) {
  const authUser = useAuthStore((state) => state.authUser);
  const setAuthUser = useAuthStore((state) => state.setAuthUser);
  const applySettings = useAuthStore((state) => state.applySettings);
  const clearSettingsError = useAuthStore((state) => state.clearSettingsError);
  const settingsError = useAuthStore((state) => state.settingsError);
  const deleteAccount = useAuthStore((state) => state.deleteAccount);

  const selectedUser = useChatStore((state) => state.selectedUser);
  const clearChat = useChatStore((state) => state.clearChat);

  const [activeTab, setActiveTab] = useState('profile');
  const [search, setSearch] = useState('');
  const [username, setUsername] = useState(authUser?.username || '');
  const [profileError, setProfileError] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [closeWarning, setCloseWarning] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);

  const [draft, setDraft] = useState({
    notificationSound: useAuthStore.getState().notificationSound,
    messagePreview: useAuthStore.getState().messagePreview,
    desktopNotifications: useAuthStore.getState().desktopNotifications,
    showOnlineStatus: useAuthStore.getState().showOnlineStatus,
    showReadReceipts: useAuthStore.getState().showReadReceipts,
    enterToSend: useAuthStore.getState().enterToSend,
    compactMode: useAuthStore.getState().compactMode,
    showTimestamps: useAuthStore.getState().showTimestamps,
    darkMode: useAuthStore.getState().darkMode,
  });

  const initialSnapshotRef = useRef(
    JSON.stringify({ username: authUser?.username || '', ...draft })
  );

  const currentSnapshot = JSON.stringify({ username, ...draft });
  const hasUnsaved = currentSnapshot !== initialSnapshotRef.current;

  useEffect(() => {
    const nextTab = findTabFromSearch(search);
    if (nextTab) setActiveTab(nextTab);
  }, [search]);

  const closeWithGuard = () => {
    if (hasUnsaved) {
      setCloseWarning(true);
      return;
    }
    onClose();
  };

  const handleSaveAll = async () => {
    clearSettingsError();
    applySettings(draft);
    if (username.trim() && username.trim() !== authUser?.username) {
      if (username.trim().length < 3) {
        setProfileError('Username must be at least 3 characters');
        return;
      }
      try {
        const res = await axios.put('/users/update-profile', {
          username: username.trim(),
        });
        setAuthUser(res.data);
      } catch (error) {
        setProfileError(error.response?.data?.message || 'Failed to update profile');
        return;
      }
    }
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={closeWithGuard}>
      <div className="modal-card settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <h2>Settings</h2>
          <button className="settings-close" type="button" onClick={closeWithGuard}>
            {'\u2715'}
          </button>
        </div>

        <input
          type="text"
          placeholder="Search settings..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="settings-search"
        />

        <div className="settings-tabs">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`settings-tab ${activeTab === tab.key ? 'active' : ''} ${
                findTabFromSearch(search) === tab.key ? 'highlight' : ''
              }`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span className="tab-icon">{tab.icon}</span>
              <span className="tab-label">{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="settings-body">
          {activeTab === 'profile' ? (
            <>
              <h3>Profile</h3>
              <div className="modal-avatar">{authUser?.username?.[0]?.toUpperCase() || '?'}</div>
              <input
                type="text"
                value={username}
                placeholder="Username"
                onChange={(e) => {
                  setProfileError('');
                  setUsername(e.target.value);
                }}
              />
              {profileError ? <p className="auth-error">{profileError}</p> : null}
            </>
          ) : null}

          {activeTab === 'appearance' ? (
            <>
              <h3>Appearance</h3>
              <ToggleRow
                title="Dark Mode"
                subtext="Use dark color theme across the app"
                checked={draft.darkMode}
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    darkMode: !prev.darkMode,
                  }))
                }
              />
            </>
          ) : null}

          {activeTab === 'notifications' ? (
            <>
              <h3>Notifications</h3>
              <ToggleRow
                title="Message Sound"
                subtext="Play sound when message received"
                checked={draft.notificationSound}
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    notificationSound: !prev.notificationSound,
                  }))
                }
              />
              <hr className="settings-divider" />
              <ToggleRow
                title="Message Preview"
                subtext="Show message content in notifications"
                checked={draft.messagePreview}
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    messagePreview: !prev.messagePreview,
                  }))
                }
              />
              <hr className="settings-divider" />
              <ToggleRow
                title="Desktop Notifications"
                subtext="Show notifications even when tab is not active"
                checked={draft.desktopNotifications}
                onChange={async () => {
                  if (!draft.desktopNotifications) {
                    if (typeof Notification !== 'undefined') {
                      const permission = await Notification.requestPermission();
                      if (permission !== 'granted') {
                        useAuthStore.setState({
                          settingsError: 'Permission denied by browser',
                        });
                        return;
                      }
                    }
                  }
                  clearSettingsError();
                  setDraft((prev) => ({
                    ...prev,
                    desktopNotifications: !prev.desktopNotifications,
                  }));
                }}
              />
              {settingsError ? <p className="auth-error">{settingsError}</p> : null}
            </>
          ) : null}

          {activeTab === 'privacy' ? (
            <>
              <h3>Privacy</h3>
              <ToggleRow
                title="Show Online Status"
                subtext="Let others see when you are online"
                checked={draft.showOnlineStatus}
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    showOnlineStatus: !prev.showOnlineStatus,
                  }))
                }
              />
              <hr className="settings-divider" />
              <ToggleRow
                title="Read Receipts"
                subtext="Show others when you have read their messages"
                checked={draft.showReadReceipts}
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    showReadReceipts: !prev.showReadReceipts,
                  }))
                }
              />
              <hr className="settings-divider" />
              <h4 className="danger-title">Danger Zone</h4>
              <button
                type="button"
                className="danger-btn"
                onClick={() => setDeleteOpen(true)}
              >
                Delete Account
              </button>
            </>
          ) : null}

          {activeTab === 'chat' ? (
            <>
              <h3>Chat</h3>
              <ToggleRow
                title="Enter to Send"
                subtext="Press Enter to send, Shift+Enter for new line"
                checked={draft.enterToSend}
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    enterToSend: !prev.enterToSend,
                  }))
                }
              />
              <hr className="settings-divider" />
              <ToggleRow
                title="Compact Mode"
                subtext="Reduce spacing between messages"
                checked={draft.compactMode}
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    compactMode: !prev.compactMode,
                  }))
                }
              />
              <hr className="settings-divider" />
              <ToggleRow
                title="Show Timestamps"
                subtext="Show time below each message"
                checked={draft.showTimestamps}
                onChange={() =>
                  setDraft((prev) => ({
                    ...prev,
                    showTimestamps: !prev.showTimestamps,
                  }))
                }
              />
              <hr className="settings-divider" />
              <button
                type="button"
                className="danger-btn"
                disabled={!selectedUser}
                onClick={() => setClearConfirm(true)}
              >
                Clear Chat
              </button>
            </>
          ) : null}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn-save" onClick={handleSaveAll}>
            Save Changes
          </button>
          <button type="button" className="btn-cancel" onClick={closeWithGuard}>
            Cancel
          </button>
        </div>
      </div>

      {closeWarning ? (
        <div className="confirm-popup">
          <p>You have unsaved changes</p>
          <div className="modal-actions">
            <button
              type="button"
              className="btn-cancel"
              onClick={() => {
                setCloseWarning(false);
                onClose();
              }}
            >
              Discard
            </button>
            <button type="button" className="btn-save" onClick={() => setCloseWarning(false)}>
              Keep Editing
            </button>
          </div>
        </div>
      ) : null}

      {deleteOpen ? (
        <div className="confirm-popup">
          <p>Are you sure? This will permanently delete your account and all messages.</p>
          <input
            type="text"
            placeholder='Type "DELETE" to confirm'
            value={deleteText}
            onChange={(e) => setDeleteText(e.target.value)}
          />
          <div className="modal-actions">
            <button
              type="button"
              className="danger-btn"
              disabled={deleteText !== 'DELETE'}
              onClick={async () => {
                await deleteAccount();
                onClose();
              }}
            >
              Confirm Delete
            </button>
            <button type="button" className="btn-save" onClick={() => setDeleteOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {clearConfirm ? (
        <div className="confirm-popup">
          <p>Clear all messages in this conversation?</p>
          <div className="modal-actions">
            <button
              type="button"
              className="danger-btn"
              onClick={async () => {
                if (selectedUser?._id) {
                  await clearChat(selectedUser._id);
                }
                setClearConfirm(false);
              }}
            >
              Clear Chat
            </button>
            <button type="button" className="btn-save" onClick={() => setClearConfirm(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default SettingsModal;
