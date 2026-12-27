import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SEED_ROOMS } from '@/lib/seed-rooms';
import { generateClassroomFromVideo } from '@/lib/extractor';
import { roomStore } from '@/lib/store';
import { GET as listRoomsRoute } from '@/app/api/rooms/route';
import { GET as getRoomRoute } from '@/app/api/rooms/[slug]/route';
import { POST as generateRoomRoute } from '@/app/api/rooms/generate/route';
import { POST as createOrderRoute } from '@/app/api/orders/route';
import { POST as sponsorSlotRoute } from '@/app/api/sponsors/route';

const round2 = (value: number) => Math.round(value * 100) / 100;

function jsonRequest(url: string, method: string, body: unknown): Request {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const originalGeminiKey = process.env.GEMINI_API_KEY;

beforeEach(() => {
  roomStore.reset();
  delete process.env.GEMINI_API_KEY;
});

afterEach(() => {
  vi.restoreAllMocks();
  if (originalGeminiKey === undefined) {
    delete process.env.GEMINI_API_KEY;
  } else {
    process.env.GEMINI_API_KEY = originalGeminiKey;
  }
});

describe('SEED_ROOMS', () => {
  it('contains 3 rich rooms with 4 steps and 4 timestamped shoppable items each', () => {
    expect(SEED_ROOMS).toHaveLength(3);
    expect(SEED_ROOMS.map((room) => room.slug)).toEqual([
      'wok-seared-basics',
      'fullstack-desk-setup',
      'cinema-lighting-101',
    ]);

    for (const room of SEED_ROOMS) {
      expect(room.youtubeId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(room.steps).toHaveLength(4);
      expect(room.items).toHaveLength(4);
      expect(room.earningsUsd).toBeGreaterThan(0);
      expect(room.totalOrders).toBeGreaterThan(0);
      expect(room.activeLearners).toBeGreaterThan(0);
      expect(room.items.some((item) => item.isSponsored)).toBe(true);

      const stepMap = new Map(room.steps.map((step) => [step.id, step]));
      expect(room.steps[0].startSec).toBe(0);
      expect(room.steps[0].endSec).toBe(60);
      expect(room.steps[1].startSec).toBe(60);
      expect(room.steps[1].endSec).toBe(145);
      expect(room.steps[2].startSec).toBe(145);
      expect(room.steps[2].endSec).toBe(230);
      expect(room.steps[3].startSec).toBe(230);
      expect(room.steps[3].endSec).toBe(320);

      for (const step of room.steps) {
        expect(step.summary.length).toBeGreaterThan(10);
        expect(step.quiz.options).toHaveLength(3);
        expect(step.quiz.correctIndex).toBeGreaterThanOrEqual(0);
        expect(step.quiz.correctIndex).toBeLessThan(3);
        expect(step.quiz.explanation.length).toBeGreaterThan(10);
      }

      for (const item of room.items) {
        const step = stepMap.get(item.stepId);
        expect(step).toBeDefined();
        expect(item.timestampSec).toBeGreaterThanOrEqual(step!.startSec);
        expect(item.timestampSec).toBeLessThanOrEqual(step!.endSec);
        expect(item.priceUsd).toBeGreaterThanOrEqual(14);
        expect(item.priceUsd).toBeLessThanOrEqual(89);
        expect(item.clicks).toBeGreaterThan(0);
        expect(item.purchases).toBeGreaterThan(0);
      }
    }
  });
});

describe('generateClassroomFromVideo', () => {
  it('returns a valid 4-step, 4-item room without throwing when fetch fails and no API key is set', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

    const room = await generateClassroomFromVideo(
      'dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ',
    );

    expect(room.youtubeId).toBe('dQw4w9WgXcQ');
    expect(room.youtubeUrl).toBe('https://youtu.be/dQw4w9WgXcQ');
    expect(room.slug).toMatch(/-dqw4$/);
    expect(room.steps).toHaveLength(4);
    expect(room.items).toHaveLength(4);
    expect(room.earningsUsd).toBe(0);
    expect(room.totalOrders).toBe(0);
    expect(room.activeLearners).toBe(1);

    const stepIds = new Set(room.steps.map((step) => step.id));
    for (const step of room.steps) {
      expect(step.quiz.options).toHaveLength(3);
      expect(step.quiz.correctIndex).toBeGreaterThanOrEqual(0);
      expect(step.quiz.correctIndex).toBeLessThan(3);
    }
    for (const item of room.items) {
      expect(stepIds.has(item.stepId)).toBe(true);
      expect(item.priceUsd).toBeGreaterThan(0);
    }
  });

  it('detects category from video title and falls back safely when Gemini fails', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('youtube.com/oembed')) {
        return new Response(
          JSON.stringify({
            title: 'Easy Carbon Steel Pan Cooking at Home',
            author_name: 'Kitchen Craft',
            thumbnail_url: 'https://i.ytimg.com/vi/abc12345678/hqdefault.jpg',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('Gemini unavailable', { status: 503 });
    });

    const room = await generateClassroomFromVideo(
      'abc12345678',
      'https://www.youtube.com/watch?v=abc12345678',
    );

    expect(room.category).toBe('Cooking');
    expect(room.slug).toBe('easy-carbon-steel-pan-cooking-at-home-abc1');
    expect(room.creatorName).toBe('Kitchen Craft');
    expect(room.steps).toHaveLength(4);
    expect(room.items).toHaveLength(4);
  });
});

describe('roomStore', () => {
  it('deduplicates added rooms by youtubeId and slug', () => {
    const existing = roomStore.getRoom('wok-seared-basics')!;
    const duplicate = roomStore.addRoom({
      ...existing,
      id: 'new-id',
      slug: 'different-slug',
    });

    expect(duplicate.slug).toBe('wok-seared-basics');
    expect(roomStore.listRooms()).toHaveLength(3);
  });

  it('returns deep clones so external mutation cannot corrupt store state', () => {
    const rooms = roomStore.listRooms();
    rooms[0].earningsUsd = 999999;
    expect(roomStore.getRoom('wok-seared-basics')!.earningsUsd).not.toBe(999999);
  });
});

describe('API routes', () => {
  it('GET /api/rooms returns 200 with 3 seed rooms', async () => {
    const response = await listRoomsRoute();
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.rooms).toHaveLength(3);
  });

  it('GET /api/rooms/[slug] returns 200 for existing room and 404 for unknown slug', async () => {
    const okRes = await getRoomRoute(new Request('http://localhost/api/rooms/wok-seared-basics'), {
      params: Promise.resolve({ slug: 'wok-seared-basics' }),
    });
    expect(okRes.status).toBe(200);
    const okData = await okRes.json();
    expect(okData.room.slug).toBe('wok-seared-basics');

    const missingRes = await getRoomRoute(new Request('http://localhost/api/rooms/nope'), {
      params: Promise.resolve({ slug: 'nope' }),
    });
    expect(missingRes.status).toBe(404);
    const missingData = await missingRes.json();
    expect(typeof missingData.error).toBe('string');
  });

  it('POST /api/rooms/generate returns 400 on non-YouTube URL and 201 on valid YouTube URL', async () => {
    const badRes = await generateRoomRoute(
      jsonRequest('http://localhost/api/rooms/generate', 'POST', {
        youtubeUrl: 'https://vimeo.com/123',
      }),
    );
    expect(badRes.status).toBe(400);
    const badData = await badRes.json();
    expect(typeof badData.error).toBe('string');

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          title: 'TypeScript Keyboard Desk Tour',
          author_name: 'Dev Studio',
          thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const okRes = await generateRoomRoute(
      jsonRequest('http://localhost/api/rooms/generate', 'POST', {
        youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ',
      }),
    );
    expect(okRes.status).toBe(201);
    const okData = await okRes.json();
    expect(okData.room.youtubeId).toBe('dQw4w9WgXcQ');
    expect(okData.room.steps).toHaveLength(4);
    expect(okData.room.items).toHaveLength(4);
    expect(roomStore.listRooms()).toHaveLength(4);
  });

  it('POST /api/orders returns 201 and increments room.earningsUsd by exact creatorShareUsd', async () => {
    const beforeRoom = roomStore.getRoom('wok-seared-basics')!;
    const targetItem = beforeRoom.items[0];

    const res = await createOrderRoute(
      jsonRequest('http://localhost/api/orders', 'POST', {
        roomSlug: beforeRoom.slug,
        itemIds: [targetItem.id],
        isBundle: false,
        buyerName: 'Maya Chen',
      }),
    );
    expect(res.status).toBe(201);
    const data = await res.json();

    expect(data.order.creatorShareUsd).toBeGreaterThan(0);
    expect(
      round2(
        data.order.creatorShareUsd + data.order.platformShareUsd + data.order.poolShareUsd,
      ),
    ).toBe(data.order.totalUsd);
    expect(data.room.earningsUsd).toBe(
      round2(beforeRoom.earningsUsd + data.order.creatorShareUsd),
    );
    expect(data.room.totalOrders).toBe(beforeRoom.totalOrders + 1);

    const updatedItem = data.room.items.find((item: { id: string }) => item.id === targetItem.id);
    expect(updatedItem.purchases).toBe(targetItem.purchases + 1);
    expect(updatedItem.clicks).toBe(targetItem.clicks + 1);
  });

  it('POST /api/orders applies 10% bundle discount and handles missing room or items', async () => {
    const beforeRoom = roomStore.getRoom('cinema-lighting-101')!;
    const allItemIds = beforeRoom.items.map((item) => item.id);

    const bundleRes = await createOrderRoute(
      jsonRequest('http://localhost/api/orders', 'POST', {
        roomSlug: beforeRoom.slug,
        itemIds: allItemIds,
        isBundle: true,
      }),
    );
    expect(bundleRes.status).toBe(201);
    const bundleData = await bundleRes.json();
    expect(bundleData.order.discountUsd).toBeGreaterThan(0);
    expect(bundleData.room.earningsUsd).toBe(
      round2(beforeRoom.earningsUsd + bundleData.order.creatorShareUsd),
    );

    const missingRoomRes = await createOrderRoute(
      jsonRequest('http://localhost/api/orders', 'POST', {
        roomSlug: 'missing-room',
        itemIds: ['x'],
        isBundle: false,
      }),
    );
    expect(missingRoomRes.status).toBe(404);

    const missingItemRes = await createOrderRoute(
      jsonRequest('http://localhost/api/orders', 'POST', {
        roomSlug: beforeRoom.slug,
        itemIds: ['does-not-exist'],
        isBundle: false,
      }),
    );
    expect(missingItemRes.status).toBe(400);
  });

  it('POST /api/sponsors validates negative price (400), unknown slug (404), and swaps closest item (200)', async () => {
    const badPriceRes = await sponsorSlotRoute(
      jsonRequest('http://localhost/api/sponsors', 'POST', {
        roomSlug: 'wok-seared-basics',
        timestampSec: 95,
        name: 'Titanium Wok Spatula',
        brand: 'ForgeKitchen',
        priceUsd: -25,
        sponsorCpaUsd: 4.5,
      }),
    );
    expect(badPriceRes.status).toBe(400);

    const missingRoomRes = await sponsorSlotRoute(
      jsonRequest('http://localhost/api/sponsors', 'POST', {
        roomSlug: 'unknown-room',
        timestampSec: 95,
        name: 'Titanium Wok Spatula',
        brand: 'ForgeKitchen',
        priceUsd: 39,
        sponsorCpaUsd: 4.5,
      }),
    );
    expect(missingRoomRes.status).toBe(404);

    const beforeRoom = roomStore.getRoom('wok-seared-basics')!;
    const closestBefore = [...beforeRoom.items].sort(
      (a, b) => Math.abs(a.timestampSec - 95) - Math.abs(b.timestampSec - 95),
    )[0];

    const okRes = await sponsorSlotRoute(
      jsonRequest('http://localhost/api/sponsors', 'POST', {
        roomSlug: 'wok-seared-basics',
        timestampSec: 95,
        name: 'Titanium Wok Spatula',
        brand: 'ForgeKitchen',
        priceUsd: 39,
        sponsorCpaUsd: 4.5,
        affiliateUrl: 'https://example.com/titanium-spatula',
      }),
    );
    expect(okRes.status).toBe(200);
    const okData = await okRes.json();
    expect(okData.item.isSponsored).toBe(true);
    expect(okData.item.name).toBe('Titanium Wok Spatula');
    expect(okData.item.brand).toBe('ForgeKitchen');
    expect(okData.item.priceUsd).toBe(39);
    expect(okData.item.sponsorCpaUsd).toBe(4.5);
    expect(okData.item.timestampSec).toBe(95);
    expect(okData.item.stepId).toBe(closestBefore.stepId);
    expect(okData.item.affiliateUrl).toBe('https://example.com/titanium-spatula');

    const persisted = roomStore.getRoom('wok-seared-basics')!;
    const swapped = persisted.items.find((item) => item.id === okData.item.id);
    expect(swapped?.isSponsored).toBe(true);
    expect(swapped?.name).toBe('Titanium Wok Spatula');
  });

  it('returns 400 on malformed JSON bodies', async () => {
    const badGen = await generateRoomRoute(
      new Request('http://localhost/api/rooms/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{bad json',
      }),
    );
    expect(badGen.status).toBe(400);

    const badOrder = await createOrderRoute(
      new Request('http://localhost/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{bad json',
      }),
    );
    expect(badOrder.status).toBe(400);

    const badSponsor = await sponsorSlotRoute(
      new Request('http://localhost/api/sponsors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{bad json',
      }),
    );
    expect(badSponsor.status).toBe(400);
  });
});
