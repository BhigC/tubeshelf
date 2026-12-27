import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createRoomSyncChannel,
  formatTimestamp,
  getRtcMode,
  type RoomSyncEvent,
} from '@/lib/agora';

const originalAppId = process.env.NEXT_PUBLIC_AGORA_APP_ID;
const originalBroadcastChannel = globalThis.BroadcastChannel;

afterEach(() => {
  vi.restoreAllMocks();
  if (originalAppId === undefined) {
    delete process.env.NEXT_PUBLIC_AGORA_APP_ID;
  } else {
    process.env.NEXT_PUBLIC_AGORA_APP_ID = originalAppId;
  }

  if (originalBroadcastChannel === undefined) {
    // @ts-expect-error restoring undefined BroadcastChannel in Node test env
    delete globalThis.BroadcastChannel;
  } else {
    globalThis.BroadcastChannel = originalBroadcastChannel;
  }
});

describe('getRtcMode', () => {
  it('returns local-preview when appId and env var are unset or blank', () => {
    delete process.env.NEXT_PUBLIC_AGORA_APP_ID;
    expect(getRtcMode()).toBe('local-preview');
    expect(getRtcMode('')).toBe('local-preview');
    expect(getRtcMode('   ')).toBe('local-preview');

    process.env.NEXT_PUBLIC_AGORA_APP_ID = '   ';
    expect(getRtcMode()).toBe('local-preview');
  });

  it('prefers explicit empty/blank appId over env var', () => {
    process.env.NEXT_PUBLIC_AGORA_APP_ID = 'agora-env-app-id';
    expect(getRtcMode('')).toBe('local-preview');
    expect(getRtcMode('  ')).toBe('local-preview');
  });

  it('returns agora when explicit appId or env var is non-empty', () => {
    delete process.env.NEXT_PUBLIC_AGORA_APP_ID;
    expect(getRtcMode('test-app-id')).toBe('agora');
    expect(getRtcMode('  trimmed-id  ')).toBe('agora');

    process.env.NEXT_PUBLIC_AGORA_APP_ID = 'env-app-id';
    expect(getRtcMode()).toBe('agora');
  });
});

