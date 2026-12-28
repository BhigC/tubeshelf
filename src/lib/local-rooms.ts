import type { ClassroomRoom } from '@/lib/types';

export const LOCAL_ROOMS_STORAGE_KEY = 'tubeshelf:rooms';
export const LOCAL_MUTATED_SLUGS_KEY = 'tubeshelf:mutated-slugs';

function loadMutatedSlugs(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(LOCAL_MUTATED_SLUGS_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
}

function markSlugMutated(slug: string): void {
  if (typeof window === 'undefined') return;
  try {
    const slugs = loadMutatedSlugs();
    slugs.add(slug);
    window.localStorage.setItem(
      LOCAL_MUTATED_SLUGS_KEY,
      JSON.stringify(Array.from(slugs)),
    );
  } catch {
    // Ignore storage errors cleanly.
  }
}

export function loadLocalRooms(): ClassroomRoom[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(LOCAL_ROOMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is ClassroomRoom =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        typeof (entry as ClassroomRoom).slug === 'string' &&
        typeof (entry as ClassroomRoom).youtubeId === 'string' &&
        Array.isArray((entry as ClassroomRoom).steps) &&
        Array.isArray((entry as ClassroomRoom).items),
    );
  } catch {
    return [];
  }
}

export function saveLocalRoom(room: ClassroomRoom, markMutated = false): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    const existing = loadLocalRooms();
    const filtered = existing.filter(
      (candidate) =>
        candidate.slug !== room.slug && candidate.youtubeId !== room.youtubeId,
    );
    window.localStorage.setItem(
      LOCAL_ROOMS_STORAGE_KEY,
      JSON.stringify([room, ...filtered]),
    );
    if (markMutated) {
      markSlugMutated(room.slug);
    }
  } catch {
    // Ignore storage quota or private-browsing errors cleanly.
  }
}

export function findLocalRoom(slug: string): ClassroomRoom | null {
  return loadLocalRooms().find((room) => room.slug === slug) ?? null;
}

/**
 * Resolves the authoritative room for a slug, preserving local mutations
 * (sponsored swaps, orders, generated rooms) across serverless cold starts.
 */
export function resolveRoomWithLocal(
  serverRoom: ClassroomRoom | null,
  slug: string,
): ClassroomRoom | null {
  const local = findLocalRoom(slug);
  if (!serverRoom) return local;
  if (!local) return serverRoom;

  const mutated = loadMutatedSlugs().has(slug);
  if (mutated) {
    return local;
  }

  if (local.totalOrders > serverRoom.totalOrders) {
    return local;
  }

  return serverRoom;
}

export function mergeRooms(
  serverRooms: ClassroomRoom[],
  localRooms: ClassroomRoom[],
): ClassroomRoom[] {
  const mutatedSlugs = loadMutatedSlugs();
  const localBySlug = new Map(localRooms.map((r) => [r.slug, r]));

  const reconciledServer = serverRooms.map((serverRoom) => {
    const local = localBySlug.get(serverRoom.slug);
    if (!local) return serverRoom;
    if (mutatedSlugs.has(serverRoom.slug) || local.totalOrders > serverRoom.totalOrders) {
      return local;
    }
    return serverRoom;
  });

  const seenSlugs = new Set(reconciledServer.map((room) => room.slug));
  const seenYoutubeIds = new Set(reconciledServer.map((room) => room.youtubeId));

  const localOnly = localRooms.filter(
    (room) => !seenSlugs.has(room.slug) && !seenYoutubeIds.has(room.youtubeId),
  );

  return [...localOnly, ...reconciledServer];
}
