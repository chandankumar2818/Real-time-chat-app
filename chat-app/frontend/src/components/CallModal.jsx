import { useEffect, useRef } from 'react';
import { useCallStore } from '../store/useCallStore';

function CallModal() {
  const {
    callState,
    callType,
    caller,
    receiver,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    callDuration,
    formatDuration,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
  } = useCallStore();

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const ringtoneRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  useEffect(() => {
    if (callState === 'incoming') {
      const audio = new Audio('/sounds/ringtone.mp3');
      audio.loop = true;
      audio.play().catch(() => {});
      ringtoneRef.current = audio;
    } else if (ringtoneRef.current) {
      ringtoneRef.current.pause();
      ringtoneRef.current.currentTime = 0;
      ringtoneRef.current = null;
    }

    return () => {
      if (ringtoneRef.current) {
        ringtoneRef.current.pause();
        ringtoneRef.current.currentTime = 0;
        ringtoneRef.current = null;
      }
    };
  }, [callState]);

  if (callState === 'idle') return null;

  const targetUser = receiver || caller || {};
  const initials = targetUser.username?.[0]?.toUpperCase() || '?';

  if (callState === 'calling') {
    return (
      <div className="call-modal-overlay">
        <div className="call-card">
          <div className="call-avatar">{initials}</div>
          <div className="call-name">Calling {targetUser.username}...</div>
          <div className="call-status">
            {callType === 'video'
              ? `${'\uD83D\uDCF9'} Video Call`
              : `${'\uD83D\uDCDE'} Audio Call`}
          </div>
          <div className="call-controls">
            <button type="button" className="call-control-btn btn-end" onClick={() => endCall()}>
              {'\u2715'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (callState === 'incoming') {
    return (
      <div className="call-modal-overlay">
        <div className="call-card">
          <div className="call-avatar ringing">{initials}</div>
          <div className="call-name">{targetUser.username} is calling...</div>
          <div className="call-status">{callType === 'video' ? 'Video Call' : 'Audio Call'}</div>
          <div className="call-controls">
            <button type="button" className="call-control-btn btn-accept" onClick={acceptCall}>
              {'\u2713'}
            </button>
            <button type="button" className="call-control-btn btn-end" onClick={rejectCall}>
              {'\u2715'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (callState === 'connected' && callType === 'video') {
    return (
      <div className="video-call-container">
        <video ref={remoteVideoRef} className="remote-video" autoPlay playsInline />
        <video ref={localVideoRef} className="local-video" autoPlay muted playsInline />
        <div className="video-top-bar">
          <strong>{targetUser.username}</strong>
          <span>{formatDuration(callDuration)}</span>
        </div>
        <div className="video-controls">
          <button
            type="button"
            className={`call-control-btn btn-mute ${isMuted ? 'btn-active' : ''}`}
            onClick={toggleMute}
          >
            {isMuted ? '\uD83D\uDD07' : '\uD83C\uDFA4'}
          </button>
          <button
            type="button"
            className={`call-control-btn btn-camera ${isCameraOff ? 'btn-active' : ''}`}
            onClick={toggleCamera}
          >
            {isCameraOff ? '\uD83D\uDEAB' : '\uD83D\uDCF9'}
          </button>
          <button type="button" className="call-control-btn btn-end" onClick={() => endCall()}>
            {'\uD83D\uDCDE'}
          </button>
          <button type="button" className="call-control-btn btn-speaker">
            {'\uD83D\uDD0A'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="call-modal-overlay">
      <div className="call-card">
        <div className="call-avatar">{initials}</div>
        <div className="call-name">{targetUser.username}</div>
        <div className="call-status">Audio Call</div>
        <div className="call-duration">{formatDuration(callDuration)}</div>
        <div className="call-controls">
          <button
            type="button"
            className={`call-control-btn btn-mute ${isMuted ? 'btn-active' : ''}`}
            onClick={toggleMute}
          >
            {isMuted ? '\uD83D\uDD07' : '\uD83C\uDFA4'}
          </button>
          <button type="button" className="call-control-btn btn-speaker">
            {'\uD83D\uDD0A'}
          </button>
          <button type="button" className="call-control-btn btn-end" onClick={() => endCall()}>
            {'\uD83D\uDCDE'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CallModal;
