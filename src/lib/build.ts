import { execFileSync } from 'node:child_process';

export const version = process.env.GITHUB_SHA ||
  execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
export const asset = (path: string) => path + '?v=' + version.slice(0,12);
