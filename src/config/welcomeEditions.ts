import PixelWelcome from '../components/welcome/WelcomeScreen.astro';
import CloudValleyWelcome from '../components/welcome/CloudValleyWelcome.astro';

export const welcomeEditions = {
  valley: { name: '云谷遗迹', Screen: CloudValleyWelcome, homeExhibit: 'valley' },
  dusk: { name: '山谷余晖', Screen: PixelWelcome, homeExhibit: 'rock' },
  moon: { name: '蓝色月夜', Screen: PixelWelcome, homeExhibit: 'rock' },
} as const;

export type WelcomeEdition = keyof typeof welcomeEditions;
export const activeWelcome: WelcomeEdition = 'valley';

export const welcomeChoices: ReadonlyArray<[string, string]> = Object.entries(welcomeEditions)
  .map(([id, edition]) => [id, edition.name]);
