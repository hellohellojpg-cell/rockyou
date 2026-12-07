export const welcomeScenes = {
  dusk: {
    sky: ['#181725', '#493044', '#9b4f52', '#df8865'],
    glow: '#ffd899',
    mountains: ['#6b3d51', '#433147', '#251f32'],
    snow: '#d38481',
    water: '#251d31',
    reflection: '#f1a474',
    shore: '#161523',
    trees: '#11121c',
    stars: 20,
  },
  moon: {
    sky: ['#101626', '#1b2d45', '#34546b', '#59878b'],
    glow: '#d8f4db',
    mountains: ['#415971', '#263c53', '#192b40'],
    snow: '#7ca5b0',
    water: '#142b40',
    reflection: '#94c9bb',
    shore: '#101e2e',
    trees: '#0b131e',
    stars: 58,
  },
} satisfies Record<string, WelcomeScene>;

export interface WelcomeScene {
  sky: string[];
  glow: string;
  mountains: [string, string, string];
  snow: string;
  water: string;
  reflection: string;
  shore: string;
  trees: string;
  stars: number;
}

export type WelcomeId = keyof typeof welcomeScenes;
