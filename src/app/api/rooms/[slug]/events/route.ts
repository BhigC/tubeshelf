import { NextResponse } from 'next/server';
import { z } from 'zod';
import type { ChatMessage } from '@/lib/types';

interface RoomLiveState {
  messages: ChatMessage[];
  raisedHands: Record<string, number>; // sender -> lastRaisedMs
}

const g = globalThis as unknown as {
  __tubeshelfLiveEvents?: Map<string, RoomLiveState>;
};

function getState(slug: string): RoomLiveState {
  if (!g.__tubeshelfLiveEvents) {
    g.__tubeshelfLiveEvents = new Map();
  }
  let state = g.__tubeshelfLiveEvents.get(slug);
  if (!state) {
    state = { messages: [], raisedHands: {} };
    g.__tubeshelfLiveEvents.set(slug, state);
  }
  // Prune stale raised hands older than 10 minutes
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [name, ts] of Object.entries(state.raisedHands)) {
    if (ts < cutoff) delete state.raisedHands[name];
  }
  return state;
}

const EventBodySchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('chat'),
    message: z.object({
      id: z.string().min(1),
      sender: z.string().min(1).max(60),
      role: z.enum(['creator', 'learner', 'system']),
      text: z.string().min(1).max(400),
      timestampSec: z.number().min(0),
      createdAt: z.string().min(1),
    }),
  }),
  z.object({
    type: z.literal('hand-raise'),
    sender: z.string().min(1).max(60),
    raised: z.boolean(),
  }),
  z.object({
    type: z.literal('order'),
    id: z.string().min(1).optional(),
    buyerName: z.string().min(1).max(60),
    creatorShareUsd: z.number().nonnegative(),
  }),
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const state = getState(slug);
  return NextResponse.json(
    {
      messages: state.messages,
      raisedHands: Object.keys(state.raisedHands),
    },
    { status: 200 },
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = EventBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid room event' },
      { status: 400 },
    );
  }

  const state = getState(slug);
  const ev = parsed.data;

  if (ev.type === 'chat') {
    if (!state.messages.some((m) => m.id === ev.message.id)) {
      state.messages = [...state.messages.slice(-49), ev.message];
    }
  } else if (ev.type === 'hand-raise') {
    if (ev.raised) {
      state.raisedHands[ev.sender] = Date.now();
    } else {
      delete state.raisedHands[ev.sender];
    }
  } else if (ev.type === 'order') {
    const id = ev.id ?? `order-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (!state.messages.some((m) => m.id === id)) {
      state.messages = [
        ...state.messages.slice(-49),
        {
          id,
          sender: 'Room update',
          role: 'system',
          text: `${ev.buyerName} picked up lesson gear (+$${ev.creatorShareUsd.toFixed(2)} sent to creator).`,
          timestampSec: 0,
          createdAt: new Date().toISOString(),
        },
      ];
    }
  }

  return NextResponse.json(
    {
      messages: state.messages,
      raisedHands: Object.keys(state.raisedHands),
    },
    { status: 200 },
  );
}
