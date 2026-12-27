import { NextResponse } from 'next/server';
import { CreateOrderRequestSchema } from '@/lib/types';
import { roomStore } from '@/lib/store';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = CreateOrderRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid order payload.', details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  try {
    const result = roomStore.recordOrder(parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === 'ROOM_NOT_FOUND') {
      return NextResponse.json({ error: 'Classroom room not found.' }, { status: 404 });
    }
    if (error instanceof Error && error.message === 'ITEMS_NOT_FOUND') {
      return NextResponse.json(
        { error: 'No matching items found in this room.' },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: 'Unable to record order.' }, { status: 400 });
  }
}
