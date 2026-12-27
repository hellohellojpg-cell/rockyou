import { byScene } from './themes';

export type ColorSchemeId = 'cloud-valley' | 'warm-valley';
export const colorSchemeForScene = byScene<ColorSchemeId>(theme => theme.colorScheme);
