import { NextResponse } from 'next/server';
import { roomStore } from '@/lib/store';

export async function GET() {
  return NextResponse.json({ rooms: roomStore.listRooms() }, { status: 200 });
}
