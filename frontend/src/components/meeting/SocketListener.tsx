import { useEffect } from 'react';
import { useLocalParticipant } from '@livekit/components-react';
import { socketService } from '../../services/socket';
import toast from 'react-hot-toast';
import { useMeetingStore } from '../../store/meetingStore';
import { useNavigate } from 'react-router-dom';

const SocketListener = () => {
  const { localParticipant } = useLocalParticipant();
  const { addParticipant, removeParticipant, setWaitingList, addWaitingParticipant, removeWaitingParticipant, appendChatMessage } = useMeetingStore();
  const navigate = useNavigate();

  useEffect(() => {
    const socket = socketService.getSocket();
    if (!socket) return;

    const handleForceMute = (data: { preventUnmute?: boolean }) => {
      localParticipant.setMicrophoneEnabled(false);
      if (data.preventUnmute) {
        toast.error('The host has muted your microphone and prevented unmuting.', { id: 'force-mute-prevent' });
      } else {
        toast.error('The host has muted your microphone.', { id: 'force-mute' });
      }
    };

    const handleMeetingLocked = (data?: { isLocked?: boolean }) => {
      toast(data?.isLocked === false ? 'The host has unlocked the meeting.' : 'The host has locked the meeting.', { id: 'lock' });
    };

    const handleUserJoined = (data: { participants?: Array<{userId: string, username: string, name: string, avatarColor: string, joinedAt: string}>, userId: string, name?: string }) => {
       if (data.participants) {
         data.participants.forEach((p) => {
           addParticipant({
             userId: p.userId,
             username: p.username,
             name: p.name,
             avatarColor: p.avatarColor,
             joinedAt: new Date(p.joinedAt)
           });
         });
       }
       if (data.userId) {
         removeWaitingParticipant(data.userId);
       }
       if (data.userId !== localParticipant.identity) {
         toast.success(`${data.name || 'A user'} joined the meeting.`);
       }
    };

    const handleUserLeft = (data: { userId: string, username?: string }) => {
       removeParticipant(data.userId);
       removeWaitingParticipant(data.userId);
       toast(`${data.username || 'A user'} left the meeting.`);
    };

    const handleForceRemove = () => {
       toast.error('You have been removed from the meeting by the host.');
       navigate('/dashboard');
    };

    const handleParticipantWaiting = (data: { userId: string; username: string; name: string; avatarColor?: string }) => {
       addWaitingParticipant({
         userId: data.userId,
         username: data.username,
         name: data.name,
         avatarColor: data.avatarColor || '#3B82F6',
       });
       toast(`${data.name} is waiting to join.`, { duration: 5000 });
    };

    const handleWaitingList = (list: Array<{ userId: string; username: string; name: string; avatarColor?: string }>) => {
       setWaitingList(
         (list || []).map((w) => ({
           userId: w.userId,
           username: w.username,
           name: w.name,
           avatarColor: w.avatarColor || '#3B82F6',
         }))
       );
    };

    const handleChatMessage = (msg: { id: string; senderId: string; senderName: string; text: string; timestamp: string }) => {
      if (!msg?.id) return;
      appendChatMessage(msg);
    };

    socket.on('force-mute', handleForceMute);
    socket.on('meeting-locked-state', handleMeetingLocked);
    socket.on('user-joined', handleUserJoined);
    socket.on('user-left', handleUserLeft);
    socket.on('force-remove', handleForceRemove);
    socket.on('participant-waiting', handleParticipantWaiting);
    socket.on('waiting-list', handleWaitingList);
    socket.on('chat-message', handleChatMessage);

    return () => {
      socket.off('force-mute', handleForceMute);
      socket.off('meeting-locked-state', handleMeetingLocked);
      socket.off('user-joined', handleUserJoined);
      socket.off('user-left', handleUserLeft);
      socket.off('force-remove', handleForceRemove);
      socket.off('participant-waiting', handleParticipantWaiting);
      socket.off('waiting-list', handleWaitingList);
      socket.off('chat-message', handleChatMessage);
    };
  }, [localParticipant, addParticipant, removeParticipant, setWaitingList, addWaitingParticipant, removeWaitingParticipant, appendChatMessage, navigate]);

  return null;
};

export default SocketListener;
