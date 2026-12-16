import React, { useId, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Switch } from '../ui/Switch';
import { useThemeStore } from '../../store/themeStore';
import { Clock, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';

interface CreateMeetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    participantUsernames: string[];
    scheduledAt: string;
    scheduledDurationMins: number;
    description?: string;
    waitingRoomEnabled?: boolean;
  }) => Promise<void>;
}

const getDefaultSlot = () => {
  const now = new Date();
  now.setMinutes(Math.ceil((now.getMinutes() + 5) / 15) * 15, 0, 0);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

export const CreateMeetingModal: React.FC<CreateMeetingModalProps> = ({ isOpen, onClose, onSubmit }) => {
  const theme = useThemeStore((s) => s.theme);
  const dtId = useId();
  const [meetingType, setMeetingType] = useState<'instant' | 'scheduled'>('instant');
  const [title, setTitle] = useState('');
  const [participants, setParticipants] = useState('');
  const [durationMins, setDurationMins] = useState(60);
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(false);
  const [scheduledDateTime, setScheduledDateTime] = useState(getDefaultSlot);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; participants?: string; scheduledDateTime?: string }>({});

  const getMinDateTime = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const handleClose = () => {
    if (isLoading) return;
    setTitle('');
    setParticipants('');
    setErrors({});
    setMeetingType('instant');
    setWaitingRoomEnabled(false);
    setScheduledDateTime(getDefaultSlot());
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const newErrors: typeof errors = {};
    if (!title.trim()) newErrors.title = 'Meeting title is required';
    if (!participants.trim()) newErrors.participants = 'At least one participant username is required';

    let scheduledIso: string;
    if (meetingType === 'instant') {
      scheduledIso = new Date().toISOString();
    } else {
      if (!scheduledDateTime) {
        newErrors.scheduledDateTime = 'Scheduled date and time are required';
      } else {
        const scheduledTime = new Date(scheduledDateTime).getTime();
        if (Number.isNaN(scheduledTime)) {
          newErrors.scheduledDateTime = 'Invalid date and time format';
        } else if (scheduledTime < Date.now() - 60000) {
          newErrors.scheduledDateTime = 'Cannot schedule a meeting in the past';
        }
      }
      scheduledIso = new Date(scheduledDateTime).toISOString();
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const usernames = participants
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    try {
      setIsLoading(true);
      setErrors({});
      await onSubmit({
        title: title.trim(),
        participantUsernames: usernames,
        scheduledAt: scheduledIso,
        scheduledDurationMins: durationMins,
        waitingRoomEnabled,
      });
      handleClose();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { error?: string } }; message?: string };
      const apiError = axiosErr.response?.data?.error || axiosErr.message || 'Failed to create meeting';
      toast.error(apiError);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create meeting">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div className="grid grid-cols-2 gap-2 p-1 bg-[var(--surface-1)] rounded-sm border border-[var(--border-control)]">
          <button
            type="button"
            onClick={() => setMeetingType('instant')}
            className={`min-h-[40px] px-3 rounded-xs text-[13px] font-medium transition-colors cursor-pointer ${
              meetingType === 'instant'
                ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-2)]'
            }`}
          >
            Start instant
          </button>
          <button
            type="button"
            onClick={() => setMeetingType('scheduled')}
            className={`min-h-[40px] px-3 rounded-xs text-[13px] font-medium transition-colors cursor-pointer ${
              meetingType === 'scheduled'
                ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-2)]'
            }`}
          >
            Schedule later
          </button>
        </div>

        <Input
          label="Meeting title"
          placeholder="e.g. Architecture & Latency Sync"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setErrors((prev) => ({ ...prev, title: undefined }));
          }}
          error={errors.title}
          autoFocus
          disabled={isLoading}
        />

        <Input
          label="Invite usernames"
          placeholder="Comma-separated handles (e.g. ananya_rao, marcus_c)"
          value={participants}
          onChange={(e) => {
            setParticipants(e.target.value);
            setErrors((prev) => ({ ...prev, participants: undefined }));
          }}
          error={errors.participants}
          disabled={isLoading}
        />

        {meetingType === 'scheduled' && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor={dtId} className="text-[13px] font-medium text-[var(--ink-muted)] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              Date and time
            </label>
            <input
              id={dtId}
              type="datetime-local"
              value={scheduledDateTime}
              min={getMinDateTime()}
              onChange={(e) => {
                setScheduledDateTime(e.target.value);
                setErrors((prev) => ({ ...prev, scheduledDateTime: undefined }));
              }}
              disabled={isLoading}
              style={{ colorScheme: theme }}
              className="w-full min-h-[44px] bg-[var(--surface-1)] border border-[var(--border-control)] rounded-sm px-3.5 py-2.5 text-[var(--ink-primary)] text-[14px]"
            />
            {errors.scheduledDateTime && (
              <span className="text-[12px] text-[var(--ink-primary)] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-xs bg-[var(--status-danger)]" aria-hidden="true" />
                {errors.scheduledDateTime}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-[var(--ink-muted)] flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            Scheduled duration
          </span>
          <div className="grid grid-cols-4 gap-2">
            {[15, 30, 45, 60].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setDurationMins(mins)}
                disabled={isLoading}
                className={`min-h-[44px] rounded-sm text-[13px] font-mono tabular-nums font-medium border transition-colors cursor-pointer ${
                  durationMins === mins
                    ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)] border-transparent'
                    : 'bg-[var(--surface-1)] text-[var(--ink-primary)] border-[var(--border-control)] hover:bg-[var(--surface-3)]'
                }`}
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>

        <div className="px-3.5 py-1 rounded-sm bg-[var(--surface-1)] border border-[var(--border-hairline)]">
          <Switch
            checked={waitingRoomEnabled}
            onChange={setWaitingRoomEnabled}
            disabled={isLoading}
            label="Enable waiting room"
            description="Require host admission before invited participants join audio and video."
          />
        </div>

        <div className="flex gap-3 justify-end mt-2">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading} disabled={isLoading}>
            {meetingType === 'instant' ? 'Start meeting' : 'Schedule meeting'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
