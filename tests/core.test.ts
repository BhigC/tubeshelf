import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CreateOrderRequestSchema,
  GenerateRoomRequestSchema,
  SponsorSlotRequestSchema,
} from '@/lib/types';
import { calculateOrderSplit } from '@/lib/pricing';
import { extractYoutubeId, fetchYoutubeMetadata } from '@/lib/youtube';

const round2 = (value: number) => Math.round(value * 100) / 100;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Zod request schemas', () => {
  describe('GenerateRoomRequestSchema', () => {
    it('accepts a valid trimmed YouTube URL', () => {
      const parsed = GenerateRoomRequestSchema.parse({
        youtubeUrl: '  https://www.youtube.com/watch?v=dQw4w9WgXcQ  ',
      });
      expect(parsed.youtubeUrl).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    });

    it('rejects empty or whitespace-only youtubeUrl', () => {
      expect(GenerateRoomRequestSchema.safeParse({ youtubeUrl: '' }).success).toBe(false);
      expect(GenerateRoomRequestSchema.safeParse({ youtubeUrl: '   ' }).success).toBe(false);
    });
  });

  describe('CreateOrderRequestSchema', () => {
    it('accepts valid payload and defaults isBundle to false', () => {
      const parsed = CreateOrderRequestSchema.parse({
        roomSlug: 'pour-over-basics',
        itemIds: ['item-1'],
      });
      expect(parsed).toEqual({
        roomSlug: 'pour-over-basics',
        itemIds: ['item-1'],
        isBundle: false,
      });
    });

    it('accepts bundle payload with trimmed buyerName', () => {
      const parsed = CreateOrderRequestSchema.parse({
        roomSlug: 'pour-over-basics',
        itemIds: ['item-1', 'item-2'],
        isBundle: true,
        buyerName: '  Alex Rivera  ',
      });
      expect(parsed.isBundle).toBe(true);
      expect(parsed.buyerName).toBe('Alex Rivera');
    });

    it('rejects empty itemIds, blank roomSlug, and overly long buyerName', () => {
      expect(
        CreateOrderRequestSchema.safeParse({ roomSlug: 'room', itemIds: [] }).success,
      ).toBe(false);
      expect(
        CreateOrderRequestSchema.safeParse({ roomSlug: '   ', itemIds: ['item-1'] }).success,
      ).toBe(false);
      expect(
        CreateOrderRequestSchema.safeParse({ roomSlug: 'room', itemIds: [''] }).success,
      ).toBe(false);
      expect(
        CreateOrderRequestSchema.safeParse({
          roomSlug: 'room',
          itemIds: ['item-1'],
          buyerName: 'a'.repeat(61),
        }).success,
      ).toBe(false);
    });
  });

  describe('SponsorSlotRequestSchema', () => {
    it('accepts valid sponsor slot request with optional affiliateUrl', () => {
      const parsed = SponsorSlotRequestSchema.parse({
        roomSlug: 'pour-over-basics',
        timestampSec: 0,
        name: 'Precision Kettle',
        brand: 'Fellow',
        priceUsd: 165,
        sponsorCpaUsd: 12.5,
      });
      expect(parsed.affiliateUrl).toBeUndefined();

      const withUrl = SponsorSlotRequestSchema.parse({
        roomSlug: 'pour-over-basics',
        timestampSec: 120,
        name: 'Precision Kettle',
        brand: 'Fellow',
        priceUsd: 165,
        sponsorCpaUsd: 12.5,
        affiliateUrl: 'https://example.com/kettle',
      });
      expect(withUrl.affiliateUrl).toBe('https://example.com/kettle');
    });

    it('rejects negative or float timestamp, non-positive amounts, short name, and bad URL', () => {
      const base = {
        roomSlug: 'pour-over-basics',
        timestampSec: 30,
        name: 'Kettle',
        brand: 'Fellow',
        priceUsd: 50,
        sponsorCpaUsd: 5,
      };
      expect(SponsorSlotRequestSchema.safeParse({ ...base, timestampSec: -1 }).success).toBe(false);
      expect(SponsorSlotRequestSchema.safeParse({ ...base, timestampSec: 12.5 }).success).toBe(false);
      expect(SponsorSlotRequestSchema.safeParse({ ...base, name: 'A' }).success).toBe(false);
      expect(SponsorSlotRequestSchema.safeParse({ ...base, name: 'a'.repeat(81) }).success).toBe(false);
      expect(SponsorSlotRequestSchema.safeParse({ ...base, brand: 'b'.repeat(61) }).success).toBe(false);
      expect(SponsorSlotRequestSchema.safeParse({ ...base, priceUsd: 0 }).success).toBe(false);
      expect(SponsorSlotRequestSchema.safeParse({ ...base, sponsorCpaUsd: -2 }).success).toBe(false);
      expect(
        SponsorSlotRequestSchema.safeParse({ ...base, affiliateUrl: 'not-a-url' }).success,
      ).toBe(false);
    });
  });
});

