import { useState } from 'react';
import type { Player } from '../types';

interface Props {
  players: Player[];
  isHost: boolean;
  onCreate: (name: string, totalRounds: number) => void;
  onJoin: (code: string, name: string) => void;
  onStart: () => void;
}

export default function Lobby({ players, isHost, onCreate, onJoin, onStart }: Props) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [totalRounds, setTotalRounds] = useState(3);
  const [mode, setMode] = useState<'join' | 'create'>('join');

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-white rounded-2xl shadow-lg border-2 border-stone-800 p-6">
        <h1 className="text-4xl font-black text-center mb-1 tracking-tight">DrawTogether</h1>
        <p className="text-center text-stone-500 mb-5">Draw. Guess. Laugh.</p>

        <div className="flex gap-2 mb-4">
          <button onClick={() => setMode('join')} className={`flex-1 py-2 rounded-xl border-2 border-stone-800 font-bold ${mode === 'join' ? 'bg-amber-300' : 'bg-white'}`}>Join</button>
          <button onClick={() => setMode('create')} className={`flex-1 py-2 rounded-xl border-2 border-stone-800 font-bold ${mode === 'create' ? 'bg-amber-300' : 'bg-white'}`}>Create</button>
        </div>

        <input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Your name"
          maxLength={20}
          className="w-full mb-3 px-4 py-2 rounded-xl border-2 border-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
        />

        {mode === 'join' ? (
          <>
            <input
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              placeholder="Room code"
              maxLength={6}
              className="w-full mb-3 px-4 py-2 rounded-xl border-2 border-stone-800 uppercase tracking-widest text-center font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
            />
            <button
              disabled={!name.trim() || code.trim().length < 3}
              onClick={() => onJoin(code.trim(), name.trim())}
              className="w-full py-3 rounded-xl bg-stone-800 text-amber-50 font-bold text-lg disabled:opacity-40 hover:bg-stone-700 transition"
            >
              Join Room
            </button>
          </>
        ) : (
          <>
            <label className="block text-sm font-semibold mb-1">Rounds</label>
            <select value={totalRounds} onChange={e => setTotalRounds(Number(e.target.value))} className="w-full mb-3 px-4 py-2 rounded-xl border-2 border-stone-800 focus:outline-none">
              {[1, 2, 3, 5, 7].map(n => <option key={n} value={n}>{n} rounds</option>)}
            </select>
            <button
              disabled={!name.trim()}
              onClick={() => onCreate(name.trim(), totalRounds)}
              className="w-full py-3 rounded-xl bg-stone-800 text-amber-50 font-bold text-lg disabled:opacity-40 hover:bg-stone-700 transition"
            >
              Create Room
            </button>
          </>
        )}
      </div>

      {players.length > 0 && (
        <div className="mt-4 bg-white rounded-2xl border-2 border-stone-800 p-4">
          <h2 className="font-bold mb-2">In lobby ({players.length})</h2>
          <ul className="space-y-1">
            {players.map(p => (
              <li key={p.id} className="flex items-center justify-between text-sm">
                <span>{p.name}</span>
                <span className={p.connected ? 'text-green-600' : 'text-stone-400'}>{p.connected ? '●' : '○'}</span>
              </li>
            ))}
          </ul>
          {isHost && players.length >= 2 && (
            <button onClick={onStart} className="mt-3 w-full py-2 rounded-xl bg-amber-300 border-2 border-stone-800 font-bold hover:bg-amber-200 transition">
              Start Game
            </button>
          )}
        </div>
      )}
    </div>
  );
}
