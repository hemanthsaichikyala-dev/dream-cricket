import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { getSocket } from '../lib/socket.js';
import { clearRoomSession, getSession } from '../lib/session.js';

export function useRoom(roomCode) {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [disbandedMessage, setDisbandedMessage] = useState('');
  const session = getSession();

  const refresh = useCallback(async () => {
    if (!roomCode) return;
    try {
      setError('');
      const data = await api.getRoomState(roomCode);
      setState(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [roomCode]);

  useEffect(() => {
    if (!roomCode) return;
    setLoading(true);
    refresh();

    const socket = getSocket();
    const join = () => {
      socket.emit('room:join', { roomCode: roomCode.toUpperCase(), participantId: session.participantId });
    };
    join();

    const onUpdate = (nextState) => {
      if (nextState?.tournament?.roomCode === roomCode.toUpperCase()) {
        setState(nextState);
        setLoading(false);
      }
    };

    const onDisbanded = (payload) => {
      if (!payload?.roomCode || payload.roomCode === roomCode.toUpperCase()) {
        clearRoomSession();
        setDisbandedMessage(payload?.message || 'The host has disbanded this room.');
        setState(null);
      }
    };

    socket.on('connect', join);
    socket.on('room:update', onUpdate);
    socket.on('room:disbanded', onDisbanded);

    return () => {
      socket.off('connect', join);
      socket.off('room:update', onUpdate);
      socket.off('room:disbanded', onDisbanded);
    };
  }, [roomCode, refresh, session.participantId]);

  const me = state?.participants?.find((p) => p.participantId === session.participantId) || null;
  const myTeam = state?.teams?.find((t) => t.participantId === session.participantId) || null;
  const isHost = Boolean(me && state?.tournament?.hostParticipantId === me.participantId);

  return { state, setState, loading, error, setError, disbandedMessage, refresh, me, myTeam, isHost, session };
}

