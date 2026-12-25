import type { WelcomeEdition } from './welcomeEditions';

/** 全站只用两套配色体系，由 <html data-color-scheme="…"> 应用。 */
export type ColorSchemeId = 'cloud-valley' | 'warm-valley';

/**
 * 三个实际主题标识（欢迎场景）到两套配色的唯一映射：
 * - valley（云谷遗迹）→ cloud-valley，独立配色 A
 * - dusk（山谷余晖）→ warm-valley
 * - moon（蓝色月夜）→ warm-valley，共享配色 B（只保留自身背景图与氛围）
 */
export const colorSchemeForScene = {
  valley: 'cloud-valley',
  dusk: 'warm-valley',
  moon: 'warm-valley',
} as const satisfies Record<WelcomeEdition, ColorSchemeId>;
