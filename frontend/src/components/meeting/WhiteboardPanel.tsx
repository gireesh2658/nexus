import React, { useEffect, useRef, useState } from 'react';
import { Pen, Eraser, Trash2, X } from 'lucide-react';
import { socketService } from '../../services/socket';
import { useMeetingStore } from '../../store/meetingStore';
import { useParams } from 'react-router-dom';
import { useThemeStore } from '../../store/themeStore';

const INK_SWATCHES = [
  { label: 'Cobalt ink', value: '#30B3E3' },
  { label: 'Chalk white', value: '#F7FAFC' },
  { label: 'Graphite dark', value: '#0A0E10' },
  { label: 'Amber marker', value: '#DBB55E' },
  { label: 'Crimson marker', value: '#E86C6C' },
];

const WhiteboardPanel: React.FC = () => {
  const { id: meetingId } = useParams<{ id: string }>();
  const currentMeeting = useMeetingStore((state) => state.currentMeeting);
  const setActivePanel = useMeetingStore((state) => state.setActivePanel);
  const theme = useThemeStore((s) => s.theme);
  const effectiveMeetingId = currentMeeting?.id || currentMeeting?.roomCode || meetingId;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState(theme === 'dark' ? '#30B3E3' : '#08598F');
  const [lineWidth, setLineWidth] = useState(3);
  const [isEraser, setIsEraser] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeCanvas = () => {
      const parent = canvas.parentElement;
      if (parent) {
        const data = canvas.toDataURL();
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
        const img = new Image();
        img.src = data;
        img.onload = () => ctx.drawImage(img, 0, 0);
      }
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    const socket = socketService.getSocket();
    if (!socket) {
      return () => window.removeEventListener('resize', resizeCanvas);
    }

    const handleDrawLine = (data: {
      x0: number;
      y0: number;
      x1: number;
      y1: number;
      color: string;
      lineWidth: number;
    }) => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.beginPath();
      ctx.moveTo(data.x0 * canvas.width, data.y0 * canvas.height);
      ctx.lineTo(data.x1 * canvas.width, data.y1 * canvas.height);
      ctx.strokeStyle = data.color;
      ctx.lineWidth = data.lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
    };

    const handleClear = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    socket.on('draw-line', handleDrawLine);
    socket.on('draw-clear', handleClear);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      socket.off('draw-line', handleDrawLine);
      socket.off('draw-clear', handleClear);
    };
  }, []);

  const currentPos = useRef({ x: 0, y: 0 });

  const drawLine = (x0: number, y0: number, x1: number, y1: number, emit: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawWidth = isEraser ? lineWidth * 3 : lineWidth;

    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineWidth = drawWidth;
    ctx.lineCap = 'round';

    if (isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
    }

    ctx.stroke();

    if (!emit) return;
    const w = canvas.width;
    const h = canvas.height;
    socketService.getSocket()?.emit('draw-line', {
      meetingId: effectiveMeetingId,
      x0: x0 / w,
      y0: y0 / h,
      x1: x1 / w,
      y1: y1 / h,
      color: isEraser ? '#0A0E10' : color,
      lineWidth: drawWidth,
    });
  };

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ('touches' in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    return {
      x: (e as React.MouseEvent).clientX - rect.left,
      y: (e as React.MouseEvent).clientY - rect.top,
    };
  };

  const onMouseDown = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    currentPos.current = getCoordinates(e);
  };

  const onMouseUp = () => {
    if (isDrawing) setIsDrawing(false);
  };

  const onMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const pos = getCoordinates(e);
    drawLine(currentPos.current.x, currentPos.current.y, pos.x, pos.y, true);
    currentPos.current = pos;
  };

  const handleClearBoard = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      socketService.getSocket()?.emit('draw-clear', { meetingId: effectiveMeetingId });
    }
  };

  return (
    <div
      data-testid="whiteboard-stage"
      className="w-full h-full flex flex-col bg-[var(--surface-1)] border border-[var(--border-control)] rounded-md overflow-hidden"
    >
      <div className="px-3 py-2 border-b border-[var(--border-hairline)] bg-[var(--surface-2)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold text-[14px] text-[var(--ink-primary)] mr-1">
            Collaborative Whiteboard
          </h2>
          <div className="flex rounded-sm border border-[var(--border-control)] bg-[var(--surface-1)] p-0.5">
            <button
              type="button"
              onClick={() => setIsEraser(false)}
              aria-label="Pen tool"
              aria-pressed={!isEraser}
              className={`min-w-[44px] min-h-[36px] px-2.5 rounded-xs inline-flex items-center justify-center transition-colors ${
                !isEraser
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Pen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIsEraser(true)}
              aria-label="Eraser tool"
              aria-pressed={isEraser}
              className={`min-w-[44px] min-h-[36px] px-2.5 rounded-xs inline-flex items-center justify-center transition-colors ${
                isEraser
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <Eraser className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {!isEraser && (
            <div className="flex items-center gap-1.5" role="group" aria-label="Stroke color">
              {INK_SWATCHES.map((swatch) => (
                <button
                  key={swatch.value}
                  type="button"
                  aria-label={swatch.label}
                  onClick={() => setColor(swatch.value)}
                  className={`w-6 h-6 rounded-xs border-2 transition-transform ${
                    color === swatch.value
                      ? 'border-[var(--accent-live)] scale-105'
                      : 'border-[var(--border-control)]'
                  }`}
                  style={{ backgroundColor: swatch.value }}
                />
              ))}
            </div>
          )}

          <label className="flex items-center gap-2 text-[12px] font-mono text-[var(--ink-muted)]">
            <span>{lineWidth}px</span>
            <input
              type="range"
              aria-label="Stroke width"
              min="1"
              max="16"
              value={lineWidth}
              onChange={(e) => setLineWidth(parseInt(e.target.value, 10))}
              className="w-20 accent-[var(--accent-live)]"
            />
          </label>

          <button
            type="button"
            onClick={handleClearBoard}
            title="Clear Board"
            aria-label="Clear whiteboard"
            data-testid="clear-whiteboard-btn"
            className="min-w-[44px] min-h-[44px] rounded-sm text-[var(--status-danger)] hover:bg-[var(--surface-3)] inline-flex items-center justify-center transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setActivePanel('none')}
            aria-label="Close whiteboard"
            className="min-w-[44px] min-h-[44px] rounded-sm text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-3)] inline-flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 w-full h-full relative cursor-crosshair bg-[var(--surface-canvas)]">
        <canvas
          ref={canvasRef}
          onMouseDown={onMouseDown}
          onMouseUp={onMouseUp}
          onMouseOut={onMouseUp}
          onMouseMove={onMouseMove}
          onTouchStart={onMouseDown}
          onTouchEnd={onMouseUp}
          onTouchCancel={onMouseUp}
          onTouchMove={onMouseMove}
          className="w-full h-full touch-none"
        />
      </div>
    </div>
  );
};

export default WhiteboardPanel;
