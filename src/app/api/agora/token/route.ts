import { NextResponse } from 'next/server';
import { RtcRole, RtcTokenBuilder } from 'agora-token';
import { z } from 'zod';

const TokenRequestSchema = z.object({
  channelName: z
    .string()
    .trim()
    .min(1, 'Channel name is required')
    .max(64, 'Channel name must be 64 characters or fewer')
    .regex(/^[a-zA-Z0-9_-]+$/, 'Channel name contains invalid characters'),
  uid: z.number().int().min(0).max(2_147_483_647).optional(),
});

const TOKEN_TTL_SECONDS = 3600;

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
  }

  const parsed = TokenRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid token request' },
      { status: 400 },
    );
  }

  const appId =
    process.env.NEXT_PUBLIC_AGORA_APP_ID?.trim() ||
    process.env.AGORA_APP_ID?.trim();
  const appCertificate = process.env.AGORA_APP_CERTIFICATE?.trim();

  if (!appId) {
    return NextResponse.json(
      { error: 'Agora App ID is not configured on the server' },
      { status: 503 },
    );
  }

  const { channelName } = parsed.data;
  const uid = parsed.data.uid ?? Math.floor(Math.random() * 900_000) + 100_000;

  if (!appCertificate) {
    return NextResponse.json(
      { token: null, appId, channelName, uid, mode: 'testing' },
      { status: 200 },
    );
  }

  const token = RtcTokenBuilder.buildTokenWithUid(
    appId,
    appCertificate,
    channelName,
    uid,
    RtcRole.PUBLISHER,
    TOKEN_TTL_SECONDS,
    TOKEN_TTL_SECONDS,
  );

  return NextResponse.json(
    {
      token,
      appId,
      channelName,
      uid,
      expiresInSec: TOKEN_TTL_SECONDS,
      mode: 'secured',
    },
    { status: 200 },
  );
}
