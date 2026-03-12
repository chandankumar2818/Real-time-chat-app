import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';

function RegisterPage() {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
  });

  const register = useAuthStore((state) => state.register);
  const isRegistering = useAuthStore((state) => state.isRegistering);
  const authError = useAuthStore((state) => state.authError);
  const clearAuthError = useAuthStore((state) => state.clearAuthError);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await register(formData);
    } catch {
      // Error state is handled in the store.
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="app-title">{'\uD83D\uDCAC'} ChatApp</h1>
        <h2>Create Account</h2>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Full Name"
            value={formData.username}
            required
            onChange={(e) => {
              clearAuthError();
              setFormData((prev) => ({ ...prev, username: e.target.value }));
            }}
          />
          <input
            type="email"
            placeholder="Email"
            value={formData.email}
            required
            onChange={(e) => {
              clearAuthError();
              setFormData((prev) => ({ ...prev, email: e.target.value }));
            }}
          />
          <input
            type="password"
            placeholder="Password"
            value={formData.password}
            required
            minLength={6}
            onChange={(e) => {
              clearAuthError();
              setFormData((prev) => ({ ...prev, password: e.target.value }));
            }}
          />
          <button type="submit" disabled={isRegistering}>
            {isRegistering ? 'Registering...' : 'Register'}
          </button>
        </form>
        {authError ? <p className="auth-error">{authError}</p> : null}
        <p>
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}

export default RegisterPage;
