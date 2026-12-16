import React, { useState, useEffect, useRef } from 'react';
import { Send, MessageSquare } from 'lucide-react';
import { socketService } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { useMeetingStore } from '../../store/meetingStore';
import { useParams } from 'react-router-dom';
import { Badge } from '../ui/Badge';

const ChatPanel: React.FC = () => {
  const { id: meetingId } = useParams<{ id: string }>();
  const user = useAuthStore((state) => state.user);
  const currentMeeting = useMeetingStore((state) => state.currentMeeting);
  const messages = useMeetingStore((state) => state.chatMessages);
  const appendChatMessage = useMeetingStore((state) => state.appendChatMessage);
  const effectiveMeetingId = currentMeeting?.id || currentMeeting?.roomCode || meetingId;
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || !user || !effectiveMeetingId) return;

    const socket = socketService.getSocket();
    if (socket) {
      const msgId = Date.now().toString() + Math.random().toString(36).substring(2, 7);
      socket.emit('send-chat', {
        id: msgId,
        meetingId: effectiveMeetingId,
        text: inputText.trim(),
      });

      appendChatMessage({
        id: msgId,
        senderId: user.id,
        senderName: user.name,
        text: inputText.trim(),
        timestamp: new Date().toISOString(),
      });

      setInputText('');
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-[var(--surface-1)]">
      <div className="px-4 py-3 border-b border-[var(--border-hairline)] flex items-center justify-between shrink-0">
        <h2 className="font-semibold text-[14px] text-[var(--ink-primary)]">Meeting chat</h2>
        <Badge tone="live">Live</Badge>
      </div>

      <div
        className="flex-1 overflow-y-auto p-4 space-y-3"
        aria-live="polite"
        aria-label="Chat messages"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-[var(--ink-muted)] text-center px-4">
            <MessageSquare className="w-8 h-8 mb-2 opacity-60" aria-hidden="true" />
            <p className="text-[13px]">No messages sent in this room yet.</p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isMe = msg.senderId === user?.id;
            return (
              <div key={msg.id || idx} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                <span className="text-[11px] font-medium text-[var(--ink-muted)] mb-1 px-0.5">
                  {isMe ? 'You' : msg.senderName}
                </span>
                <div
                  className={`px-3 py-2 rounded-sm max-w-[85%] text-[13px] leading-relaxed border ${
                    isMe
                      ? 'bg-[var(--surface-3)] text-[var(--ink-primary)] border-[var(--border-control)]'
                      : 'bg-[var(--surface-2)] text-[var(--ink-primary)] border-[var(--border-hairline)]'
                  }`}
                >
                  {msg.text}
                </div>
                <span className="text-[11px] text-[var(--ink-muted)] mt-1 px-0.5 font-mono tabular-nums">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-3 bg-[var(--surface-1)] border-t border-[var(--border-hairline)] shrink-0">
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <label htmlFor="room-chat-input" className="sr-only">
            Chat message
          </label>
          <input
            id="room-chat-input"
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Message participants..."
            className="flex-1 min-h-[44px] bg-[var(--surface-2)] border border-[var(--border-control)] rounded-sm px-3 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-placeholder)]"
          />
          <button
            type="submit"
            disabled={!inputText.trim()}
            aria-label="Send chat message"
            className="min-w-[44px] min-h-[44px] rounded-sm bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-bg-hover)] disabled:opacity-40 inline-flex items-center justify-center transition-colors shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
};

export default ChatPanel;
