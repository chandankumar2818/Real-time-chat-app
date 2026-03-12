const config = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export const createPeerConnection = (onIceCandidate, onRemoteStream) => {
  const pc = new RTCPeerConnection(config);
  pc.onicecandidate = (event) => {
    if (event.candidate) {
      onIceCandidate(event.candidate);
    }
  };
  pc.ontrack = (event) => {
    onRemoteStream(event.streams[0]);
  };
  return pc;
};

export const getLocalStream = async (isVideo) =>
  navigator.mediaDevices.getUserMedia({
    audio: true,
    video: isVideo,
  });

export const createOffer = async (pc) => {
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  return offer;
};

export const createAnswer = async (pc, offer) => {
  await pc.setRemoteDescription(new RTCSessionDescription(offer));
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  return answer;
};

export const setRemoteAnswer = async (pc, answer) => {
  await pc.setRemoteDescription(new RTCSessionDescription(answer));
};

export const addIceCandidate = async (pc, candidate) => {
  await pc.addIceCandidate(new RTCIceCandidate(candidate));
};

export const addStreamToPeer = (pc, stream) => {
  stream.getTracks().forEach((track) => pc.addTrack(track, stream));
};
