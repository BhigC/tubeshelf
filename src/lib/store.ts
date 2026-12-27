import { randomUUID } from 'node:crypto';
import type { ClassroomRoom, OrderRecord, ShoppableItem } from '@/lib/types';
import { calculateOrderSplit } from '@/lib/pricing';
import { SEED_ROOMS } from '@/lib/seed-rooms';

interface StoreState {
  rooms: ClassroomRoom[];
  orders: OrderRecord[];
}

export interface RecordOrderInput {
  roomSlug: string;
  itemIds: string[];
  isBundle: boolean;
  buyerName?: string;
}

export interface SponsorTimestampInput {
  roomSlug: string;
  timestampSec: number;
  name: string;
  brand: string;
  priceUsd: number;
  sponsorCpaUsd: number;
  affiliateUrl?: string;
}

const globalForStore = globalThis as typeof globalThis & {
  __tubeshelfStoreState?: StoreState;
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function slugifyPart(value: string): string {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.length > 0 ? normalized : 'item';
}

function createInitialState(): StoreState {
  return {
    rooms: structuredClone(SEED_ROOMS),
    orders: [],
  };
}

function getState(): StoreState {
  if (!globalForStore.__tubeshelfStoreState) {
    globalForStore.__tubeshelfStoreState = createInitialState();
  }
  return globalForStore.__tubeshelfStoreState;
}

export const roomStore = {
  listRooms(): ClassroomRoom[] {
    return structuredClone(getState().rooms);
  },

  getRoom(slug: string): ClassroomRoom | null {
    const room = getState().rooms.find((candidate) => candidate.slug === slug);
    return room ? structuredClone(room) : null;
  },

  addRoom(room: ClassroomRoom): ClassroomRoom {
    const state = getState();
    const existing = state.rooms.find(
      (candidate) => candidate.youtubeId === room.youtubeId || candidate.slug === room.slug,
    );
    if (existing) {
      return structuredClone(existing);
    }

    const cloned = structuredClone(room);
    state.rooms.unshift(cloned);
    return structuredClone(cloned);
  },

  recordOrder(input: RecordOrderInput): { order: OrderRecord; room: ClassroomRoom } {
    const state = getState();
    const room = state.rooms.find((candidate) => candidate.slug === input.roomSlug);
    if (!room) {
      throw new Error('ROOM_NOT_FOUND');
    }

    const requestedIds = new Set(input.itemIds);
    const matchedItems = room.items.filter((item) => requestedIds.has(item.id));
    if (matchedItems.length === 0) {
      throw new Error('ITEMS_NOT_FOUND');
    }

    const split = calculateOrderSplit(
      matchedItems.map((item) => item.priceUsd),
      input.isBundle,
    );

    room.earningsUsd = round2(room.earningsUsd + split.creatorShareUsd);
    room.totalOrders += 1;

    for (const item of matchedItems) {
      item.purchases += 1;
      item.clicks += 1;
    }

    const order: OrderRecord = {
      id: randomUUID(),
      roomSlug: room.slug,
      itemIds: matchedItems.map((item) => item.id),
      isBundle: input.isBundle,
      subtotalUsd: split.subtotalUsd,
      discountUsd: split.discountUsd,
      totalUsd: split.totalUsd,
      creatorShareUsd: split.creatorShareUsd,
      platformShareUsd: split.platformShareUsd,
      poolShareUsd: split.poolShareUsd,
      buyerName: input.buyerName ?? 'Guest Learner',
      createdAt: new Date().toISOString(),
    };

    state.orders.unshift(order);
    return {
      order: structuredClone(order),
      room: structuredClone(room),
    };
  },

  sponsorTimestamp(input: SponsorTimestampInput): { item: ShoppableItem; room: ClassroomRoom } {
    const state = getState();
    const room = state.rooms.find((candidate) => candidate.slug === input.roomSlug);
    if (!room) {
      throw new Error('ROOM_NOT_FOUND');
    }

    if (room.items.length === 0) {
      throw new Error('ITEMS_NOT_FOUND');
    }

    let closestIndex = 0;
    let closestDistance = Math.abs(room.items[0].timestampSec - input.timestampSec);
    for (let i = 1; i < room.items.length; i += 1) {
      const distance = Math.abs(room.items[i].timestampSec - input.timestampSec);
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = i;
      }
    }

    const target = room.items[closestIndex];
    const updatedItem: ShoppableItem = {
      ...target,
      name: input.name,
      brand: input.brand,
      priceUsd: round2(input.priceUsd),
      timestampSec: input.timestampSec,
      stepId: target.stepId,
      affiliateUrl:
        input.affiliateUrl ??
        `https://tubeshelf.example/shop/${slugifyPart(input.brand)}-${slugifyPart(input.name)}`,
      isSponsored: true,
      sponsorCpaUsd: round2(input.sponsorCpaUsd),
      clicks: 0,
      purchases: 0,
    };

    room.items[closestIndex] = updatedItem;
    return {
      item: structuredClone(updatedItem),
      room: structuredClone(room),
    };
  },

  reset(): void {
    globalForStore.__tubeshelfStoreState = createInitialState();
  },
};
