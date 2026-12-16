import { create } from 'zustand';
import type { Meeting } from '../types';

export interface PeerParticipant {
  userId: string;
  username: string;
  name: string;
  avatarColor: string;
  stream?: MediaStream;
  focusScore?: number;
  joinedAt?: Date;
}

export interface WaitingParticipant {
  userId: string;
  username: string;
  name: string;
  avatarColor: string;
}

export interface LocalTelemetrySnapshot {
  focusScore: number;
  engagementScore: number;
  isSpeaking: boolean;
  isLookingAway: boolean;
  volume: number;
  updatedAt: number;
}

export interface TranscriptLine {
  id: string;
  userId: string;
  userName: string;
  text: string;
  isFinal: boolean;
  timestamp: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
}

interface MeetingState {
  currentMeeting: Meeting | null;
  activeParticipants: Record<string, PeerParticipant>;
  waitingParticipants: Record<string, WaitingParticipant>;
  roomScores: Record<string, number>;
  localTelemetry: LocalTelemetrySnapshot | null;
  liveTranscript: TranscriptLine[];
  chatMessages: ChatMessage[];
  isMicMuted: boolean;
  isCameraOff: boolean;
  liveSubtitles: Record<string, string>;
  activePanel: 'chat' | 'whiteboard' | 'participants' | 'transcript' | 'intelligence' | 'none';
  consentGiven: boolean;
  sessionAiPrefs: { telemetry: boolean; captions: boolean };

  setCurrentMeeting: (meeting: Meeting | null) => void;
  addParticipant: (p: PeerParticipant) => void;
  removeParticipant: (userId: string) => void;
  setWaitingList: (list: WaitingParticipant[]) => void;
  addWaitingParticipant: (p: WaitingParticipant) => void;
  removeWaitingParticipant: (userId: string) => void;
  setParticipantStream: (userId: string, stream: MediaStream) => void;
  updateScores: (scores: Record<string, number>) => void;
  setLocalTelemetry: (snapshot: LocalTelemetrySnapshot) => void;
  appendTranscriptLine: (line: TranscriptLine) => void;
  appendChatMessage: (msg: ChatMessage) => void;
  toggleMic: () => void;
  toggleCamera: () => void;
  setLiveSubtitle: (userId: string, text: string) => void;
  clearLiveSubtitle: (userId: string) => void;
  setActivePanel: (panel: 'chat' | 'whiteboard' | 'participants' | 'transcript' | 'intelligence' | 'none') => void;
  setConsentGiven: (c: boolean) => void;
  setSessionAiPrefs: (prefs: { telemetry: boolean; captions: boolean }) => void;
  clearMeeting: () => void;
}

export const useMeetingStore = create<MeetingState>((set) => ({
  currentMeeting: null,
  activeParticipants: {},
  waitingParticipants: {},
  roomScores: {},
  localTelemetry: null,
  liveTranscript: [],
  chatMessages: [],
  isMicMuted: false,
  isCameraOff: false,
  liveSubtitles: {},
  activePanel: 'none',
  consentGiven: false,
  sessionAiPrefs: { telemetry: true, captions: true },

  setActivePanel: (panel) => set((state) => ({ activePanel: state.activePanel === panel ? 'none' : panel })),
  setConsentGiven: (c) => set({ consentGiven: c }),
  setSessionAiPrefs: (sessionAiPrefs) => set({ sessionAiPrefs }),
  setCurrentMeeting: (meeting) => set({ currentMeeting: meeting }),

  addParticipant: (p) => set((state) => ({
    activeParticipants: { ...state.activeParticipants, [p.userId]: { ...state.activeParticipants[p.userId], ...p } }
  })),

  removeParticipant: (userId) => set((state) => {
    const updated = { ...state.activeParticipants };
    if (updated[userId]) {
      updated[userId] = { ...updated[userId], leaving: true } as unknown as PeerParticipant;
    }
    return { activeParticipants: updated };
  }),

  setWaitingList: (list) => set(() => {
    const map: Record<string, WaitingParticipant> = {};
    list.forEach((p) => { map[p.userId] = p; });
    return { waitingParticipants: map };
  }),

  addWaitingParticipant: (p) => set((state) => ({
    waitingParticipants: { ...state.waitingParticipants, [p.userId]: p }
  })),

  removeWaitingParticipant: (userId) => set((state) => {
    const updated = { ...state.waitingParticipants };
    delete updated[userId];
    return { waitingParticipants: updated };
  }),

  setParticipantStream: (userId, stream) => set((state) => ({
    activeParticipants: {
      ...state.activeParticipants,
      [userId]: { ...state.activeParticipants[userId], stream }
    }
  })),

  updateScores: (scores) => set((state) => {
    const updatedParticipants = { ...state.activeParticipants };
    const mergedScores = { ...state.roomScores, ...scores };
    Object.entries(scores).forEach(([idOrUsername, score]) => {
      if (updatedParticipants[idOrUsername]) {
        updatedParticipants[idOrUsername].focusScore = score;
      } else {
        const match = Object.values(updatedParticipants).find((p) => p.username === idOrUsername);
        if (match) {
          match.focusScore = score;
          mergedScores[match.userId] = score;
        }
      }
    });
    return { roomScores: mergedScores, activeParticipants: updatedParticipants };
  }),

  setLocalTelemetry: (snapshot) => set({ localTelemetry: snapshot }),

  appendTranscriptLine: (line) => set((state) => {
    if (!line.isFinal) {
      const idx = state.liveTranscript.findLastIndex((l) => l.userId === line.userId && !l.isFinal);
      if (idx >= 0) {
        const copy = [...state.liveTranscript];
        copy[idx] = line;
        return { liveTranscript: copy };
      }
      return { liveTranscript: [...state.liveTranscript, line] };
    }
    const filtered = state.liveTranscript.filter((l) => !(l.userId === line.userId && !l.isFinal));
    return { liveTranscript: [...filtered, line].slice(-200) };
  }),

  appendChatMessage: (msg) => set((state) => {
    if (state.chatMessages.some((m) => m.id === msg.id)) return state;
    return { chatMessages: [...state.chatMessages, msg].slice(-200) };
  }),

  toggleMic: () => set((state) => ({ isMicMuted: !state.isMicMuted })),
  toggleCamera: () => set((state) => ({ isCameraOff: !state.isCameraOff })),

  setLiveSubtitle: (userId, text) => set((state) => ({
    liveSubtitles: { ...state.liveSubtitles, [userId]: text }
  })),

  clearLiveSubtitle: (userId) => set((state) => {
    const updated = { ...state.liveSubtitles };
    delete updated[userId];
    return { liveSubtitles: updated };
  }),

  clearMeeting: () => set({
    currentMeeting: null,
    activeParticipants: {},
    waitingParticipants: {},
    roomScores: {},
    localTelemetry: null,
    liveTranscript: [],
    chatMessages: [],
    liveSubtitles: {},
    isMicMuted: false,
    isCameraOff: false,
  })
}));
