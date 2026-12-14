export const PRESETS = [
  { id: 'best', label: '최고 화질' },
  { id: '1080p', label: '1080p' },
  { id: '720p', label: '720p' },
  { id: '480p', label: '480p' },
] as const;

export type PresetId = (typeof PRESETS)[number]['id'];