describe('calculateOrderSplit', () => {
  it('calculates single-item order split with zero discount', () => {
    const result = calculateOrderSplit([39.99], false);
    expect(result).toEqual({
      subtotalUsd: 39.99,
      discountUsd: 0,
      totalUsd: 39.99,
      platformShareUsd: 6,
      poolShareUsd: 4,
      creatorShareUsd: 29.99,
    });
    expect(
      round2(result.creatorShareUsd + result.platformShareUsd + result.poolShareUsd),
    ).toBe(result.totalUsd);
  });

  it('calculates bundle order split with 10% discount', () => {
    const result = calculateOrderSplit([39, 14.5, 18, 22], true);
    expect(result).toEqual({
      subtotalUsd: 93.5,
      discountUsd: 9.35,
      totalUsd: 84.15,
      platformShareUsd: 12.62,
      poolShareUsd: 8.42,
      creatorShareUsd: 63.11,
    });
    expect(
      round2(result.creatorShareUsd + result.platformShareUsd + result.poolShareUsd),
    ).toBe(result.totalUsd);
  });

  it.each([
    { prices: [10.01], isBundle: false },
    { prices: [33.33], isBundle: false },
    { prices: [10.01], isBundle: true },
    { prices: [33.33], isBundle: true },
  ])('conserves exact pennies for $prices (bundle=$isBundle)', ({ prices, isBundle }) => {
    const result = calculateOrderSplit(prices, isBundle);
    expect(
      round2(result.creatorShareUsd + result.platformShareUsd + result.poolShareUsd),
    ).toBe(result.totalUsd);
    expect(round2(result.subtotalUsd - result.discountUsd)).toBe(result.totalUsd);
  });

  it('throws on empty array or negative prices', () => {
    expect(() => calculateOrderSplit([], false)).toThrow(Error);
    expect(() => calculateOrderSplit([10, -0.01], false)).toThrow(Error);
    expect(() => calculateOrderSplit([-5], true)).toThrow(Error);
    expect(() => calculateOrderSplit([Number.NaN], false)).toThrow(Error);
  });
});

describe('extractYoutubeId', () => {
  const id = 'dQw4w9WgXcQ';

  it('extracts IDs from all supported YouTube URL formats', () => {
    expect(extractYoutubeId(`https://youtube.com/watch?v=${id}`)).toBe(id);
    expect(extractYoutubeId(`https://www.youtube.com/watch?v=${id}&t=42s`)).toBe(id);
    expect(extractYoutubeId(`https://m.youtube.com/watch?v=${id}`)).toBe(id);
    expect(extractYoutubeId(`https://youtu.be/${id}?si=abc123`)).toBe(id);
    expect(extractYoutubeId(`https://www.youtube.com/shorts/${id}`)).toBe(id);
    expect(extractYoutubeId(`https://youtube.com/embed/${id}?autoplay=1`)).toBe(id);
  });

  it('rejects non-YouTube hosts, short IDs, long IDs, and malformed strings', () => {
    expect(extractYoutubeId('https://vimeo.com/123456789')).toBeNull();
    expect(extractYoutubeId('https://notyoutube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(extractYoutubeId('https://www.youtube.com/watch?v=shortId')).toBeNull();
    expect(extractYoutubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQextra')).toBeNull();
    expect(extractYoutubeId('https://youtu.be/bad!')).toBeNull();
    expect(extractYoutubeId('not a url at all')).toBeNull();
    expect(extractYoutubeId('')).toBeNull();
    expect(extractYoutubeId('ftp://youtube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
  });
});

describe('fetchYoutubeMetadata', () => {
  const id = 'dQw4w9WgXcQ';

  it('returns oEmbed metadata when request succeeds', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          title: 'Pour-Over Coffee Masterclass',
          author_name: 'Cafe Lab',
          thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const metadata = await fetchYoutubeMetadata(id);
    expect(fetchMock).toHaveBeenCalledWith(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
    expect(metadata).toEqual({
      title: 'Pour-Over Coffee Masterclass',
      authorName: 'Cafe Lab',
      thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/maxresdefault.jpg',
    });
  });

  it('returns safe fallback when fetch rejects', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('network down'));

    const metadata = await fetchYoutubeMetadata(id);
    expect(metadata).toEqual({
      title: 'YouTube Tutorial Classroom',
      authorName: 'TubeShelf Creator',
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    });
  });

  it('returns safe fallback on non-OK HTTP status', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('Not found', { status: 404 }));

    const metadata = await fetchYoutubeMetadata(id);
    expect(metadata).toEqual({
      title: 'YouTube Tutorial Classroom',
      authorName: 'TubeShelf Creator',
      thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    });
  });
});
