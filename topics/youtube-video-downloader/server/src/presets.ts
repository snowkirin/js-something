export type PresetId = 'best' | '1080p' | '720p' | '480p';

export const PRESET_IDS = ['best', '1080p', '720p', '480p'] as const;

const SORTS: Record<PresetId, string> = {
  best: 'res,ext:mp4:m4a',
  '1080p': 'res:1080,ext:mp4:m4a',
  '720p': 'res:720,ext:mp4:m4a',
  '480p': 'res:480,ext:mp4:m4a',
};

export function isPresetId(value: unknown): value is PresetId {
  return typeof value === 'string' && (PRESET_IDS as readonly string[]).includes(value);
}

export function presetSortArgs(preset: PresetId): string[] {
  return ['-S', SORTS[preset]];
}
