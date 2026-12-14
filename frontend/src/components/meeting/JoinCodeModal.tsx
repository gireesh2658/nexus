import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../ui/Modal';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { meetingService } from '../../services/meetingService';
import toast from 'react-hot-toast';

interface JoinCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const JoinCodeModal: React.FC<JoinCodeModalProps> = ({ isOpen, onClose }) => {
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const navigate = useNavigate();

  const handleClose = () => {
    setCode('');
    setError(undefined);
    setIsLoading(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = code.trim();

    if (!trimmedCode) {
      setError('Enter a room code');
      return;
    }

    if (trimmedCode.length < 4) {
      setError('Room code must be at least 4 characters');
      return;
    }

    setError(undefined);
    setIsLoading(true);

    try {
      const res = await meetingService.getMeetingByRoomCode(trimmedCode);
      const meeting = res.meeting;

      if (!meeting) {
        setError('Meeting not found. Verify the room code.');
        return;
      }

      if (meeting.status === 'expired' || meeting.status === 'cancelled') {
        setError(`This meeting is ${meeting.status} and cannot be joined.`);
        return;
      }

      if (meeting.status === 'ended') {
        toast('This meeting has ended. Opening debrief summary.');
        handleClose();
        navigate(`/meeting/${meeting.id}/summary`);
        return;
      }

      handleClose();
      navigate(`/lobby/${meeting.roomCode}`);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { error?: string } } };
      const status = axiosErr.response?.status;
      const apiError = axiosErr.response?.data?.error;

      if (status === 404) setError('Meeting not found.');
      else if (status === 403) setError('You are not invited to this meeting.');
      else if (status === 410) setError('This meeting has expired or ended.');
      else setError(apiError || 'Failed to join meeting.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Join with room code">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <p className="text-[14px] text-[var(--ink-muted)]">
          Enter the invite room code shared by the meeting host to open the consent &amp; hardware lobby.
        </p>

        <Input
          label="Room code"
          placeholder="e.g. ZA1nTYARw1p3"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setError(undefined);
          }}
          error={error}
          autoFocus
        />

        <div className="flex justify-end gap-3 mt-2">
          <Button type="button" variant="secondary" onClick={handleClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" isLoading={isLoading}>
            Enter lobby
          </Button>
        </div>
      </form>
    </Modal>
  );
};
