import api from './api';
import type { Meeting, Participant, MeetingsResponse } from '../types';

export const meetingService = {
  createMeeting: async (data: { title: string, participantUsernames: string[], scheduledAt: string, scheduledDurationMins: number, description?: string, waitingRoomEnabled?: boolean }): Promise<{ meeting: Meeting }> => {
    const res = await api.post('/meetings', data);
    return res.data;
  },

  getMyMeetings: async (filter?: 'upcoming' | 'active' | 'history' | 'all', page = 1, limit = 20): Promise<MeetingsResponse> => {
    const params: Record<string, string | number> = { page, limit };
    if (filter) params.filter = filter;
    const res = await api.get('/meetings', { params });
    return res.data;
  },

  getMeetingById: async (id: string): Promise<{ meeting: Meeting, participants: Participant[] }> => {
    const res = await api.get(`/meetings/${id}`);
    return res.data;
  },

  getMeetingByRoomCode: async (roomCode: string): Promise<{ meeting: Meeting, participants: Participant[] }> => {
    const res = await api.get(`/meetings/room/${roomCode}`);
    return res.data;
  },

  updateStatus: async (id: string, status: string): Promise<{ meeting: Meeting }> => {
    const res = await api.patch(`/meetings/${id}/status`, { status });
    return res.data;
  },

  cancelMeeting: async (id: string): Promise<{ message: string, meeting: Meeting }> => {
    const res = await api.post(`/meetings/${id}/cancel`);
    return res.data;
  },

  endMeeting: async (id: string): Promise<{ message: string, summaryId?: string, meetingId: string }> => {
    const res = await api.post(`/meetings/${id}/end`);
    return res.data;
  },

  getMeetingSummary: async (id: string): Promise<Record<string, unknown>> => {
    const res = await api.get(`/meetings/${id}/summary`);
    return res.data;
  },

  respondToInvite: async (id: string, response: 'accepted' | 'declined'): Promise<{ participant: Participant }> => {
    const res = await api.post(`/meetings/${id}/respond`, { response });
    return res.data;
  },

  giveConsent: async (id: string, consentGiven = true): Promise<{ participant: Participant }> => {
    const res = await api.post(`/meetings/${id}/consent`, { consentGiven });
    return res.data;
  }
};
