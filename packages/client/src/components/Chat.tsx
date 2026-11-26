import { useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../types';

interface Props {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  onGuess: (text: string) => void;
  isDrawer: boolean;
  phase: string;
}

export default function Chat({ messages, onSend, onGuess, isDrawer, phase }: Props) {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'chat' | 'guess'>(isDrawer ? 'chat' : 'guess');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    if (mode === 'guess' && !isDrawer && phase === 'playing') onGuess(t);
    else onSend(t);
    setText('');
  }

  return (
    <div className="flex flex-col h-full sketch-card overflow-hidden">
      <div className="px-3 py-2 border-b-2 border-stone-800 font-display font-bold text-lg">Chat</div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[120px]">
        {messages.map(m => (
          <div key={m.id} className={`text-sm ${m.kind === 'guess' ? 'font-bold text-green-700' : ''}`}>
            <span className="font-semibold">{m.name}:</span>{' '}
            <span>{m.text}</span>
            {m.kind === 'guess' && <span className="ml-1 text-xs">✓</span>}
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {!isDrawer && phase === 'playing' && (
        <div className="flex border-b-2 border-stone-800">
          <button onClick={() => setMode('guess')} className={`flex-1 py-2 text-sm font-bold ${mode === 'guess' ? 'bg-amber-300' : 'bg-white'}`}>Guess</button>
          <button onClick={() => setMode('chat')} className={`flex-1 py-2 text-sm font-bold ${mode === 'chat' ? 'bg-amber-300' : 'bg-white'}`}>Chat</button>
        </div>
      )}
      <form onSubmit={submit} className="flex border-t-2 border-stone-800">
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={mode === 'guess' && !isDrawer ? 'Type your guess…' : 'Say something…'}
          maxLength={200}
          className="flex-1 px-3 py-3 text-base focus:outline-none bg-transparent"
        />
        <button type="submit" className="px-5 bg-stone-800 text-amber-50 font-bold text-lg">Send</button>
      </form>
    </div>
  );
}
