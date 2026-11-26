import { useEffect, useRef, useState, useCallback } from 'react';
import { getSocket, resetSocket } from './socket';
import Lobby from './components/Lobby';
import Canvas from './components/Canvas';
import Chat from './components/Chat';
import Scoreboard from './components/Scoreboard';
import Timer from './components/Timer';
import type { RoomPayload, ResyncPayload, Stroke, Phase } from './types';

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export default function App() {
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomPayload | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [roundEndsAt, setRoundEndsAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef(getSocket());

  const applyResync = useCallback((r: ResyncPayload) => {
    setRoom({
      code: '',
      phase: r.phase,
      round: r.round,
      totalRounds: r.totalRounds,
      drawerId: r.drawerId,
      players: r.players,
      scores: r.scores,
      guessedIds: r.guessedIds,
      chat: r.chat,
      strokes: r.strokes
    });
    setPrompt(r.prompt);
    setRoundEndsAt(r.phase === 'playing' ? (r.roundEndsAt ?? null) : null);
  }, []);

  useEffect(() => {
    const socket = socketRef.current;

    const onJoined = ({ code, playerId: pid, resync }: { code: string; playerId: string; resync: ResyncPayload }) => {
      setPlayerId(pid);
      setRoomCode(code);
      setError(null);
      applyResync(resync);
    };
    const onUpdate = (payload: RoomPayload) => {
      setRoom(prev => ({
        ...payload,
        code: payload.code || prev?.code || '',
        chat: prev?.chat ?? [],
        strokes: prev?.strokes ?? []
      }));
    };
    const onGameStarted = ({ prompt: p, round, roundEndsAt: endsAt }: { prompt: string | null; round: number; roundEndsAt?: number | null }) => {
      setPrompt(p);
      setRoundEndsAt(endsAt ?? null);
      setRoom(prev => (prev ? { ...prev, phase: 'playing', round, strokes: [], guessedIds: [] } : prev));
    };
    const onStrokeBatch = ({ strokes }: { strokes: Stroke[] }) => {
      setRoom(prev => {
        if (!prev) return prev;
        const merged = new Map(prev.strokes.map(st => [st.id, st]));
        for (const st of strokes) merged.set(st.id, st);
        return { ...prev, strokes: [...merged.values()] };
      });
    };
    const onStrokesCleared = ({ removedIds, cleared }: { removedIds?: string[]; cleared?: boolean }) => {
      setRoom(prev => {
        if (!prev) return prev;
        if (cleared) return { ...prev, strokes: [] };
        if (removedIds) {
          const rm = new Set(removedIds);
          return { ...prev, strokes: prev.strokes.filter(st => !rm.has(st.id)) };
        }
        return prev;
      });
    };
    const onChat = (msg: any) => {
      setRoom(prev => {
        if (!prev) return prev;
        if (prev.chat.some(m => m.id === msg.id)) return prev;
        return { ...prev, chat: [...prev.chat, msg].slice(-50) };
      });
    };
    const onError = ({ message }: { message: string }) => setError(message);
    const onRoundEnd = () => {
      setRoom(prev => (prev ? { ...prev, phase: 'round-end' } : prev));
      setPrompt(null);
      setRoundEndsAt(null);
    };

    socket.on('room:joined', onJoined);
    socket.on('room:update', onUpdate);
    socket.on('game:started', onGameStarted);
    socket.on('stroke:batch', onStrokeBatch);
    socket.on('strokes:cleared', onStrokesCleared);
    socket.on('chat:message', onChat);
    socket.on('round:end', onRoundEnd);
    socket.on('error', onError);

    return () => {
      socket.off('room:joined', onJoined);
      socket.off('room:update', onUpdate);
      socket.off('game:started', onGameStarted);
      socket.off('stroke:batch', onStrokeBatch);
      socket.off('strokes:cleared', onStrokesCleared);
      socket.off('chat:message', onChat);
      socket.off('round:end', onRoundEnd);
      socket.off('error', onError);
    };
  }, [applyResync]);

  const handleCreate = (name: string, totalRounds: number) => {
    const code = makeCode();
    socketRef.current.emit('room:join', { code, name, totalRounds });
  };
  const handleJoin = (code: string, name: string) => {
    socketRef.current.emit('room:join', { code, name });
  };
  const handleStart = () => socketRef.current.emit('room:start', { code: roomCode });
  const handleStrokeBatch = (strokes: Stroke[]) => {
    // add locally (server echoes to others only)
    setRoom(prev => {
      if (!prev) return prev;
      const merged = new Map(prev.strokes.map(st => [st.id, st]));
      for (const st of strokes) merged.set(st.id, st);
      return { ...prev, strokes: [...merged.values()] };
    });
    socketRef.current.emit('stroke:batch', { code: roomCode, strokes });
  };
  const handleUndo = () => socketRef.current.emit('stroke:undo', { code: roomCode });
  const handleClear = () => socketRef.current.emit('stroke:clear', { code: roomCode });
  const handleChat = (text: string) => socketRef.current.emit('chat:message', { code: roomCode, text });
  const handleGuess = (text: string) => socketRef.current.emit('guess:submit', { code: roomCode, text });
  const handleNextRound = () => socketRef.current.emit('round:next', { code: roomCode });
  const handleReset = () => socketRef.current.emit('game:reset', { code: roomCode });
  const handleLeave = () => {
    resetSocket();
    setPlayerId(null);
    setRoomCode(null);
    setRoom(null);
    setPrompt(null);
    setRoundEndsAt(null);
  };

  const phase: Phase = room?.phase ?? 'lobby';
  const isDrawer = !!playerId && room?.drawerId === playerId;
  const isHost = !!room && room.players[0]?.id === playerId;

  if (!roomCode || !room) {
    return (
      <main className="min-h-screen flex items-center justify-center p-4">
        <Lobby players={[]} isHost={false} onCreate={handleCreate} onJoin={handleJoin} onStart={handleStart} />
        {error && <p className="text-red-600 mt-2">{error}</p>}
      </main>
    );
  }

  return (
    <main className="min-h-screen p-3 md:p-6">
      <div className="max-w-6xl mx-auto">
        <header className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-3xl font-display font-bold">DrawTogether</h1>
            <p className="text-xs text-stone-500">Room <span className="font-bold tracking-widest">{roomCode}</span></p>
          </div>
          <button onClick={handleLeave} className="sketch-btn text-xs px-3 py-1 bg-white">Leave</button>
        </header>
        {error && <p className="text-red-600 text-sm mb-2">{error}</p>}

        {phase === 'lobby' && (
          <Lobby players={room.players} isHost={isHost} onCreate={handleCreate} onJoin={handleJoin} onStart={handleStart} />
        )}

        {phase !== 'lobby' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3">
            <div className="flex flex-col gap-3">
              <Timer roundSeconds={60} round={room.round} totalRounds={room.totalRounds} phase={phase} roundEndsAt={roundEndsAt} />
              {isDrawer && prompt && (
                <div className="sketch-card bg-amber-200 px-4 py-3 text-center">
                  <div className="text-xs font-bold uppercase tracking-widest text-stone-600">Draw this</div>
                  <div className="text-4xl font-display font-bold">{prompt}</div>
                </div>
              )}
              {!isDrawer && phase === 'playing' && (
                <div className="sketch-card px-4 py-3 text-center font-bold text-lg">
                  Guess the drawing!
                </div>
              )}
              <div className="h-[52vh] sm:h-[55vh] min-h-[260px]">
                <Canvas strokes={room.strokes ?? []} isDrawer={isDrawer} playerId={playerId ?? ''} onStrokeBatch={handleStrokeBatch} onUndo={handleUndo} onClear={handleClear} />
              </div>
            </div>
            <div className="flex flex-col gap-3">
              <Scoreboard players={room.players} guessedIds={room.guessedIds} drawerId={room.drawerId} phase={phase} />
              <div className="flex-1 min-h-[200px]">
                <Chat messages={room.chat ?? []} onSend={handleChat} onGuess={handleGuess} isDrawer={isDrawer} phase={phase} />
              </div>
            </div>
          </div>
        )}

        {phase === 'round-end' && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-10">
            <div className="sketch-card p-6 max-w-sm w-full text-center">
              <h2 className="text-3xl font-display font-bold mb-2">Round {room.round} done!</h2>
              <p className="text-stone-600 mb-4">Leaderboard:</p>
              <ol className="text-left mb-4 space-y-1">
                {[...room.players].sort((a, b) => b.score - a.score).map((p, i) => (
                  <li key={p.id} className="flex justify-between text-sm"><span>{i + 1}. {p.name}</span><span className="font-bold">{p.score}</span></li>
                ))}
              </ol>
              {isHost ? (
                <button onClick={handleNextRound} className="sketch-btn w-full py-3 bg-amber-300">Next Round</button>
              ) : (
                <p className="text-sm text-stone-500">Waiting for host to start the next round…</p>
              )}
            </div>
          </div>
        )}

        {phase === 'game-over' && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-10">
            <div className="sketch-card p-6 max-w-sm w-full text-center">
              <h2 className="text-4xl font-display font-bold mb-1">Game Over!</h2>
              <p className="text-stone-500 mb-4">Final leaderboard</p>
              <ol className="text-left mb-4 space-y-1">
                {[...room.players].sort((a, b) => b.score - a.score).map((p, i) => (
                  <li key={p.id} className="flex justify-between text-sm"><span>{i === 0 ? '🏆 ' : ''}{i + 1}. {p.name}</span><span className="font-bold">{p.score}</span></li>
                ))}
              </ol>
              {isHost ? (
                <button onClick={handleReset} className="sketch-btn w-full py-3 bg-stone-800 text-amber-50 font-bold">Back to Lobby</button>
              ) : (
                <p className="text-sm text-stone-500">Waiting for host to return to lobby…</p>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
