export function homePath(scene: string) {
  return `/home/${scene}/`;
}

export function articleIndexPath(scene: string) {
  return `/articles/${scene}/`;
}

export function articleDetailPath(scene: string, slug: string) {
  return `/articles/${scene}/${slug}/`;
}

export function updatesIndexPath(scene: string) {
  return `/updates/${scene}/`;
}

export function updateDetailPath(scene: string, slug: string) {
  return `/updates/${scene}/${slug}/`;
}
