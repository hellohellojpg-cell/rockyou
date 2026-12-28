/**
 * 光印作品集中排序。
 *
 * 规则（优先级从高到低）：
 * 1. manualPriority 已设置的作品：数值越小越靠前；未设置的作品排在后面。
 * 2. 有 publishedAt 的作品按上线时间倒序；没有上线时间的历史作品保持数据源中的相对顺序。
 * 3. 上线时间相同的同批次作品按 batchOrder 升序。
 *
 * 排序只读取下列字段；标题、作者等展示信息不会影响顺序。
 * 修改数据时不要用数组位置表示新作品的上线顺序，请填写 publishedAt。
 */
export interface VisualOrderFields {
  id: string;
  batch?: string;
  batchOrder?: number;
  manualPriority?: number;
  publishedAt?: string;
}

interface Ranked<T> {
  item: T;
  index: number;
}

function finiteNumber(value: number | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function publishedTime(item: VisualOrderFields): number | undefined {
  if (!item.publishedAt) return undefined;
  const time = Date.parse(item.publishedAt);
  return Number.isFinite(time) ? time : undefined;
}

/** 时间/批次比较；没有上线时间的作品只按原始位置保持稳定顺序。 */
function compareTime<T extends VisualOrderFields>(a: Ranked<T>, b: Ranked<T>): number {
  const aTime = publishedTime(a.item);
  const bTime = publishedTime(b.item);
  if (aTime !== undefined && bTime === undefined) return -1;
  if (aTime === undefined && bTime !== undefined) return 1;
  if (aTime !== undefined && bTime !== undefined) {
    if (aTime !== bTime) return bTime - aTime;
    const aOrder = finiteNumber(a.item.batchOrder);
    const bOrder = finiteNumber(b.item.batchOrder);
    const sameBatch = a.item.batch !== undefined && a.item.batch === b.item.batch;
    if (sameBatch && aOrder !== undefined && bOrder !== undefined && aOrder !== bOrder) {
      return aOrder - bOrder;
    }
  }
  return a.index - b.index;
}

export function sortVisuals<T extends VisualOrderFields>(items: readonly T[]): T[] {
  const ranked = items.map((item, index) => ({ item, index }));
  ranked.sort((a, b) => {
    const aPriority = finiteNumber(a.item.manualPriority);
    const bPriority = finiteNumber(b.item.manualPriority);
    if (aPriority !== undefined && bPriority !== undefined) {
      if (aPriority !== bPriority) return aPriority - bPriority;
      return compareTime(a, b);
    }
    if (aPriority !== undefined) return -1;
    if (bPriority !== undefined) return 1;
    return compareTime(a, b);
  });
  return ranked.map(({ item }) => item);
}
