// Temporary browser-session identity ONLY (NO authentication, NO accounts, NO passwords)
const KEYS = {
  participantId: 'ipl_sim_participant_id',
  displayName: 'ipl_sim_display_name',
  roomCode: 'ipl_sim_room_code',
};

export function getSession() {
  return {
    participantId: sessionStorage.getItem(KEYS.participantId) || '',
    displayName: sessionStorage.getItem(KEYS.displayName) || '',
    roomCode: sessionStorage.getItem(KEYS.roomCode) || '',
  };
}

export function setSession({ participantId, displayName, roomCode }) {
  if (participantId !== undefined) sessionStorage.setItem(KEYS.participantId, participantId);
  if (displayName !== undefined) sessionStorage.setItem(KEYS.displayName, displayName);
  if (roomCode !== undefined) sessionStorage.setItem(KEYS.roomCode, String(roomCode).toUpperCase());
}

export function clearRoomSession() {
  sessionStorage.removeItem(KEYS.roomCode);
}

