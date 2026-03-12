import { useState } from 'react';
import axios from '../lib/axios';
import { useAuthStore } from '../store/useAuthStore';

function EditProfileModal({ onClose, onSuccess }) {
  const authUser = useAuthStore((state) => state.authUser);
  const setAuthUser = useAuthStore((state) => state.setAuthUser);
  const [username, setUsername] = useState(authUser?.username || '');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    const nextUsername = username.trim();
    if (nextUsername.length < 3) {
      setError('Username must be at least 3 characters');
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      const res = await axios.put('/users/update-profile', {
        username: nextUsername,
      });
      setAuthUser(res.data);
      onSuccess?.('Profile updated!');
      onClose();
    } catch (saveError) {
      setError(saveError.response?.data?.message || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <h2>Edit Profile</h2>
        <div className="modal-avatar">
          {authUser?.username?.[0]?.toUpperCase() || '?'}
        </div>
        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        {error ? <p className="auth-error">{error}</p> : null}
        <div className="modal-actions">
          <button type="button" className="btn-save" onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save'}
          </button>
          <button type="button" className="btn-cancel" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default EditProfileModal;
