import PixelWelcome from '../components/welcome/WelcomeScreen.astro';
import CloudValleyWelcome from '../components/welcome/CloudValleyWelcome.astro';
import { byScene, sceneIds, type ThemeId } from './themes';

export { activeWelcome, type WelcomeEdition } from './themes';

const screens = {
  'cloud-valley': CloudValleyWelcome,
  classic: PixelWelcome,
} satisfies Record<ThemeId, unknown>;

export const welcomeEditions = byScene((theme, scene) => ({
  theme: theme.id,
  name: scene.name,
  Screen: screens[theme.id],
  homeExhibit: theme.homeExhibit,
}));

export const welcomeChoices: ReadonlyArray<[string, string]> = sceneIds.map(id => [id, welcomeEditions[id].name]);
