import type { Player } from '../types';

interface Props {
  players: Player[];
  guessedIds: string[];
  drawerId: string | null;
  phase: string;
}

export default function Scoreboard({ players, guessedIds, drawerId, phase }: Props) {
  const sorted = [...players].sort((a, b) => b.score - a.score);
  return (
    <div className="bg-white rounded-2xl border-2 border-stone-800 p-3">
      <h3 className="font-bold text-sm mb-2">Scoreboard</h3>
      <ol className="space-y-1">
        {sorted.map((p, i) => (
          <li key={p.id} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2">
              <span className="text-stone-400 w-4">{i + 1}.</span>
              <span className={p.id === drawerId ? 'font-bold' : ''}>{p.name}</span>
              {p.id === drawerId && <span className="text-[10px] bg-amber-200 px-1 rounded">drawing</span>}
              {phase === 'playing' && p.id !== drawerId && guessedIds.includes(p.id) && <span className="text-[10px] text-green-600 font-bold">✓</span>}
            </span>
            <span className="font-bold">{p.score}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
