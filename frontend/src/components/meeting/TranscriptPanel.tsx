import React, { useEffect, useRef } from 'react';
import { socketService } from '../../services/socket';
import { FileText } from 'lucide-react';
import { useMeetingStore, type TranscriptLine } from '../../store/meetingStore';
import { Badge } from '../ui/Badge';

const TranscriptPanel: React.FC = () => {
  const lines = useMeetingStore((state) => state.liveTranscript);
  const appendTranscriptLine = useMeetingStore((state) => state.appendTranscriptLine);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const socket = socketService.getSocket();
    if (!socket) return;

    const handleTranscript = (data: Omit<TranscriptLine, 'id'>) => {
      appendTranscriptLine({
        ...data,
        id: `${data.userId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      });
    };

    socket.on('live-transcript', handleTranscript);
    return () => {
      socket.off('live-transcript', handleTranscript);
    };
  }, [appendTranscriptLine]);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [lines]);

  return (
    <div className="w-full h-full flex flex-col bg-[var(--surface-1)]">
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
          <h2 className="font-semibold text-[14px] text-[var(--ink-primary)]">Live transcript</h2>
        </div>
        <Badge tone="live">Egress</Badge>
      </div>

      <div
        ref={containerRef}
        aria-live="polite"
        className="flex-1 overflow-y-auto p-4 space-y-3"
      >
        {lines.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-[var(--ink-muted)] text-[13px] text-center px-4">
            <p>Consented captions appear here as participants speak.</p>
          </div>
        ) : (
          lines.map((line, i) => {
            const showName =
              i === 0 ||
              lines[i - 1].userId !== line.userId ||
              lines[i - 1].isFinal !== line.isFinal;
            return (
              <div key={line.id} className={`flex flex-col ${line.isFinal ? 'opacity-100' : 'opacity-70 italic'}`}>
                {showName && (
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[12px] font-medium text-[var(--ink-primary)]">{line.userName}</span>
                    <span className="text-[11px] font-mono text-[var(--ink-muted)] tabular-nums">
                      {new Date(line.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                )}
                <p className="text-[13px] text-[var(--ink-primary)] leading-relaxed bg-[var(--surface-2)] px-3 py-2 rounded-sm border border-[var(--border-hairline)]">
                  {line.text}
                </p>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default TranscriptPanel;
