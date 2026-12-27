// Array order controls the selector. The collection number is independent of display order.
export const themes = [
  {
    id: 'cloud-valley', number: '02', name: '云谷遗迹',
    homeExhibit: 'valley', colorScheme: 'cloud-valley', articleImages: 'valley', music: 'cloud-valley',
    scenes: [{ id: 'valley', name: '云谷遗迹' }],
  },
  {
    id: 'classic', number: '01', name: 'CLASSIC · 经典',
    homeExhibit: 'rock', colorScheme: 'warm-valley', articleImages: 'dusk', music: 'cloud-valley',
    scenes: [
      { id: 'dusk', name: '山谷余晖' },
      { id: 'moon', name: '蓝色月夜' },
    ],
  },
] as const;

type Theme = typeof themes[number];
type Scene = Theme['scenes'][number];
export type ThemeId = Theme['id'];
export type WelcomeEdition = Scene['id'];
export const activeWelcome: WelcomeEdition = 'valley';

export const sceneIds = themes.flatMap(theme => theme.scenes.map(scene => scene.id));
if (new Set(sceneIds).size !== sceneIds.length) throw new Error('Duplicate ROCKYOU scene ID');

// Preserve the scene-keyed API used by existing pages and resource lookups.
export function byScene<T>(resolve: (theme: Theme, scene: Scene) => T): Record<WelcomeEdition,T> {
  return Object.fromEntries(themes.flatMap(theme =>
    theme.scenes.map(scene => [scene.id, resolve(theme, scene)])
  )) as Record<WelcomeEdition,T>;
}

export const themeForScene = byScene(theme => theme.id);
