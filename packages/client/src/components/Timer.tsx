import { useEffect, useState } from 'react';

interface Props { roundSeconds: number; round: number; totalRounds: number; phase: string; roundEndsAt: number | null }

export default function Timer({ roundSeconds, round, totalRounds, phase, roundEndsAt }: Props) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (phase !== 'playing') return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [phase]);

  let remaining = roundSeconds;
  if (phase === 'playing' && roundEndsAt) {
    remaining = Math.max(0, Math.ceil((roundEndsAt - now) / 1000));
  }
  const urgent = remaining <= 10 && phase === 'playing';

  return (
    <div className="flex items-center justify-between sketch-card px-4 py-2">
      <div className="text-sm font-bold">Round {round}/{totalRounds}</div>
      <div className={`text-3xl font-display font-bold tabular-nums ${urgent ? 'text-red-600 animate-pulse' : ''}`}>
        {phase === 'playing' ? `${remaining}s` : '—'}
      </div>
    </div>
  );
}
