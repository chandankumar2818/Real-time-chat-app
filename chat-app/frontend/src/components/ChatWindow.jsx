import { useEffect, useRef, useState } from 'react';
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { getSocket } from '../lib/socket';
import { useAuthStore } from '../store/useAuthStore';
import { useChatStore } from '../store/useChatStore';
import { useCallStore } from '../store/useCallStore';

const formatFileSize = (size = 0) => {
  if (size >= 1024 * 1024) return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(size / 1024))} KB`;
};

function ChatWindow() {
  const [text, setText] = useState('');
  const [typingSenderId, setTypingSenderId] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [openMenu, setOpenMenu] = useState({ id: null, showDelete: false });
  const [showCopyToast, setShowCopyToast] = useState(false);
  const [forwardModal, setForwardModal] = useState({ open: false, message: null });
  const [forwardSelection, setForwardSelection] = useState([]);
  const [editingMessage, setEditingMessage] = useState(null);
  const [swipeState, setSwipeState] = useState({ id: null, offset: 0 });
  const authUser = useAuthStore((state) => state.authUser);
  const darkMode = useAuthStore((state) => state.darkMode);
  const selectedUser = useChatStore((state) => state.selectedUser);
  const messages = useChatStore((state) => state.messages);
  const users = useChatStore((state) => state.users);
  const getMessages = useChatStore((state) => state.getMessages);
  const sendMessage = useChatStore((state) => state.sendMessage);
  const editMessage = useChatStore((state) => state.editMessage);
  const deleteMessage = useChatStore((state) => state.deleteMessage);
  const toggleStar = useChatStore((state) => state.toggleStar);
  const setMessages = useChatStore((state) => state.setMessages);
  const replyingTo = useChatStore((state) => state.replyingTo);
  const setReplyingTo = useChatStore((state) => state.setReplyingTo);
  const clearReplyingTo = useChatStore((state) => state.clearReplyingTo);
  const markMessagesSeen = useChatStore((state) => state.markMessagesSeen);
  const setSelectedUser = useChatStore((state) => state.setSelectedUser);
  const unsubscribeFromMessages = useChatStore(
    (state) => state.unsubscribeFromMessages
  );
  const endOfMessagesRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const swipeStartRef = useRef({ x: 0, y: 0, id: null });
  const swipeTriggeredRef = useRef(false);
  const copyToastTimeoutRef = useRef(null);
  const fileInputRef = useRef(null);
  const textInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const enterToSend = useAuthStore((state) => state.enterToSend);
  const compactMode = useAuthStore((state) => state.compactMode);
  const showTimestamps = useAuthStore((state) => state.showTimestamps);
  const initiateCall = useCallStore((state) => state.initiateCall);
  const selectedUserId = selectedUser?._id || null;
  const isTyping = typingSenderId === selectedUserId;

  useEffect(() => {
    if (selectedUser?._id) {
      getMessages(selectedUser._id);
    }
  }, [selectedUser, getMessages]);

  useEffect(() => {
    setEditingMessage(null);
    clearReplyingTo();
    setText('');
  }, [selectedUser?._id, clearReplyingTo]);

  useEffect(() => {
    if (!selectedUser?._id) return;
    markMessagesSeen(selectedUser._id);
    const socket = getSocket();
    socket?.emit('messagesSeen', {
      senderId: selectedUser._id,
      receiverId: authUser?._id,
    });
  }, [selectedUser, markMessagesSeen, authUser]);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  useEffect(() => {
    return () => {
      unsubscribeFromMessages();
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [unsubscribeFromMessages]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;

    const handleUserTyping = ({ senderId }) => {
      if (senderId === selectedUserId) setTypingSenderId(senderId);
    };

    const handleUserStopTyping = ({ senderId }) => {
      if (senderId === selectedUserId) setTypingSenderId(null);
    };

    socket.on('userTyping', handleUserTyping);
    socket.on('userStopTyping', handleUserStopTyping);

    return () => {
      socket.off('userTyping', handleUserTyping);
      socket.off('userStopTyping', handleUserStopTyping);
    };
  }, [selectedUserId]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        showEmojiPicker &&
        emojiPickerRef.current &&
        !emojiPickerRef.current.contains(event.target)
      ) {
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showEmojiPicker]);

  useEffect(() => {
    if (!openMenu.id) return undefined;

    const handleClickOutside = (event) => {
      if (
        event.target.closest('.msg-dropdown') ||
        event.target.closest('.msg-action-btn')
      ) {
        return;
      }
      setOpenMenu({ id: null, showDelete: false });
    };

    const handleScroll = () => {
      setOpenMenu({ id: null, showDelete: false });
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpenMenu({ id: null, showDelete: false });
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('scroll', handleScroll, true);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('scroll', handleScroll, true);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openMenu.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!selectedUser?._id || (!content && !selectedFile && !editingMessage)) return;

    if (editingMessage) {
      await editMessage(editingMessage._id, content);
      setEditingMessage(null);
      setText('');
      setShowEmojiPicker(false);
      return;
    }

    const formData = new FormData();
    formData.append('message', content);
    if (selectedFile) formData.append('file', selectedFile);
    if (replyingTo?._id) formData.append('replyTo', replyingTo._id);

    await sendMessage({
      receiverId: selectedUser._id,
      formData,
    });

    const socket = getSocket();
    socket?.emit('stopTyping', { receiverId: selectedUser._id });

    setText('');
    setSelectedFile(null);
    setShowEmojiPicker(false);
    clearReplyingTo();
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleTextChange = (value) => {
    setText(value);
    if (!selectedUser?._id) return;

    const socket = getSocket();
    socket?.emit('typing', { receiverId: selectedUser._id });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket?.emit('stopTyping', { receiverId: selectedUser._id });
    }, 2000);
  };

  const handleKeyDown = async (e) => {
    if (e.key === 'Escape' && editingMessage) {
      e.preventDefault();
      setEditingMessage(null);
      setText('');
      return;
    }
    if (!enterToSend) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      await handleSubmit(e);
    }
  };

  const getMessagePreview = (msg) => {
    if (!msg) return '';
    if (msg.isDeleted) return '\uD83D\uDEAB This message was deleted';
    if (msg.messageType === 'image') return '\uD83D\uDCF7 Photo';
    if (msg.messageType === 'file') return `\uD83D\uDCCE ${msg.fileName || 'File'}`;
    return msg.message || 'Message';
  };

  const getSenderName = (msg) => {
    if (!msg?.senderId) return 'User';
    return typeof msg.senderId === 'object' ? msg.senderId?.username || 'User' : 'User';
  };

  const renderTick = (message) => {
    const senderId =
      typeof message.senderId === 'object' ? message.senderId?._id : message.senderId;
    if (senderId !== authUser?._id) return null;
    if (message.status === 'seen' || message.seen === true) {
      return <span style={{ color: '#53bdeb', fontSize: '13px' }}>&#10003;&#10003;</span>;
    }
    if (message.status === 'delivered') {
      return (
        <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px' }}>
          &#10003;&#10003;
        </span>
      );
    }
    return (
      <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '13px' }}>
        &#10003;
      </span>
    );
  };

  const closeMenu = () => {
    setOpenMenu({ id: null, showDelete: false });
  };

  const toggleMenu = (messageId) => {
    setOpenMenu((prev) =>
      prev.id === messageId ? { id: null, showDelete: false } : { id: messageId, showDelete: false }
    );
  };

  const handleReply = (message) => {
    setEditingMessage(null);
    setReplyingTo(message);
    closeMenu();
    textInputRef.current?.focus();
  };

  const handleEdit = (message) => {
    setEditingMessage(message);
    clearReplyingTo();
    setText(message.message || '');
    closeMenu();
    textInputRef.current?.focus();
  };

  const handleCopy = async (message) => {
    if (!message?.message) {
      closeMenu();
      return;
    }
    try {
      await navigator.clipboard.writeText(message.message);
      setShowCopyToast(true);
      if (copyToastTimeoutRef.current) clearTimeout(copyToastTimeoutRef.current);
      copyToastTimeoutRef.current = setTimeout(() => {
        setShowCopyToast(false);
      }, 2000);
    } catch (error) {
      console.error('Failed to copy message:', error);
    }
    closeMenu();
  };

  const handleToggleStar = async (message) => {
    if (!message?._id) return;
    await toggleStar(message._id);
    closeMenu();
  };

  const handleForward = (message) => {
    setForwardSelection([]);
    setForwardModal({ open: true, message });
    closeMenu();
  };

  const handleDeleteSelf = (message) => {
    deleteMessage(message._id, 'self');
    closeMenu();
  };

  const handleDeleteEveryone = (message) => {
    deleteMessage(message._id, 'everyone');
    closeMenu();
  };

  const handleToggleDeleteMenu = () => {
    setOpenMenu((prev) => ({ ...prev, showDelete: !prev.showDelete }));
  };

  const handleAddReaction = (messageId, emoji) => {
    const updatedMessages = messages.map((msg) => {
      if (msg._id !== messageId) return msg;
      const existing = msg.reactions || [];
      const match = existing.find((reaction) => reaction.emoji === emoji);
      if (match) {
        return {
          ...msg,
          reactions: existing.map((reaction) =>
            reaction.emoji === emoji
              ? { ...reaction, count: reaction.count + 1 }
              : reaction
          ),
        };
      }
      return {
        ...msg,
        reactions: [...existing, { emoji, count: 1 }],
      };
    });

    setMessages(updatedMessages);
  };

  const handleForwardConfirm = async () => {
    if (!forwardModal.message || forwardSelection.length === 0) {
      setForwardModal({ open: false, message: null });
      return;
    }

    const content = forwardModal.message.message || '';
    if (!content) {
      setForwardModal({ open: false, message: null });
      return;
    }

    await Promise.all(
      forwardSelection.map(async (receiverId) => {
        const formData = new FormData();
        formData.append('message', content);
        return sendMessage({ receiverId, formData });
      })
    );

    setForwardModal({ open: false, message: null });
  };

  const handlePointerDown = (event, message) => {
    if (message?.isDeleted) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    swipeStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      id: message._id,
    };
    swipeTriggeredRef.current = false;
    setSwipeState({ id: message._id, offset: 0 });
  };

  const handlePointerMove = (event, message) => {
    if (swipeStartRef.current.id !== message._id) return;

    const deltaX = event.clientX - swipeStartRef.current.x;

    if (deltaX > 0) {
      setSwipeState({ id: message._id, offset: Math.min(deltaX, 80) });
    }

    if (deltaX > 60 && !swipeTriggeredRef.current) {
      swipeTriggeredRef.current = true;
      setEditingMessage(null);
      setReplyingTo(message);
      textInputRef.current?.focus();
    }
  };

  const handlePointerEnd = () => {
    setSwipeState({ id: null, offset: 0 });
    swipeStartRef.current = { x: 0, y: 0, id: null };
    swipeTriggeredRef.current = false;
  };

  if (!selectedUser) {
    return (
      <div className="chat-window no-chat-selected">
        <div className="empty-chat-state">
          <div className="empty-chat-icon">{'\uD83D\uDCAC'}</div>
          <h3>Start a conversation</h3>
          <p>Select a user from sidebar</p>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-window">
      <div className="chat-header">
        <button
          type="button"
          className="back-btn"
          onClick={() => setSelectedUser(null)}
          aria-label="Back"
        >
          {'\u2190'}
        </button>
        <div className="avatar">{selectedUser.username?.[0]?.toUpperCase() || '?'}</div>
        <strong>{selectedUser.username}</strong>
        <div className="chat-header-actions">
          <button
            type="button"
            className="call-btn"
            onClick={() => initiateCall(selectedUser, 'audio')}
            aria-label="Audio Call"
          >
            {'\uD83D\uDCDE'}
          </button>
          <button
            type="button"
            className="call-btn"
            onClick={() => initiateCall(selectedUser, 'video')}
            aria-label="Video Call"
          >
            {'\uD83D\uDCF9'}
          </button>
        </div>
      </div>

      <div className={`messages-area ${compactMode ? 'compact' : ''}`}>
        {messages.map((msg) => {
          const senderId =
            typeof msg.senderId === 'object' ? msg.senderId?._id : msg.senderId;
          const isSent = senderId === authUser?._id;
          const messageTime = msg.createdAt
            ? new Date(msg.createdAt).toLocaleTimeString([], {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
              })
            : '';

          const isSwiping = swipeState.id === msg._id && swipeState.offset > 10;
          const replyPreview = msg.replyTo ? getMessagePreview(msg.replyTo) : null;
          const isMenuOpen = openMenu.id === msg._id;
          const reactions = msg.reactions || [];

          return (
            <div
              key={msg._id}
              className={`message-wrapper ${isSent ? 'sent' : 'received'} ${
                isSwiping ? 'swiping' : ''
              }`}
              onPointerDown={(event) => handlePointerDown(event, msg)}
              onPointerMove={(event) => handlePointerMove(event, msg)}
              onPointerUp={handlePointerEnd}
              onPointerCancel={handlePointerEnd}
              onPointerLeave={handlePointerEnd}
            >
              <span className="swipe-reply-indicator">{'\u21A9'}</span>
              <div className={`message-row ${isSent ? 'sent' : 'received'}`}>
                <div className={`message ${isSent ? 'sent' : 'received'}`}>
                  {replyPreview ? (
                    <div className="reply-preview-in-message">{replyPreview}</div>
                  ) : null}
                  {msg.isStarred ? (
                    <span className="message-star">{'\u2B50'}</span>
                  ) : null}
                  {msg.isDeleted ? (
                    <p className="message-deleted">
                      {'\uD83D\uDEAB'} This message was deleted
                    </p>
                  ) : (
                    <>
                      {msg.messageType === 'image' && msg.fileUrl ? (
                        <img
                          src={`${import.meta.env.VITE_BACKEND_ORIGIN || 'http://localhost:5000'}${msg.fileUrl}`}
                          alt={msg.fileName || 'image'}
                          className="message-image"
                        />
                      ) : null}
                      {msg.messageType === 'file' && msg.fileUrl ? (
                        <div className="file-card">
                          <span className="file-icon">{'\uD83D\uDCC4'}</span>
                          <div className="file-info">
                            <div className="file-name" title={msg.fileName}>
                              {msg.fileName}
                            </div>
                            <div className="file-size">{formatFileSize(msg.fileSize)}</div>
                          </div>
                          <a
                            className="download-btn"
                            href={`${import.meta.env.VITE_BACKEND_ORIGIN || 'http://localhost:5000'}${msg.fileUrl}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Download
                          </a>
                        </div>
                      ) : null}
                      {msg.messageType === 'text' && msg.message ? (
                        <p>
                          {msg.message}
                          {msg.isEdited ? (
                            <span className="message-edited">(edited)</span>
                          ) : null}
                        </p>
                      ) : null}
                    </>
                  )}
                  <div className="msg-footer">
                    {showTimestamps ? (
                      <span className="message-time">{messageTime}</span>
                    ) : null}
                    {renderTick(msg)}
                  </div>
                </div>
                {!msg.isDeleted ? (
                  <button
                    type="button"
                    className="msg-action-btn"
                    onClick={() => toggleMenu(msg._id)}
                    aria-label="Message actions"
                  >
                    {'\u25BE'}
                  </button>
                ) : null}
                {isMenuOpen ? (
                  <>
                    <div className="reaction-bar">
                      {[
                        '\uD83D\uDC4D',
                        '\u2764\uFE0F',
                        '\uD83D\uDE02',
                        '\uD83D\uDE2E',
                        '\uD83D\uDE22',
                        '\uD83D\uDE4F',
                      ].map((emoji) => (
                        <span
                          key={emoji}
                          className="reaction-emoji"
                          onClick={() => handleAddReaction(msg._id, emoji)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              handleAddReaction(msg._id, emoji);
                            }
                          }}
                        >
                          {emoji}
                        </span>
                      ))}
                    </div>
                    <div className="msg-dropdown">
                      <div
                        className="msg-dropdown-item"
                        onClick={() => handleReply(msg)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            handleReply(msg);
                          }
                        }}
                      >
                        <span>{'\u21A9'}</span>
                        Reply
                      </div>
                      {isSent ? (
                        <div
                          className="msg-dropdown-item"
                          onClick={() => handleEdit(msg)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              handleEdit(msg);
                            }
                          }}
                        >
                          <span>{'\u270F\uFE0F'}</span>
                          Edit
                        </div>
                      ) : null}
                      <div
                        className="msg-dropdown-item"
                        onClick={() => handleCopy(msg)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            handleCopy(msg);
                          }
                        }}
                      >
                        <span>{'\uD83D\uDCCB'}</span>
                        Copy
                      </div>
                      <div
                        className="msg-dropdown-item"
                        onClick={() => handleToggleStar(msg)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            handleToggleStar(msg);
                          }
                        }}
                      >
                        <span>{'\u2B50'}</span>
                        {msg.isStarred ? 'Unstar' : 'Star'}
                      </div>
                      <div
                        className="msg-dropdown-item"
                        onClick={() => handleForward(msg)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            handleForward(msg);
                          }
                        }}
                      >
                        <span>{'\u21AA'}</span>
                        Forward
                      </div>
                      <div className="msg-dropdown-divider" />
                      {isSent ? (
                        <>
                          <div
                            className="msg-dropdown-item danger"
                            onClick={handleToggleDeleteMenu}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                handleToggleDeleteMenu();
                              }
                            }}
                          >
                            <span>{'\uD83D\uDDD1'}</span>
                            Delete
                          </div>
                          {openMenu.showDelete ? (
                            <div className="msg-dropdown-submenu">
                              <div className="msg-dropdown-sub-divider" />
                              <div
                                className="msg-dropdown-sub-item"
                                onClick={() => handleDeleteSelf(msg)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' || event.key === ' ') {
                                    handleDeleteSelf(msg);
                                  }
                                }}
                              >
                                Delete for Me
                              </div>
                              <div
                                className="msg-dropdown-sub-item"
                                onClick={() => handleDeleteEveryone(msg)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(event) => {
                                  if (event.key === 'Enter' || event.key === ' ') {
                                    handleDeleteEveryone(msg);
                                  }
                                }}
                              >
                                Delete for Everyone
                              </div>
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <div
                          className="msg-dropdown-item danger"
                          onClick={() => handleDeleteSelf(msg)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              handleDeleteSelf(msg);
                            }
                          }}
                        >
                          <span>{'\uD83D\uDDD1'}</span>
                          Delete for Me
                        </div>
                      )}
                    </div>
                  </>
                ) : null}
              </div>
              {reactions.length ? (
                <div className="message-reactions">
                  {reactions.map((reaction) => (
                    <div key={reaction.emoji} className="reaction-badge">
                      <span>{reaction.emoji}</span>
                      <span>{reaction.count}</span>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
        {isTyping ? (
          <div className="typing-indicator">
            <span></span>
            <span></span>
            <span></span>
          </div>
        ) : null}
        <div ref={endOfMessagesRef} />
      </div>

      {editingMessage ? (
        <div className="reply-bar">
          <div>
            <strong>Editing message</strong>
            <div className="muted-text">{editingMessage.message || 'Message'}</div>
          </div>
          <button
            type="button"
            className="clear-reply-btn"
            onClick={() => {
              setEditingMessage(null);
              setText('');
            }}
            aria-label="Cancel edit"
          >
            {'\u2715'}
          </button>
        </div>
      ) : replyingTo ? (
        <div className="reply-bar">
          <div>
            <strong>{`\u21A9 Replying to ${getSenderName(replyingTo)}`}</strong>
            <div className="muted-text">{getMessagePreview(replyingTo)}</div>
          </div>
          <button
            type="button"
            className="clear-reply-btn"
            onClick={() => clearReplyingTo()}
            aria-label="Cancel reply"
          >
            {'\u2715'}
          </button>
        </div>
      ) : null}

      {selectedFile ? (
        <div className="file-preview-bar">
          <span>{selectedFile.name}</span>
          <span
            className="remove-file"
            onClick={() => {
              setSelectedFile(null);
              if (fileInputRef.current) fileInputRef.current.value = '';
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                setSelectedFile(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }
            }}
          >
            {'\u2715'}
          </span>
        </div>
      ) : null}

      <form className="message-input-area" onSubmit={handleSubmit}>
        {showEmojiPicker ? (
          <div className="emoji-picker-wrapper" ref={emojiPickerRef}>
            <EmojiPicker
              theme={darkMode ? Theme.DARK : Theme.LIGHT}
              onEmojiClick={(emojiData) => {
                setText((prev) => `${prev}${emojiData.emoji}`);
                setShowEmojiPicker(false);
                textInputRef.current?.focus();
              }}
            />
          </div>
        ) : null}
        <button
          type="button"
          className="emoji-btn"
          onClick={() => setShowEmojiPicker((prev) => !prev)}
          aria-label="Emoji Picker"
        >
          {'\uD83D\uDE0A'}
        </button>
        <button
          type="button"
          className="attach-btn"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach file"
        >
          {'\uD83D\uDCCE'}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden-file-input"
          onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
        />
        <textarea
          ref={textInputRef}
          placeholder="Type a message..."
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
        />
        <button type="submit">{editingMessage ? '\u2713' : '\u27A4'}</button>
      </form>

      {showCopyToast ? <div className="copy-toast">Message copied</div> : null}

      {forwardModal.open ? (
        <div
          className="modal-overlay"
          onClick={(event) => {
            if (event.target.classList.contains('modal-overlay')) {
              setForwardModal({ open: false, message: null });
            }
          }}
        >
          <div className="forward-modal">
            <h3>Forward to...</h3>
            <div>
              {users.map((user) => (
                <label key={user._id} className="forward-user-item">
                  <input
                    type="checkbox"
                    checked={forwardSelection.includes(user._id)}
                    onChange={() => {
                      setForwardSelection((prev) =>
                        prev.includes(user._id)
                          ? prev.filter((id) => id !== user._id)
                          : [...prev, user._id]
                      );
                    }}
                  />
                  <span>{user.username}</span>
                </label>
              ))}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-cancel"
                onClick={() => setForwardModal({ open: false, message: null })}
              >
                Cancel
              </button>
              <button type="button" className="btn-save" onClick={handleForwardConfirm}>
                Forward
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default ChatWindow;
