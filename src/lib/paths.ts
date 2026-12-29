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

export function handcraftIndexPath(scene: string) {
  return `/handcraft/${scene}/`;
}

export function handcraftCollectionPath(scene: string, collection: string) {
  return `/handcraft/${scene}/${collection}/`;
}

export function handcraftWorkPath(scene: string, slug: string) {
  return `/handcraft/${scene}/${slug}/`;
}
