import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from '../lib/axios';

function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccess('');
    setError('');
    setIsSubmitting(true);
    try {
      await axios.post('/auth/forgot-password', { email });
      setSuccess('Reset link sent to your email!');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send reset link');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="app-title">{'\uD83D\uDCAC'} ChatApp</h1>
        <h2>Forgot Password</h2>
        <p className="muted-text">Enter your email to receive a reset link</p>
        <form onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            required
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
        {success ? <p className="profile-success">{success}</p> : null}
        {error ? <p className="auth-error">{error}</p> : null}
        <p>
          Remember password? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
