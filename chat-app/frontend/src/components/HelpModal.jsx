import { useMemo, useState } from 'react';
import axios from '../lib/axios';
import { useAuthStore } from '../store/useAuthStore';

const FAQ_ITEMS = [
  {
    question: 'How do I change my username?',
    answer: 'Open Settings, go to Profile, update your username, and save changes.',
  },
  {
    question: 'How do I send a file or image?',
    answer: 'Use the attachment button in the chat input and pick your file or image.',
  },
  {
    question: 'How do audio and video calls work?',
    answer: 'Open a chat and use the call buttons in the top-right of the chat header.',
  },
  {
    question: 'How do I delete my account?',
    answer: 'Open Settings, go to Privacy, then use Delete Account in the Danger Zone.',
  },
  {
    question: 'How do I reset my password?',
    answer: 'Use Forgot Password on login, then open the reset link sent to your email.',
  },
];

function HelpModal({ onClose }) {
  const authUser = useAuthStore((state) => state.authUser);
  const [openFaq, setOpenFaq] = useState(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState({ success: '', error: '' });

  const links = useMemo(
    () => [
      { label: 'Website', href: '#' },
      { label: 'Support Email', href: 'mailto:support@chatapp.local' },
    ],
    []
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ success: '', error: '' });
    setIsSending(true);
    try {
      await axios.post('/support/contact', {
        subject,
        message,
        userId: authUser?._id,
      });
      setFeedback({ success: 'Your message has been sent!', error: '' });
      setSubject('');
      setMessage('');
    } catch (error) {
      setFeedback({
        success: '',
        error: error.response?.data?.message || 'Failed to send support request',
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-header">
          <h2>Help &amp; Support</h2>
          <button className="settings-close" type="button" onClick={onClose}>
            {'\u2715'}
          </button>
        </div>

        <section className="help-section">
          <h3>FAQ</h3>
          <div className="help-accordion">
            {FAQ_ITEMS.map((item, index) => (
              <div key={item.question} className="help-accordion-item">
                <button
                  type="button"
                  className="help-accordion-trigger"
                  onClick={() => setOpenFaq(openFaq === index ? -1 : index)}
                >
                  <span>{item.question}</span>
                  <span>{openFaq === index ? '-' : '+'}</span>
                </button>
                {openFaq === index ? (
                  <p className="help-accordion-content">{item.answer}</p>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        <section className="help-section">
          <h3>Contact Support</h3>
          <form onSubmit={handleSubmit}>
            <input
              type="text"
              placeholder="Subject"
              value={subject}
              required
              onChange={(e) => setSubject(e.target.value)}
            />
            <textarea
              placeholder="Message"
              value={message}
              required
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
            />
            <button type="submit" disabled={isSending}>
              {isSending ? 'Sending...' : 'Send'}
            </button>
            {feedback.success ? <p className="profile-success">{feedback.success}</p> : null}
            {feedback.error ? <p className="auth-error">{feedback.error}</p> : null}
          </form>
        </section>

        <section className="help-section">
          <h3>About</h3>
          <p>ChatApp v1.0.0</p>
          <p className="muted-text">Built with MERN + Socket.io + WebRTC</p>
          <div className="help-links">
            {links.map((link) => (
              <a key={link.label} href={link.href}>
                {link.label}
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default HelpModal;
