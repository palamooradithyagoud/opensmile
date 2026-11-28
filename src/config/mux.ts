/**
 * Mux Player configuration for OpenSmile BDS Roadmap lessons.
 * Upload your lecture videos in the Mux Dashboard and paste each lesson's
 * Playback ID against its `<unit>.<lesson>` key below.
 */
export const MUX_ENV_KEY: string | undefined =
  import.meta.env.VITE_MUX_ENV_KEY?.trim() || undefined;

export const LESSON_MUX_PLAYBACK_IDS: Record<string, string> = {
  '1.1': '01grW1i5tW002DvtgyiGL01DWiWLJ8Wx4ElEqIyfPx1v1A',
};

const STORAGE_KEY = 'opensmile_mux_playback_ids';

export function extractMuxPlaybackId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  // Support pasting full Mux URLs (e.g. https://stream.mux.com/<id>.m3u8 or https://player.mux.com/<id>)
  const match = trimmed.match(/(?:stream|player|image)\.mux\.com\/([A-Za-z0-9]+)/);
  if (match?.[1]) {
    return match[1];
  }
  return trimmed.replace(/\.m3u8$/i, '');
}

export function getSavedLessonPlaybackMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getLessonPlaybackId(unitNumber: number, lessonNumber: number): string | undefined {
  const key = `${unitNumber}.${lessonNumber}`;
  const saved = getSavedLessonPlaybackMap()[key];
  const configured = LESSON_MUX_PLAYBACK_IDS[key];
  const resolved = extractMuxPlaybackId(saved || configured || '');
  return resolved || undefined;
}

export function saveLessonPlaybackId(
  unitNumber: number,
  lessonNumber: number,
  rawPlaybackId: string,
): string {
  const key = `${unitNumber}.${lessonNumber}`;
  const cleanId = extractMuxPlaybackId(rawPlaybackId);
  const current = getSavedLessonPlaybackMap();

  if (cleanId) {
    current[key] = cleanId;
  } else {
    delete current[key];
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors in private browsing
  }
  return cleanId;
}
