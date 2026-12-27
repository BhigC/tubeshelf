import { NextResponse } from 'next/server';
import { roomStore } from '@/lib/store';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const room = roomStore.getRoom(slug);
  if (!room) {
    return NextResponse.json({ error: 'Room not found.' }, { status: 404 });
  }
  return NextResponse.json({ room }, { status: 200 });
}
