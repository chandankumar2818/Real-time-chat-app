import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useEffect, useState } from 'react';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import { useAuthStore } from './store/useAuthStore';
import { getSocket } from './lib/socket';
import { useCallStore } from './store/useCallStore';
import { useChatStore } from './store/useChatStore';
import CallModal from './components/CallModal';
import ThreeBackground from './components/ThreeBackground';

function App() {
  const authUser = useAuthStore((state) => state.authUser);
  const isCheckingAuth = useAuthStore((state) => state.isCheckingAuth);
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const darkMode = useAuthStore((state) => state.darkMode);
  const showOnlineStatus = useAuthStore((state) => state.showOnlineStatus);
  const users = useChatStore((state) => state.users);
  const receiveCall = useCallStore((state) => state.receiveCall);
  const handleAnswered = useCallStore((state) => state.handleAnswered);
  const handleIncomingIceCandidate = useCallStore(
    (state) => state.handleIncomingIceCandidate
  );
  const endCall = useCallStore((state) => state.endCall);
  const resetCallState = useCallStore((state) => state.resetCallState);
  const [toast, setToast] = useState('');

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    document.body.classList.toggle('light-mode', !darkMode);
  }, [darkMode]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !authUser) return undefined;

    const onIncoming = ({ callerId, callType, offer }) => {
      const caller =
        users.find((user) => user._id === callerId) || {
          _id: callerId,
          username: 'Unknown',
          profilePic: '',
        };
      receiveCall(caller, callType, offer);
    };

    const onAnswered = async ({ answer }) => {
      await handleAnswered(answer);
    };

    const onCandidate = async ({ candidate }) => {
      await handleIncomingIceCandidate(candidate);
    };

    const onEnded = () => {
      endCall({ emitSignal: false });
      setToast('Call ended');
    };

    const onUnavailable = () => {
      resetCallState();
      setToast('User is not available');
    };

    socket.on('call:incoming', onIncoming);
    socket.on('call:answered', onAnswered);
    socket.on('call:ice-candidate', onCandidate);
    socket.on('call:ended', onEnded);
    socket.on('call:unavailable', onUnavailable);

    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:answered', onAnswered);
      socket.off('call:ice-candidate', onCandidate);
      socket.off('call:ended', onEnded);
      socket.off('call:unavailable', onUnavailable);
    };
  }, [
    authUser,
    users,
    receiveCall,
    handleAnswered,
    handleIncomingIceCandidate,
    endCall,
    resetCallState,
    showOnlineStatus,
  ]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  if (isCheckingAuth) {
    return <div>Loading...</div>;
  }

  return (
    <BrowserRouter>
      <ThreeBackground />
      <div className="app-shell">
        {toast ? <div className="app-toast">{toast}</div> : null}
        <Routes>
          <Route
            path="/"
            element={authUser ? <HomePage /> : <Navigate to="/login" replace />}
          />
          <Route
            path="/login"
            element={authUser ? <Navigate to="/" replace /> : <LoginPage />}
          />
          <Route
            path="/register"
            element={authUser ? <Navigate to="/" replace /> : <RegisterPage />}
          />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        </Routes>
        <CallModal />
      </div>
    </BrowserRouter>
  );
}

export default App;
