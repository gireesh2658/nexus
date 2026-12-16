export interface NormalizedActionItem {
  task: string;
  owner: string;
  deadline: string;
}

export interface SpeakingShareItem {
  name: string;
  percentage: number;
}

export interface TranscriptExcerpt {
  userName: string;
  text: string;
  formattedTime: string;
}

/** Parses heterogeneous summary action-item payloads safely without throwing. */
export function parseActionItems(
  rawItems: Array<NormalizedActionItem | string> = []
): NormalizedActionItem[] {
  return rawItems.map((raw) => {
    if (typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw) as Partial<NormalizedActionItem>;
        if (parsed && typeof parsed.task === 'string') {
          return {
            task: parsed.task,
            owner: parsed.owner || 'Unassigned',
            deadline: parsed.deadline || 'Next sync',
          };
        }
      } catch {
        // Fallback to plain string task description
      }
      return { task: raw, owner: 'Unassigned', deadline: 'Next sync' };
    }
    return {
      task: raw.task || '',
      owner: raw.owner || 'Unassigned',
      deadline: raw.deadline || 'Next sync',
    };
  });
}

/** Immutably sorts speaking shares in descending order. */
export function sortSpeakingShare(shares: SpeakingShareItem[] = []): SpeakingShareItem[] {
  return [...shares].sort((a, b) => b.percentage - a.percentage);
}

/** Builds structured plain-text debrief notes with zero emojis. */
export function formatDebriefMarkdown(input: {
  title?: string;
  summaryText: string;
  decisions: string[];
  actionItems: NormalizedActionItem[];
}): string {
  const decisionLines = input.decisions.map((d, i) => `${i + 1}. ${d}`).join('\n') || 'None recorded';
  const actionLines =
    input.actionItems
      .map((a) => `- [ ] ${a.task} (Owner: ${a.owner}, Due: ${a.deadline})`)
      .join('\n') || 'None recorded';

  return [
    `NEXUS MEETING DEBRIEF${input.title ? ` — ${input.title}` : ''}`,
    '='.repeat(48),
    '',
    'EXECUTIVE SUMMARY:',
    input.summaryText,
    '',
    'KEY DECISIONS:',
    decisionLines,
    '',
    'ACTION ITEMS:',
    actionLines,
    '',
    '='.repeat(48),
  ].join('\n');
}

/** Filters transcript segments by query against speaker name or spoken text. */
export function filterTranscriptLines(
  lines: TranscriptExcerpt[] = [],
  query: string
): TranscriptExcerpt[] {
  const q = query.trim().toLowerCase();
  if (!q) return lines;
  return lines.filter(
    (line) => line.text.toLowerCase().includes(q) || line.userName.toLowerCase().includes(q)
  );
}
