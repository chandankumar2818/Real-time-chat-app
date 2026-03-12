import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import HelpModal from '../components/HelpModal';

function LoginPage() {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const login = useAuthStore((state) => state.login);
  const isLoggingIn = useAuthStore((state) => state.isLoggingIn);
  const authError = useAuthStore((state) => state.authError);
  const clearAuthError = useAuthStore((state) => state.clearAuthError);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(formData);
    } catch {
      // Error state is handled in the store.
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="app-title">{'\uD83D\uDCAC'} ChatApp</h1>
        <h2>Welcome Back</h2>
        <form onSubmit={handleSubmit}>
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
            onChange={(e) => {
              clearAuthError();
              setFormData((prev) => ({ ...prev, password: e.target.value }));
            }}
          />
          <button type="submit" disabled={isLoggingIn}>
            {isLoggingIn ? 'Logging in...' : 'Login'}
          </button>
          <p className="auth-links-row">
            <Link className="auth-accent-link" to="/forgot-password">
              Forgot Password?
            </Link>
            <button
              type="button"
              className="auth-accent-link auth-link-btn"
              onClick={() => setIsHelpOpen(true)}
            >
              Need Help?
            </button>
          </p>
        </form>
        {authError ? <p className="auth-error">{authError}</p> : null}
        <p>
          Don&apos;t have an account? <Link to="/register">Register</Link>
        </p>
      </div>
      {isHelpOpen ? <HelpModal onClose={() => setIsHelpOpen(false)} /> : null}
    </div>
  );
}

export default LoginPage;
