import React, { useCallback, useEffect, useState } from 'react';
import { useDataChannel, useLocalParticipant, useRoomContext } from '@livekit/components-react';
import type { ReceivedDataMessage } from '@livekit/components-core';
import { useMeetingStore } from '../store/meetingStore';

/**
 * Publishes genuine local FaceMesh + AudioAnalyzer telemetry to LiveKit's 'telemetry'
 * data channel and ingests peer telemetry packets into meetingStore.roomScores.
 */
export const TelemetryTracker: React.FC = () => {
  const room = useRoomContext();
  const { localParticipant } = useLocalParticipant();
  const consentGiven = useMeetingStore((state) => state.consentGiven);
  const [isConnected, setIsConnected] = useState<boolean>(room?.state === 'connected');

  useEffect(() => {
    if (!room) return;
    const handleStateChange = (state: string) => {
      setIsConnected(state === 'connected');
    };
    room.on('connectionStateChanged', handleStateChange);
    return () => {
      room.off('connectionStateChanged', handleStateChange);
    };
  }, [room]);

  // Receive peer telemetry packets and update live host/room scores
  const onTelemetryReceived = useCallback((msg: ReceivedDataMessage<'telemetry'>) => {
    try {
      const text = typeof msg.payload === 'string' ? msg.payload : new TextDecoder().decode(msg.payload);
      const parsed = JSON.parse(text) as { final_score?: number; focus_score?: number };
      const senderId = msg.from?.identity;
      if (senderId && typeof parsed.final_score === 'number') {
        useMeetingStore.getState().updateScores({ [senderId]: Math.round(parsed.final_score) });
      }
    } catch {
      // Ignore malformed data packet
    }
  }, []);

  useDataChannel('telemetry', onTelemetryReceived);

  const publishSnapshot = useCallback((eventType: 'visibility_change' | 'client_heartbeat') => {
    if (!localParticipant || room?.state !== 'connected' || !consentGiven) return;

    const snapshot = useMeetingStore.getState().localTelemetry;
    const isVisible = document.visibilityState === 'visible';
    const rawFocus = snapshot?.focusScore ?? 100;
    const effectiveFocus = isVisible ? rawFocus : Math.min(rawFocus, 35);
    const visualNormalized = Math.max(0, Math.min(1, effectiveFocus / 100));
    const engagementPct = snapshot?.engagementScore ?? effectiveFocus;
    const behavioralNormalized = isVisible ? Math.max(0, Math.min(1, engagementPct / 100)) : 0.35;
    const audioScore = snapshot?.isSpeaking
      ? Math.max(0.5, Math.min(1, 0.5 + (snapshot.volume || 0)))
      : 0.0;

    const payload = JSON.stringify({
      focus_score: visualNormalized,
      final_score: Math.round(effectiveFocus),
      visual_score: visualNormalized,
      behavioral_score: behavioralNormalized,
      audio_score: audioScore,
      is_active: isVisible && !(snapshot?.isLookingAway ?? false),
      event: eventType,
    });

    const encoder = new TextEncoder();
    localParticipant.publishData(encoder.encode(payload), { reliable: true, topic: 'telemetry' })
      .catch(() => {
        if (import.meta.env.DEV) {
          console.warn('Telemetry publish interrupted while reconnecting.');
        }
      });
  }, [localParticipant, room, consentGiven]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (isConnected) publishSnapshot('visibility_change');
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isConnected, publishSnapshot]);

  useEffect(() => {
    if (!localParticipant || !isConnected || !consentGiven) return;
    publishSnapshot('client_heartbeat');
    const timer = setInterval(() => publishSnapshot('client_heartbeat'), 2000);
    return () => clearInterval(timer);
  }, [localParticipant, isConnected, consentGiven, publishSnapshot]);

  return null;
};
