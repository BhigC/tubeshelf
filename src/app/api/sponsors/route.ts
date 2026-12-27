import { NextResponse } from 'next/server';
import { SponsorSlotRequestSchema } from '@/lib/types';
import { roomStore } from '@/lib/store';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = SponsorSlotRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid sponsor payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const result = roomStore.sponsorTimestamp(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof Error && error.message === 'ROOM_NOT_FOUND') {
      return NextResponse.json({ error: 'Classroom room not found.' }, { status: 404 });
    }
    if (error instanceof Error && error.message === 'ITEMS_NOT_FOUND') {
      return NextResponse.json(
        { error: 'No sponsorable slot found in this room.' },
        { status: 404 },
      );
    }
    return NextResponse.json({ error: 'Unable to sponsor timestamp.' }, { status: 400 });
  }
}
