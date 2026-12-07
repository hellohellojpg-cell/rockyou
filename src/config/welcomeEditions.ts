import PixelWelcome from '../components/welcome/WelcomeScreen.astro';

export const welcomeEditions = {
  dusk: { name: '山谷余晖', Screen: PixelWelcome },
  moon: { name: '蓝色月夜', Screen: PixelWelcome },
};

export type WelcomeEdition = keyof typeof welcomeEditions;
export const activeWelcome: WelcomeEdition = 'dusk';

export const welcomeChoices: ReadonlyArray<[string, string]> = Object.entries(welcomeEditions)
  .map(([id, edition]) => [id, edition.name]);
