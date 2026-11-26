import { useEffect, useRef, useState, useCallback } from 'react';
import type { Stroke, StrokePoint } from '../types';

interface Props {
  strokes: Stroke[];
  isDrawer: boolean;
  playerId: string;
  onStrokeBatch: (strokes: Stroke[]) => void;
  onUndo: () => void;
  onClear: () => void;
}

const COLORS = ['#1c1917', '#dc2626', '#2563eb', '#16a34a', '#eab308', '#9333ea', '#ec4899', '#ffffff'];

export default function Canvas({ strokes, isDrawer, playerId, onStrokeBatch, onUndo, onClear }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [color, setColor] = useState('#1c1917');
  const [width, setWidth] = useState(4);
  const drawing = useRef(false);
  const currentPoints = useRef<StrokePoint[]>([]);
  const pending = useRef<Stroke[]>([]);
  const flushTimer = useRef<number | null>(null);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#fffdf5';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const s of strokes) drawStroke(ctx, s);
    if (currentPoints.current.length > 0) {
      drawStroke(ctx, { id: 'tmp', playerId: 'tmp', color, width, points: currentPoints.current });
    }
  }, [strokes, color, width]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const resize = () => {
      const rect = container.getBoundingClientRect();
      canvas.width = Math.max(300, rect.width);
      canvas.height = Math.max(300, rect.height);
      redraw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    return () => ro.disconnect();
  }, [redraw]);

  useEffect(() => { redraw(); }, [redraw]);

  function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke) {
    if (s.points.length === 0) return;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(s.points[0].x, s.points[0].y);
    if (s.points.length === 1) {
      ctx.lineTo(s.points[0].x + 0.1, s.points[0].y + 0.1);
    } else {
      for (let i = 1; i < s.points.length; i++) ctx.lineTo(s.points[i].x, s.points[i].y);
    }
    ctx.stroke();
  }

  function getPos(e: React.PointerEvent): StrokePoint {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function flush() {
    if (pending.current.length === 0) return;
    const batch = pending.current.splice(0);
    onStrokeBatch(batch);
  }

  function scheduleFlush() {
    if (flushTimer.current) return;
    flushTimer.current = window.setTimeout(() => {
      flushTimer.current = null;
      flush();
    }, 80);
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!isDrawer) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drawing.current = true;
    currentPoints.current = [getPos(e)];
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drawing.current || !isDrawer) return;
    currentPoints.current.push(getPos(e));
    redraw();
  }

  function onPointerUp() {
    if (!drawing.current) return;
    drawing.current = false;
    if (currentPoints.current.length > 0) {
      pending.current.push({
        id: `s${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        playerId,
        color,
        width,
        points: currentPoints.current
      });
      scheduleFlush();
    }
    currentPoints.current = [];
    redraw();
  }

  useEffect(() => () => { if (flushTimer.current) clearTimeout(flushTimer.current); }, []);

  return (
    <div className="flex flex-col h-full">
      {isDrawer && (
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <div className="flex gap-1">
            {COLORS.map(c => (
              <button key={c} onClick={() => setColor(c)} aria-label={c}
                className={`w-7 h-7 rounded-full border-2 ${color === c ? 'border-stone-800 scale-110' : 'border-stone-300'}`}
                style={{ background: c }} />
            ))}
          </div>
          <input type="range" min={2} max={24} value={width} onChange={e => setWidth(Number(e.target.value))} className="w-24" />
          <button onClick={onUndo} className="px-3 py-1 rounded-lg border-2 border-stone-800 bg-white text-sm font-bold">Undo</button>
          <button onClick={onClear} className="px-3 py-1 rounded-lg border-2 border-stone-800 bg-white text-sm font-bold">Clear</button>
        </div>
      )}
      <div ref={containerRef} className="flex-1 min-h-[300px] rounded-2xl border-2 border-stone-800 overflow-hidden bg-[#fffdf5]">
        <canvas
          ref={canvasRef}
          className={`w-full h-full touch-none ${isDrawer ? 'cursor-crosshair' : 'cursor-default'}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
        />
      </div>
    </div>
  );
}
