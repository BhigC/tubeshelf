import type { ChatMessage } from '@/lib/types';

export type RtcMode = 'agora' | 'local-preview';

export type RoomSyncEvent =
  | { type: 'chat'; message: ChatMessage }
  | { type: 'seek'; sec: number }
  | { type: 'order'; buyerName: string; creatorShareUsd: number }
  | { type: 'hand-raise'; sender: string; raised: boolean };

export interface RoomSyncChannel {
  publish: (ev: RoomSyncEvent) => void;
  close: () => void;
}

export function getRtcMode(appId?: string): RtcMode {
  const resolved = (appId ?? process.env.NEXT_PUBLIC_AGORA_APP_ID)?.trim();
  return resolved ? 'agora' : 'local-preview';
}

export function createRoomSyncChannel(
  slug: string,
  onEvent: (ev: RoomSyncEvent) => void,
): RoomSyncChannel {
  const noop: RoomSyncChannel = {
    publish: () => {},
    close: () => {},
  };

  if (typeof BroadcastChannel === 'undefined') {
    return noop;
  }

  let channel: BroadcastChannel;
  try {
    channel = new BroadcastChannel(`tubeshelf-room-${slug}`);
  } catch {
    return noop;
  }

  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (event && event.data && typeof event.data === 'object' && 'type' in event.data) {
      onEvent(event.data as RoomSyncEvent);
    }
  };

  return {
    publish(ev: RoomSyncEvent) {
      try {
        channel.postMessage(ev);
      } catch {
        // Ignore postMessage failures when the channel is already closed or restricted.
      }
    },
    close() {
      try {
        channel.onmessage = null;
        channel.close();
      } catch {
        // Ignore close errors in restricted environments.
      }
    },
  };
}

export function formatTimestamp(sec: number): string {
  const safeSec = Number.isFinite(sec) ? Math.max(0, Math.floor(sec)) : 0;
  const hours = Math.floor(safeSec / 3600);
  const minutes = Math.floor((safeSec % 3600) / 60);
  const seconds = safeSec % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
