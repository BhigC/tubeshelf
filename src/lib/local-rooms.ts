import type { ClassroomRoom } from '@/lib/types';

export const LOCAL_ROOMS_STORAGE_KEY = 'tubeshelf:rooms';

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

export function saveLocalRoom(room: ClassroomRoom): void {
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
  } catch {
    // Ignore storage quota or private-browsing errors cleanly.
  }
}

export function findLocalRoom(slug: string): ClassroomRoom | null {
  return loadLocalRooms().find((room) => room.slug === slug) ?? null;
}

export function mergeRooms(
  serverRooms: ClassroomRoom[],
  localRooms: ClassroomRoom[],
): ClassroomRoom[] {
  const seenSlugs = new Set(serverRooms.map((room) => room.slug));
  const seenYoutubeIds = new Set(serverRooms.map((room) => room.youtubeId));

  const localOnly = localRooms.filter(
    (room) => !seenSlugs.has(room.slug) && !seenYoutubeIds.has(room.youtubeId),
  );

  return [...localOnly, ...serverRooms];
}
