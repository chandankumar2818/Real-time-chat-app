import { create } from 'zustand';
import { getSocket } from '../lib/socket';
import {
  addIceCandidate,
  addStreamToPeer,
  createAnswer,
  createOffer,
  createPeerConnection,
  getLocalStream,
  setRemoteAnswer,
} from '../lib/webrtc';

const stopStream = (stream) => {
  stream?.getTracks().forEach((track) => track.stop());
};

export const useCallStore = create((set, get) => ({
  callState: 'idle',
  callType: null,
  caller: null,
  receiver: null,
  localStream: null,
  remoteStream: null,
  peerConnection: null,
  isMuted: false,
  isCameraOff: false,
  callDuration: 0,
  callTimer: null,
  pendingOffer: null,

  setCallState: (callState) => set({ callState }),

  startCallTimer: () => {
    const existing = get().callTimer;
    if (existing) clearInterval(existing);
    const timer = setInterval(() => {
      set((state) => ({ callDuration: state.callDuration + 1 }));
    }, 1000);
    set({ callTimer: timer, callDuration: 0 });
  },

  formatDuration: (seconds) => {
    const mins = Math.floor(seconds / 60)
      .toString()
      .padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  },

  resetCallState: () => {
    const { localStream, peerConnection, callTimer } = get();
    stopStream(localStream);
    if (peerConnection) {
      peerConnection.onicecandidate = null;
      peerConnection.ontrack = null;
      peerConnection.close();
    }
    if (callTimer) clearInterval(callTimer);

    set({
      callState: 'idle',
      callType: null,
      caller: null,
      receiver: null,
      localStream: null,
      remoteStream: null,
      peerConnection: null,
      isMuted: false,
      isCameraOff: false,
      callDuration: 0,
      callTimer: null,
      pendingOffer: null,
    });
  },

  initiateCall: async (receiver, callType) => {
    try {
      set({ callState: 'calling', callType, receiver });
      const localStream = await getLocalStream(callType === 'video');

      const pc = createPeerConnection(
        (candidate) => {
          const socket = getSocket();
          socket?.emit('call:ice-candidate', { targetId: receiver._id, candidate });
        },
        (remoteStream) => set({ remoteStream })
      );

      addStreamToPeer(pc, localStream);
      const offer = await createOffer(pc);

      set({ localStream, peerConnection: pc });

      const socket = getSocket();
      socket?.emit('call:initiate', {
        receiverId: receiver._id,
        callType,
        offer,
      });
    } catch (error) {
      console.error('Failed to initiate call:', error);
      get().resetCallState();
    }
  },

  receiveCall: (callerInfo, callType, offer) => {
    set({
      callState: 'incoming',
      caller: callerInfo,
      callType,
      pendingOffer: offer,
    });
  },

  acceptCall: async () => {
    const { caller, callType, pendingOffer } = get();
    if (!caller?._id || !pendingOffer) return;

    try {
      const localStream = await getLocalStream(callType === 'video');

      const pc = createPeerConnection(
        (candidate) => {
          const socket = getSocket();
          socket?.emit('call:ice-candidate', { targetId: caller._id, candidate });
        },
        (remoteStream) => set({ remoteStream })
      );

      addStreamToPeer(pc, localStream);
      const answer = await createAnswer(pc, pendingOffer);

      const socket = getSocket();
      socket?.emit('call:accepted', { callerId: caller._id, answer });

      set({
        localStream,
        peerConnection: pc,
        callState: 'connected',
      });
      get().startCallTimer();
    } catch (error) {
      console.error('Failed to accept call:', error);
      get().resetCallState();
    }
  },

  rejectCall: () => {
    const { caller } = get();
    const socket = getSocket();
    if (caller?._id) {
      socket?.emit('call:rejected', { callerId: caller._id });
    }
    get().resetCallState();
  },

  endCall: ({ emitSignal = true } = {}) => {
    const { caller, receiver } = get();
    const targetId = receiver?._id || caller?._id;
    if (emitSignal && targetId) {
      const socket = getSocket();
      socket?.emit('call:end', { targetId });
    }
    get().resetCallState();
  },

  toggleMute: () => {
    const { localStream, isMuted } = get();
    localStream?.getAudioTracks().forEach((track) => {
      track.enabled = isMuted;
    });
    set({ isMuted: !isMuted });
  },

  toggleCamera: () => {
    const { localStream, isCameraOff } = get();
    localStream?.getVideoTracks().forEach((track) => {
      track.enabled = isCameraOff;
    });
    set({ isCameraOff: !isCameraOff });
  },

  handleAnswered: async (answer) => {
    const { peerConnection } = get();
    if (!peerConnection) return;
    await setRemoteAnswer(peerConnection, answer);
    set({ callState: 'connected' });
    get().startCallTimer();
  },

  handleIncomingIceCandidate: async (candidate) => {
    const { peerConnection } = get();
    if (!peerConnection) return;
    await addIceCandidate(peerConnection, candidate);
  },
}));
