import type { ChannelItem } from '../types/os';

function normalizePageOrders(channels: ChannelItem[], pageNum: number): ChannelItem[] {
  const onPage = channels
    .filter((c) => c.page === pageNum)
    .sort((a, b) => a.order - b.order);
  const orderMap = new Map(onPage.map((c, idx) => [c.id, idx]));
  return channels.map((c) => (orderMap.has(c.id) ? { ...c, order: orderMap.get(c.id)! } : c));
}

/**
 * Swaps two channel tiles directly by their (page, order) slots so
 * neither tile pushes unrelated channels out of their existing slots.
 */
export function swapChannelSlots(
  channels: ChannelItem[],
  sourceId: string,
  targetId: string,
): ChannelItem[] {
  if (!sourceId || !targetId || sourceId === targetId) return channels;
  const source = channels.find((c) => c.id === sourceId);
  const target = channels.find((c) => c.id === targetId);
  if (!source || !target) return channels;

  const sourcePage = source.page;
  const targetPage = target.page;

  // Ensure unique sequential orders on involved pages first so swap is always distinct
  let normalized = normalizePageOrders(channels, sourcePage);
  if (targetPage !== sourcePage) {
    normalized = normalizePageOrders(normalized, targetPage);
  }

  const normSource = normalized.find((c) => c.id === sourceId)!;
  const normTarget = normalized.find((c) => c.id === targetId)!;

  return normalized.map((c) => {
    if (c.id === sourceId) {
      return { ...c, page: normTarget.page, order: normTarget.order };
    }
    if (c.id === targetId) {
      return { ...c, page: normSource.page, order: normSource.order };
    }
    return c;
  });
}

/**
 * Moves a channel cleanly to the end of targetPage without disturbing other items.
 */
export function moveChannelToPageEnd(
  channels: ChannelItem[],
  sourceId: string,
  targetPage: number,
): ChannelItem[] {
  const source = channels.find((c) => c.id === sourceId);
  if (!source) return channels;

  const sourcePage = source.page;
  const maxOrderOnTarget = channels
    .filter((c) => c.page === targetPage && c.id !== sourceId)
    .reduce((max, c) => Math.max(max, c.order), -1);

  const moved = channels.map((c) =>
    c.id === sourceId ? { ...c, page: targetPage, order: maxOrderOnTarget + 1 } : c,
  );

  const compacted = normalizePageOrders(moved, sourcePage);
  return targetPage === sourcePage ? compacted : normalizePageOrders(compacted, targetPage);
}
