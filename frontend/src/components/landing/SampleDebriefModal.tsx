import React from 'react';
import { Modal } from '../ui/Modal';
import { Badge } from '../ui/Badge';

interface SampleDebriefModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SAMPLE_DEBRIEF = {
  title: 'Q4 Core Telemetry & Egress Latency Review',
  duration: '34m 18s',
  recordedDate: '2026-12-08 · 10:00 UTC',
  model: 'gemini-3.8-flash',
  summary:
    'Team verified TimescaleDB chunk retention boundaries at 90 days and locked the LiveKit egress transcription pipeline behind explicit participant consent checks. Two edge-case regressions on Safari WebAudio sample rate resampling were assigned for follow-up before release.',
  decisions: [
    'Keep raw MediaPipe FaceMesh landmarks inside the browser tab; transmit only 2-second heartbeat scores when participant consent is granted.',
    'Require explicit room opt-in before Faster-Whisper transcription emits captions or persists rows into Transcription.',
    'Cap single-chunk Gemini synthesis at 24,000 characters with asynchronous map-reduce chunk summarization for longer workshops.',
  ],
  actions: [
    { task: 'Add AudioContext 48kHz-to-16kHz downsampler guard for Safari hosts', owner: 'Ananya Rao', deadline: '2026-12-12' },
    { task: 'Verify Prisma migrate deploy against clean Timescale pg15 image', owner: 'Marcus Chen', deadline: '2026-12-13' },
    { task: 'Publish host waiting-room notification sound preference in Settings', owner: 'Priya Nair', deadline: '2026-12-15' },
  ],
  speakingShare: [
    { name: 'Ananya Rao', share: 41 },
    { name: 'Marcus Chen', share: 33 },
    { name: 'Priya Nair', share: 26 },
  ],
  transcriptExcerpt: [
    { time: '04:12', speaker: 'Ananya Rao', line: 'Checked timescale_writer.py; compression waits 7 days and retention drops chunks at 90 days.' },
    { time: '11:47', speaker: 'Marcus Chen', line: 'Confirmed generateLiveKitToken still mints a token if consentGiven is false, so callers can join audio-only without analytics.' },
    { time: '19:03', speaker: 'Priya Nair', line: 'Whiteboard needs full canvas width when active; pushing participants into a compact top strip keeps faces visible.' },
  ],
};

/**
 * Public, seeded, read-only sample debrief opened via Landing secondary CTA.
 */
export const SampleDebriefModal: React.FC<SampleDebriefModalProps> = ({ isOpen, onClose }) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title="Sample Meeting Debrief (Seeded Read-Only)"
    maxWidthClass="max-w-2xl"
  >
    <div className="flex flex-col gap-6 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border-hairline)]">
        <div>
          <h3 className="text-[16px] font-semibold text-[var(--ink-primary)]">{SAMPLE_DEBRIEF.title}</h3>
          <p className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums mt-1">
            {SAMPLE_DEBRIEF.recordedDate} · Duration {SAMPLE_DEBRIEF.duration}
          </p>
        </div>
        <Badge tone="neutral">{SAMPLE_DEBRIEF.model}</Badge>
      </div>

      <section aria-labelledby="sample-summary-heading">
        <h4 id="sample-summary-heading" className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-2">
          Executive summary
        </h4>
        <p className="text-[14px] text-[var(--ink-primary)] leading-relaxed max-w-[65ch]">
          {SAMPLE_DEBRIEF.summary}
        </p>
      </section>

      <section aria-labelledby="sample-decisions-heading">
        <h4 id="sample-decisions-heading" className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-2">
          Key decisions
        </h4>
        <ol className="flex flex-col gap-2">
          {SAMPLE_DEBRIEF.decisions.map((decision, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 p-3 rounded-sm bg-[var(--surface-1)] border border-[var(--border-hairline)] text-[13px] text-[var(--ink-primary)]"
            >
              <span className="font-mono text-[12px] text-[var(--ink-muted)] tabular-nums shrink-0">
                0{idx + 1}
              </span>
              <span>{decision}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="sample-actions-heading">
        <h4 id="sample-actions-heading" className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-2">
          Action items
        </h4>
        <div className="flex flex-col divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-sm bg-[var(--surface-1)]">
          {SAMPLE_DEBRIEF.actions.map((item, idx) => (
            <div key={idx} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[var(--ink-primary)]">{item.task}</span>
              <span className="text-[12px] font-mono text-[var(--ink-muted)] tabular-nums shrink-0">
                {item.owner} · {item.deadline}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="sample-speakers-heading">
        <h4 id="sample-speakers-heading" className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-2">
          Transcript speaking share (estimate)
        </h4>
        <div className="flex flex-col gap-2.5">
          {SAMPLE_DEBRIEF.speakingShare.map((row) => (
            <div key={row.name} className="flex items-center gap-3">
              <span className="w-28 text-[13px] text-[var(--ink-primary)] truncate">{row.name}</span>
              <div className="flex-1 h-2 rounded-xs bg-[var(--surface-1)] border border-[var(--border-hairline)] overflow-hidden">
                <div
                  className="h-full bg-[var(--ink-primary)]"
                  style={{ width: `${row.share}%` }}
                />
              </div>
              <span className="w-10 text-right text-[12px] font-mono text-[var(--ink-muted)] tabular-nums">
                {row.share}%
              </span>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="sample-transcript-heading">
        <h4 id="sample-transcript-heading" className="text-[12px] font-mono uppercase tracking-[0.06em] text-[var(--ink-muted)] mb-2">
          Timestamped transcript excerpt
        </h4>
        <div className="flex flex-col gap-2">
          {SAMPLE_DEBRIEF.transcriptExcerpt.map((entry, idx) => (
            <div key={idx} className="text-[13px] flex items-baseline gap-3">
              <span className="font-mono text-[12px] text-[var(--ink-muted)] tabular-nums shrink-0">
                {entry.time}
              </span>
              <span className="font-medium text-[var(--ink-primary)] shrink-0">{entry.speaker}:</span>
              <span className="text-[var(--ink-muted)]">{entry.line}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  </Modal>
);
