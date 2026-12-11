import React, { useEffect, useMemo, useState } from 'react';
import { useTracks, useLocalParticipant, type TrackReferenceOrPlaceholder } from '@livekit/components-react';
import { Track } from 'livekit-client';
import VideoTile from './VideoTile';
import { socketService } from '../../services/socket';
import { useMeetingStore } from '../../store/meetingStore';

interface TrackTileProps {
  trackRef: TrackReferenceOrPlaceholder;
  isLocal: boolean;
  isDominant: boolean;
  hasScreenShare: boolean;
  isSpotlighted: boolean;
  score?: number;
  compact?: boolean;
}

const TrackTile: React.FC<TrackTileProps> = ({
  trackRef,
  isLocal,
  isDominant,
  hasScreenShare,
  isSpotlighted,
  score,
  compact = false,
}) => {
  const mediaTrack = trackRef.publication?.track?.mediaStreamTrack;
  const stream = useMemo(() => (mediaTrack ? new MediaStream([mediaTrack]) : null), [mediaTrack]);
  const name = trackRef.participant.name || trackRef.participant.identity;

  return (
    <div className="w-full h-full">
      <VideoTile
        stream={stream}
        name={isDominant && hasScreenShare ? `${name}'s Screen` : name}
        userId={trackRef.participant.identity}
        isLocal={isLocal && !hasScreenShare}
        isMuted={trackRef.publication?.isMuted}
        isSpeaking={trackRef.participant.isSpeaking}
        score={score}
        isSpotlighted={isSpotlighted}
        compact={compact}
      />
    </div>
  );
};

interface LiveKitGridProps {
  filmstripOnly?: boolean;
}

const LiveKitGrid: React.FC<LiveKitGridProps> = ({ filmstripOnly = false }) => {
  const roomScores = useMeetingStore((state) => state.roomScores);
  const cameraTracks = useTracks(
    [{ source: Track.Source.Camera, withPlaceholder: true }],
    { onlySubscribed: false }
  );

  const screenTracks = useTracks(
    [{ source: Track.Source.ScreenShare, withPlaceholder: false }],
    { onlySubscribed: false }
  );

  const { localParticipant } = useLocalParticipant();
  const [spotlightedUserId, setSpotlightedUserId] = useState<string | null>(null);

  useEffect(() => {
    const socket = socketService.getSocket();
    if (!socket) return;

    const handleSpotlight = (data: { spotlightedUserId: string | null }) => {
      setSpotlightedUserId(data.spotlightedUserId);
    };

    socket.on('spotlight-changed', handleSpotlight);
    return () => {
      socket.off('spotlight-changed', handleSpotlight);
    };
  }, []);

  const hasScreenShare = screenTracks.length > 0;
  const spotlightedTrack = spotlightedUserId
    ? cameraTracks.find((t) => t.participant.identity === spotlightedUserId)
    : null;

  const renderTrackTile = (
    trackRef: TrackReferenceOrPlaceholder,
    isDominant = false,
    compact = false
  ) => (
    <TrackTile
      key={`${trackRef.participant.identity}-${trackRef.source}`}
      trackRef={trackRef}
      isLocal={trackRef.participant.identity === localParticipant.identity}
      isDominant={isDominant}
      hasScreenShare={hasScreenShare}
      isSpotlighted={trackRef.participant.identity === spotlightedUserId}
      score={roomScores[trackRef.participant.identity]}
      compact={compact}
    />
  );

  // Filmstrip mode when stage is taken over by collaborative Whiteboard
  if (filmstripOnly) {
    return (
      <div className="w-full h-28 shrink-0 flex items-center gap-3 px-3 py-2 overflow-x-auto border-b border-[var(--border-hairline)] bg-[var(--surface-canvas)]">
        {cameraTracks.map((t) => (
          <div key={`${t.participant.identity}-${t.source}`} className="h-full aspect-video shrink-0">
            {renderTrackTile(t, false, true)}
          </div>
        ))}
      </div>
    );
  }

  // 1. Screen Share takes highest precedence
  if (hasScreenShare) {
    return (
      <div className="w-full h-full flex flex-col p-3 gap-3">
        <div className="flex-1 w-full rounded-md overflow-hidden border border-[var(--border-control)] bg-[var(--surface-1)]">
          {renderTrackTile(screenTracks[0], true)}
        </div>

        <div className="h-32 sm:h-40 w-full flex gap-3 overflow-x-auto pb-1">
          {cameraTracks.map((t) => (
            <div key={`${t.participant.identity}-${t.source}`} className="h-full w-auto aspect-video shrink-0">
              {renderTrackTile(t, false, true)}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 2. Spotlight takes second precedence
  if (spotlightedTrack) {
    const otherTracks = cameraTracks.filter((t) => t.participant.identity !== spotlightedUserId);

    return (
      <div className="w-full h-full flex flex-col p-3 gap-3">
        <div className="flex-1 w-full rounded-md overflow-hidden border-2 border-[var(--status-warning)] bg-[var(--surface-1)]">
          {renderTrackTile(spotlightedTrack, true)}
        </div>

        {otherTracks.length > 0 && (
          <div className="h-32 sm:h-40 w-full flex gap-3 overflow-x-auto pb-1">
            {otherTracks.map((t) => (
              <div key={`${t.participant.identity}-${t.source}`} className="h-full w-auto aspect-video shrink-0">
                {renderTrackTile(t, false, true)}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // 3. Regular Responsive Grid
  const totalTiles = cameraTracks.length;
  let gridClass = 'grid-cols-1 max-w-4xl mx-auto';
  if (totalTiles === 2) gridClass = 'grid-cols-1 sm:grid-cols-2';
  if (totalTiles >= 3 && totalTiles <= 4) gridClass = 'grid-cols-1 sm:grid-cols-2';
  if (totalTiles >= 5) gridClass = 'grid-cols-2 lg:grid-cols-3';

  return (
    <div className={`grid ${gridClass} gap-3 w-full h-full content-center p-3 sm:p-4`}>
      {cameraTracks.map((t) => renderTrackTile(t))}
    </div>
  );
};

export default LiveKitGrid;