describe('createRoomSyncChannel', () => {
  it('no-ops cleanly in Node when BroadcastChannel is absent', () => {
    // @ts-expect-error simulating missing BroadcastChannel in SSR/Node
    delete globalThis.BroadcastChannel;

    const onEvent = vi.fn();
    const channel = createRoomSyncChannel('wok-seared-basics', onEvent);

    const sampleEvent: RoomSyncEvent = { type: 'seek', sec: 95 };
    expect(() => channel.publish(sampleEvent)).not.toThrow();
    expect(() => channel.close()).not.toThrow();
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('publishes and delivers events across BroadcastChannel instances', () => {
    class MockBroadcastChannel {
      static instances = new Map<string, MockBroadcastChannel[]>();
      name: string;
      onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
      closed = false;

      constructor(name: string) {
        this.name = name;
        const list = MockBroadcastChannel.instances.get(name) ?? [];
        list.push(this);
        MockBroadcastChannel.instances.set(name, list);
      }

      postMessage(data: unknown) {
        if (this.closed) return;
        const peers = MockBroadcastChannel.instances.get(this.name) ?? [];
        for (const peer of peers) {
          if (peer !== this && !peer.closed && peer.onmessage) {
            peer.onmessage({ data } as MessageEvent<unknown>);
          }
        }
      }

      close() {
        this.closed = true;
        const peers = MockBroadcastChannel.instances.get(this.name) ?? [];
        MockBroadcastChannel.instances.set(
          this.name,
          peers.filter((peer) => peer !== this),
        );
      }
    }

    globalThis.BroadcastChannel =
      MockBroadcastChannel as unknown as typeof BroadcastChannel;

    const receivedA: RoomSyncEvent[] = [];
    const receivedB: RoomSyncEvent[] = [];

    const channelA = createRoomSyncChannel('wok-seared-basics', (ev) =>
      receivedA.push(ev),
    );
    const channelB = createRoomSyncChannel('wok-seared-basics', (ev) =>
      receivedB.push(ev),
    );

    const chatEvent: RoomSyncEvent = {
      type: 'chat',
      message: {
        id: 'msg-1',
        sender: 'Nadia',
        role: 'learner',
        text: 'How hot should the wok be?',
        timestampSec: 42,
        createdAt: '2026-12-27T12:00:00.000Z',
      },
    };
    const orderEvent: RoomSyncEvent = {
      type: 'order',
      buyerName: 'Alex',
      creatorShareUsd: 29.99,
    };

    channelA.publish(chatEvent);
    channelB.publish(orderEvent);

    expect(receivedB).toEqual([chatEvent]);
    expect(receivedA).toEqual([orderEvent]);

    channelA.close();
    channelB.publish({ type: 'seek', sec: 120 });
    expect(receivedA).toHaveLength(1);
    channelB.close();
  });

  it('handles BroadcastChannel constructor failure without throwing', () => {
    globalThis.BroadcastChannel = class FailingChannel {
      constructor() {
        throw new Error('Blocked');
      }
    } as unknown as typeof BroadcastChannel;

    const onEvent = vi.fn();
    const channel = createRoomSyncChannel('safe-room', onEvent);
    expect(() => channel.publish({ type: 'hand-raise', sender: 'Sam', raised: true })).not.toThrow();
    expect(() => channel.close()).not.toThrow();
    expect(onEvent).not.toHaveBeenCalled();
  });
});

describe('formatTimestamp', () => {
  it('formats seconds as zero-padded MM:SS', () => {
    expect(formatTimestamp(0)).toBe('00:00');
    expect(formatTimestamp(72)).toBe('01:12');
    expect(formatTimestamp(320)).toBe('05:20');
  });

  it('clamps negative, fractional, and non-finite inputs safely', () => {
    expect(formatTimestamp(-15)).toBe('00:00');
    expect(formatTimestamp(72.9)).toBe('01:12');
    expect(formatTimestamp(Number.NaN)).toBe('00:00');
  });

  it('formats durations of one hour or longer cleanly', () => {
    expect(formatTimestamp(3661)).toBe('1:01:01');
  });
});

describe('POST /api/agora/token', () => {
  const origAppId = process.env.NEXT_PUBLIC_AGORA_APP_ID;
  const origCert = process.env.AGORA_APP_CERTIFICATE;

  afterEach(() => {
    if (origAppId === undefined) delete process.env.NEXT_PUBLIC_AGORA_APP_ID;
    else process.env.NEXT_PUBLIC_AGORA_APP_ID = origAppId;
    if (origCert === undefined) delete process.env.AGORA_APP_CERTIFICATE;
    else process.env.AGORA_APP_CERTIFICATE = origCert;
  });

  it('returns 400 on invalid channelName', async () => {
    const { POST } = await import('@/app/api/agora/token/route');
    const req = new Request('http://localhost/api/agora/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channelName: '' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('mints a signed RTC token when App ID and Certificate are configured', async () => {
    process.env.NEXT_PUBLIC_AGORA_APP_ID = '5b15e4bb010d4d72824f4342f993090a';
    process.env.AGORA_APP_CERTIFICATE = '0123456789abcdef0123456789abcdef';
    const { POST } = await import('@/app/api/agora/token/route');
    const req = new Request('http://localhost/api/agora/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channelName: 'tubeshelf-wok-seared-basics', uid: 42 }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { token: string; uid: number; mode: string };
    expect(typeof body.token).toBe('string');
    expect(body.token.length).toBeGreaterThan(20);
    expect(body.uid).toBe(42);
    expect(body.mode).toBe('secured');
  });
});
