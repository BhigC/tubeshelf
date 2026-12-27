import { NextResponse } from 'next/server';
import { GenerateRoomRequestSchema } from '@/lib/types';
import { extractYoutubeId } from '@/lib/youtube';
import { generateClassroomFromVideo } from '@/lib/extractor';
import { roomStore } from '@/lib/store';

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = GenerateRoomRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Please provide a valid YouTube URL.' },
      { status: 400 },
    );
  }

  const youtubeId = extractYoutubeId(parsed.data.youtubeUrl);
  if (!youtubeId) {
    return NextResponse.json(
      { error: 'Only valid YouTube links are supported.' },
      { status: 400 },
    );
  }

  const generated = await generateClassroomFromVideo(youtubeId, parsed.data.youtubeUrl);
  const room = roomStore.addRoom(generated);
  return NextResponse.json({ room }, { status: 201 });
}
