import { useEffect, useState } from 'react';

interface Props { roundSeconds: number; round: number; totalRounds: number; phase: string; roundStartedAt: number | null }

export default function Timer({ roundSeconds, round, totalRounds, phase, roundStartedAt }: Props) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (phase !== 'playing') return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [phase]);

  let remaining = roundSeconds;
  if (phase === 'playing' && roundStartedAt) {
    remaining = Math.max(0, roundSeconds - Math.floor((now - roundStartedAt) / 1000));
  }
  const urgent = remaining <= 10 && phase === 'playing';

  return (
    <div className="flex items-center justify-between bg-white rounded-2xl border-2 border-stone-800 px-4 py-2">
      <div className="text-sm font-bold">Round {round}/{totalRounds}</div>
      <div className={`text-2xl font-black tabular-nums ${urgent ? 'text-red-600 animate-pulse' : ''}`}>
        {phase === 'playing' ? `${remaining}s` : '—'}
      </div>
    </div>
  );
}
