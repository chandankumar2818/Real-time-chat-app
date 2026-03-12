import { useAuthStore } from '../store/useAuthStore';
import { useState } from 'react';
import SettingsModal from './SettingsModal';
import HelpModal from './HelpModal';

function Navbar() {
  const authUser = useAuthStore((state) => state.authUser);
  const logout = useAuthStore((state) => state.logout);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const initials = authUser?.username?.[0]?.toUpperCase() || '?';

  return (
    <>
      <div className="navbar">
        <div>{'\uD83D\uDCAC'} ChatApp</div>
        <div className="navbar-right">
          <div className="avatar navbar-avatar">{initials}</div>
          <span>{authUser?.username}</span>
          <button type="button" className="edit-btn" onClick={() => setIsModalOpen(true)}>
            {'\u2699\uFE0F'}
          </button>
          <button type="button" className="edit-btn" onClick={() => setIsHelpOpen(true)}>
            {'\u2753'}
          </button>
          <button type="button" className="logout-btn" onClick={logout}>
            Logout
          </button>
        </div>
      </div>
      {isModalOpen ? (
        <SettingsModal onClose={() => setIsModalOpen(false)} />
      ) : null}
      {isHelpOpen ? <HelpModal onClose={() => setIsHelpOpen(false)} /> : null}
    </>
  );
}

export default Navbar;
