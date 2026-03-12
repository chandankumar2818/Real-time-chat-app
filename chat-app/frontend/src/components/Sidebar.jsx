import { useEffect, useMemo, useState } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { useChatStore } from '../store/useChatStore';

function Sidebar({ className = '' }) {
  const users = useChatStore((state) => state.users);
  const usersError = useChatStore((state) => state.usersError);
  const isUsersLoading = useChatStore((state) => state.isUsersLoading);
  const selectedUser = useChatStore((state) => state.selectedUser);
  const getUsers = useChatStore((state) => state.getUsers);
  const setSelectedUser = useChatStore((state) => state.setSelectedUser);
  const onlineUsers = useAuthStore((state) => state.onlineUsers);
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    getUsers();
  }, [getUsers]);

  const filteredUsers = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) return users;
    return users.filter((user) =>
      (user.username || '').toLowerCase().includes(query)
    );
  }, [searchText, users]);

  return (
    <div className={`sidebar ${className}`.trim()}>
      <div className="online-count">Online: {onlineUsers.length}</div>
      <div className="search-wrap">
        <span className="search-icon">{'\uD83D\uDD0D'}</span>
        <input
          type="text"
          className="sidebar-search"
          placeholder="Search users..."
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
      </div>
      {isUsersLoading ? <div className="sidebar-status">Loading users...</div> : null}
      {usersError ? (
        <div className="sidebar-status sidebar-error">
          <p>{usersError}</p>
          <button type="button" className="sidebar-retry-btn" onClick={getUsers}>
            Retry
          </button>
        </div>
      ) : null}
      {!isUsersLoading && !usersError && filteredUsers.length === 0 ? (
        <div className="sidebar-status">No users found.</div>
      ) : null}
      {!isUsersLoading && !usersError && filteredUsers.map((user) => {
        const isSelected = selectedUser?._id === user._id;
        const isOnline = onlineUsers.includes(user._id);

        return (
          <div
            key={user._id}
            className={`user-item ${isSelected ? 'active' : ''}`}
            onClick={() => setSelectedUser(user)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                setSelectedUser(user);
              }
            }}
          >
            <div className="avatar">{user.username?.[0]?.toUpperCase() || '?'}</div>
            <div className="user-meta">
              <span>{user.username}</span>
              <small className={isOnline ? 'status-online' : 'status-offline'}>
                {isOnline ? 'Online' : 'Offline'}
              </small>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default Sidebar;
