import React, { useState, useEffect, useCallback } from 'react';
import { useDataChannel } from '@livekit/components-react';
import type { ReceivedDataMessage } from '@livekit/components-core';
import { useMeetingStore } from '../store/meetingStore';

interface Caption {
  id: string;
  participant_id: string;
  text: string;
  timestamp: number;
}

export const ClosedCaptions: React.FC = () => {
  const [captions, setCaptions] = useState<Caption[]>([]);

  const onDataReceived = useCallback((msg: ReceivedDataMessage<'captions'>) => {
    if (!msg.topic || msg.topic === 'captions') {
      try {
        const textStr =
          typeof msg.payload === 'string'
            ? msg.payload
            : new TextDecoder().decode(msg.payload);
        const data = JSON.parse(textStr) as {
          participant_id: string;
          text: string;
          timestamp: number;
        };

        if (!data || !data.text) return;

        const newCaption: Caption = {
          id: `${data.participant_id || 'speaker'}-${data.timestamp || Date.now()}`,
          participant_id: data.participant_id || 'Speaker',
          text: data.text,
          timestamp: data.timestamp || Date.now(),
        };

        useMeetingStore.getState().appendTranscriptLine({
          id: newCaption.id,
          userId: newCaption.participant_id,
          userName: newCaption.participant_id,
          text: newCaption.text,
          isFinal: true,
          timestamp: new Date(newCaption.timestamp).toISOString(),
        });

        setCaptions((prev) => [...prev, newCaption].slice(-3));
      } catch {
        // Ignore malformed caption payload
      }
    }
  }, []);

  useDataChannel('captions', onDataReceived);

  useEffect(() => {
    if (captions.length === 0) return;
    const timer = setTimeout(() => setCaptions([]), 15000);
    return () => clearTimeout(timer);
  }, [captions]);

  if (captions.length === 0) return null;

  return (
    <div
      data-testid="closed-captions-container"
      className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 pointer-events-none max-w-[720px] w-[92%]"
    >
      {captions.map((cap) => (
        <div
          key={cap.id}
          data-testid="caption-item"
          className="px-4 py-2 rounded-sm bg-[var(--surface-overlay)] border border-[var(--border-control)] text-[var(--ink-primary)] text-[14px] leading-snug text-center shadow-matte"
        >
          <span className="font-mono text-[12px] font-medium mr-2 text-[var(--ink-muted)]">
            {cap.participant_id}:
          </span>
          <span>{cap.text}</span>
        </div>
      ))}
    </div>
  );
};
