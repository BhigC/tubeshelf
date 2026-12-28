'use client';

import { useEffect, useRef, useState } from 'react';
import type {
  IAgoraRTCClient,
  IAgoraRTCRemoteUser,
  ICameraVideoTrack,
  IMicrophoneAudioTrack,
} from 'agora-rtc-sdk-ng';
import {
  Camera,
  CameraOff,
  Hand,
  Mic,
  MicOff,
  Radio,
  Send,
  Video,
} from 'lucide-react';
import {
  createRoomSyncChannel,
  formatTimestamp,
  getRtcMode,
  type RoomSyncChannel,
  type RoomSyncEvent,
  type RtcMode,
} from '@/lib/agora';
import type { ChatMessage } from '@/lib/types';

export interface AgoraStageProps {
  roomSlug: string;
  creatorName: string;
  activeLearners: number;
  currentSec: number;
  onSyncSeek?: (sec: number) => void;
  syncEventTrigger?: RoomSyncEvent | null;
}

function createInitialMessages(creatorName: string): ChatMessage[] {
  return [
    {
      id: 'welcome-creator',
      sender: creatorName,
      role: 'creator',
      text: 'Welcome in! Ask a question anytime as we move through each step together.',
      timestampSec: 0,
      createdAt: '2026-12-27T00:00:00.000Z',
    },
    {
      id: 'welcome-learner',
      sender: 'Sam',
      role: 'learner',
      text: 'Excited to follow along live — having the tools linked to each moment helps a lot.',
      timestampSec: 36,
      createdAt: '2026-12-27T00:01:00.000Z',
    },
  ];
}

function RemoteVideoTile({ user }: { user: IAgoraRTCRemoteUser }) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !user.videoTrack) return;
    user.videoTrack.play(el);
    return () => {
      user.videoTrack?.stop();
    };
  }, [user, user.videoTrack]);

  return (
    <div className="relative aspect-video overflow-hidden rounded-xl bg-[#121212]">
      {user.videoTrack ? (
        <div ref={containerRef} className="h-full w-full" />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-[var(--text-muted)]">
          <CameraOff className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs">Audio only</span>
        </div>
      )}
      <span className="absolute bottom-2 left-2 rounded-md bg-[#181818]/80 px-2 py-0.5 text-xs text-[var(--text-primary)]">
        Learner {String(user.uid).slice(0, 6)}
      </span>
    </div>
  );
}

export function AgoraStage({
  roomSlug,
  creatorName,
  activeLearners,
  currentSec,
  onSyncSeek,
  syncEventTrigger,
}: AgoraStageProps) {
  const [rtcMode, setRtcMode] = useState<RtcMode>('local-preview');
  const [activeEngine, setActiveEngine] = useState<RtcMode>('local-preview');
  const [isJoined, setIsJoined] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [hasAudioTrack, setHasAudioTrack] = useState(false);
  const [hasVideoTrack, setHasVideoTrack] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [remoteRaisedBy, setRemoteRaisedBy] = useState<string[]>([]);
  const [participantName, setParticipantName] = useState<string>('Learner');

  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem('tubeshelf:participant-name');
      if (stored) {
        setParticipantName(stored);
      } else {
        const generated = `Learner #${Math.floor(100 + Math.random() * 900)}`;
        window.sessionStorage.setItem('tubeshelf:participant-name', generated);
        setParticipantName(generated);
      }
    } catch {
      setParticipantName(`Learner #${Math.floor(100 + Math.random() * 900)}`);
    }
  }, []);
  const [remoteUsers, setRemoteUsers] = useState<IAgoraRTCRemoteUser[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    createInitialMessages(creatorName),
  );
  const [draft, setDraft] = useState('');

  const syncChannelRef = useRef<RoomSyncChannel | null>(null);
  const onSyncSeekRef = useRef(onSyncSeek);
  const lastTriggerRef = useRef<RoomSyncEvent | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const agoraLocalContainerRef = useRef<HTMLDivElement | null>(null);
  const agoraClientRef = useRef<IAgoraRTCClient | null>(null);
  const agoraMicTrackRef = useRef<IMicrophoneAudioTrack | null>(null);
  const agoraCamTrackRef = useRef<ICameraVideoTrack | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onSyncSeekRef.current = onSyncSeek;
  }, [onSyncSeek]);

  useEffect(() => {
    const detected = getRtcMode();
    setRtcMode(detected);
    setActiveEngine(detected);
  }, []);

  useEffect(() => {
    setMessages(createInitialMessages(creatorName));
  }, [roomSlug, creatorName]);

  const appendMessage = (message: ChatMessage) => {
    setMessages((prev) => {
      if (prev.some((existing) => existing.id === message.id)) {
        return prev;
      }
      const last = prev[prev.length - 1];
      if (
        last &&
        last.role === 'system' &&
        message.role === 'system' &&
        last.text === message.text &&
        Math.abs(Date.parse(message.createdAt) - Date.parse(last.createdAt)) < 3000
      ) {
        return prev;
      }
      return [...prev, message];
    });
  };

  useEffect(() => {
    const channel = createRoomSyncChannel(roomSlug, (event) => {
      if (event.type === 'chat') {
        appendMessage(event.message);
        return;
      }
      if (event.type === 'seek') {
        onSyncSeekRef.current?.(event.sec);
        return;
      }
      if (event.type === 'order') {
        appendMessage({
          id: `order-${event.buyerName}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sender: 'Room update',
          role: 'system',
          text: `${event.buyerName} picked up lesson gear (+$${event.creatorShareUsd.toFixed(2)} sent to creator).`,
          timestampSec: 0,
          createdAt: new Date().toISOString(),
        });
        return;
      }
      if (event.type === 'hand-raise') {
        setRemoteRaisedBy((prev) => {
          const without = prev.filter((name) => name !== event.sender);
          return event.raised ? [...without, event.sender] : without;
        });
      }
    });

    const storageKey = `tubeshelf:sync:${roomSlug}`;
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== storageKey || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as { event?: RoomSyncEvent };
        const event = parsed.event;
        if (!event) return;
        if (event.type === 'chat') {
          appendMessage(event.message);
        } else if (event.type === 'order') {
          appendMessage({
            id: `order-${event.buyerName}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'Room update',
            role: 'system',
            text: `${event.buyerName} picked up lesson gear (+$${event.creatorShareUsd.toFixed(2)} sent to creator).`,
            timestampSec: 0,
            createdAt: new Date().toISOString(),
          });
        } else if (event.type === 'hand-raise') {
          setRemoteRaisedBy((prev) => {
            const without = prev.filter((name) => name !== event.sender);
            return event.raised ? [...without, event.sender] : without;
          });
        }
      } catch {
        // Ignore malformed storage sync payloads
      }
    };

    window.addEventListener('storage', handleStorage);

    const eventsUrl = `/api/rooms/${encodeURIComponent(roomSlug)}/events`;
    let active = true;

    const pollServerEvents = async () => {
      try {
        const res = await fetch(eventsUrl, { cache: 'no-store' });
        if (!res.ok || !active) return;
        const data = (await res.json().catch(() => null)) as
          | { messages?: ChatMessage[]; raisedHands?: string[] }
          | null;
        if (!data || !active) return;
        if (Array.isArray(data.messages)) {
          for (const msg of data.messages) {
            appendMessage(msg);
          }
        }
        if (Array.isArray(data.raisedHands)) {
          setRemoteRaisedBy(data.raisedHands);
        }
      } catch {
        // Ignore transient polling errors
      }
    };

    void pollServerEvents();
    const pollTimer = window.setInterval(() => {
      void pollServerEvents();
    }, 2000);

    syncChannelRef.current = {
      publish: (ev: RoomSyncEvent) => {
        channel.publish(ev);
        try {
          window.localStorage.setItem(
            storageKey,
            JSON.stringify({ nonce: Date.now() + Math.random(), event: ev }),
          );
        } catch {
          // Ignore storage quota errors
        }
        if (ev.type === 'chat' || ev.type === 'hand-raise' || ev.type === 'order') {
          void fetch(eventsUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(ev),
          }).catch(() => {});
        }
      },
      close: () => {
        active = false;
        window.clearInterval(pollTimer);
        window.removeEventListener('storage', handleStorage);
        channel.close();
      },
    };
    return () => {
      syncChannelRef.current?.close();
      syncChannelRef.current = null;
    };
  }, [roomSlug]);

  useEffect(() => {
    if (!syncEventTrigger || syncEventTrigger === lastTriggerRef.current) {
      return;
    }
    lastTriggerRef.current = syncEventTrigger;
    syncChannelRef.current?.publish(syncEventTrigger);

    if (syncEventTrigger.type === 'order') {
      appendMessage({
        id: `local-order-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'Room update',
        role: 'system',
        text: `${syncEventTrigger.buyerName} picked up lesson gear (+$${syncEventTrigger.creatorShareUsd.toFixed(2)} sent to creator).`,
        timestampSec: currentSec,
        createdAt: new Date().toISOString(),
      });
    } else if (syncEventTrigger.type === 'chat') {
      appendMessage(syncEventTrigger.message);
    }
  }, [syncEventTrigger, currentSec]);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    localStreamRef.current = localStream;
    const videoEl = localVideoRef.current;
    if (videoEl) {
      videoEl.srcObject = localStream;
    }
  }, [localStream, cameraOff, isJoined, activeEngine]);

  useEffect(() => {
    const container = agoraLocalContainerRef.current;
    const track = agoraCamTrackRef.current;
    if (
      activeEngine === 'agora' &&
      isJoined &&
      !cameraOff &&
      hasVideoTrack &&
      container &&
      track
    ) {
      track.play(container);
    }
  }, [activeEngine, isJoined, cameraOff, hasVideoTrack]);

  const cleanupMedia = async () => {
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        track.stop();
      }
      localStreamRef.current = null;
    }
    setLocalStream(null);

    if (agoraMicTrackRef.current) {
      agoraMicTrackRef.current.stop();
      agoraMicTrackRef.current.close();
      agoraMicTrackRef.current = null;
    }

    if (agoraCamTrackRef.current) {
      agoraCamTrackRef.current.stop();
      agoraCamTrackRef.current.close();
      agoraCamTrackRef.current = null;
    }

    if (agoraClientRef.current) {
      try {
        await agoraClientRef.current.leave();
      } catch {
        // Ignore leave errors during teardown.
      }
      agoraClientRef.current = null;
    }

    setRemoteUsers([]);
    setHasAudioTrack(false);
    setHasVideoTrack(false);
    setIsMuted(false);
    setCameraOff(false);
  };

  useEffect(() => {
    return () => {
      void cleanupMedia();
    };
  }, []);

  const joinLocalPreview = async (fallbackReason?: string) => {
    setActiveEngine('local-preview');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setIsJoined(true);
      setHasAudioTrack(false);
      setHasVideoTrack(false);
      setCameraOff(true);
      setIsMuted(true);
      setStatusNotice(
        fallbackReason ??
          'Camera and mic preview are unavailable in this browser. Chat and Raise Hand still work live.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      setLocalStream(stream);
      setHasAudioTrack(stream.getAudioTracks().length > 0);
      setHasVideoTrack(stream.getVideoTracks().length > 0);
      setIsMuted(false);
      setCameraOff(false);
      setIsJoined(true);
      setStatusNotice(fallbackReason ?? null);
    } catch {
      setLocalStream(null);
      setHasAudioTrack(false);
      setHasVideoTrack(false);
      setIsMuted(true);
      setCameraOff(true);
      setIsJoined(true);
      setStatusNotice(
        fallbackReason ??
          'Camera or microphone permission is turned off. You are in listen-only mode and can still chat or raise your hand.',
      );
    }
  };

  const handleJoinOrLeave = async () => {
    if (isJoined) {
      await cleanupMedia();
      setIsJoined(false);
      setStatusNotice(null);
      setActiveEngine(rtcMode);
      return;
    }

    setIsJoining(true);
    setStatusNotice(null);

    try {
      const mode = getRtcMode();
      setRtcMode(mode);
      const appId = process.env.NEXT_PUBLIC_AGORA_APP_ID?.trim();

      if (mode === 'agora' && appId) {
        try {
          const AgoraRTC = (await import('agora-rtc-sdk-ng')).default;
          const client = AgoraRTC.createClient({ mode: 'rtc', codec: 'vp8' });

          client.on('user-published', async (user, mediaType) => {
            await client.subscribe(user, mediaType);
            if (mediaType === 'audio') {
              user.audioTrack?.play();
            }
            setRemoteUsers((prev) => {
              const filtered = prev.filter((item) => item.uid !== user.uid);
              return [...filtered, user];
            });
          });

          client.on('user-unpublished', (user) => {
            setRemoteUsers((prev) =>
              prev.map((item) => (item.uid === user.uid ? user : item)),
            );
          });

          client.on('user-left', (user) => {
            setRemoteUsers((prev) => prev.filter((item) => item.uid !== user.uid));
          });

          const channelName = `tubeshelf-${roomSlug}`.slice(0, 64);
          let token: string | null = null;
          let uid: number | null = null;

          const tokenRes = await fetch('/api/agora/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ channelName }),
          });
          if (tokenRes.ok) {
            const tokenPayload = (await tokenRes.json().catch(() => null)) as
              | { token?: string | null; uid?: number | null }
              | null;
            token = tokenPayload?.token ?? null;
            uid = typeof tokenPayload?.uid === 'number' ? tokenPayload.uid : null;
          }

          await client.join(appId, channelName, token, uid);
          agoraClientRef.current = client;
          setActiveEngine('agora');

          try {
            const [micTrack, camTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
            agoraMicTrackRef.current = micTrack;
            agoraCamTrackRef.current = camTrack;
            await client.publish([micTrack, camTrack]);
            setHasAudioTrack(true);
            setHasVideoTrack(true);
            setIsMuted(false);
            setCameraOff(false);
          } catch {
            setHasAudioTrack(false);
            setHasVideoTrack(false);
            setIsMuted(true);
            setCameraOff(true);
            setStatusNotice(
              'Connected to Agora live audio/video room with your camera and mic off. You can still listen, chat, and raise your hand.',
            );
          }

          setIsJoined(true);
          return;
        } catch {
          await cleanupMedia();
          await joinLocalPreview(
            'Live Agora connection could not start, so we switched to local voice & video preview.',
          );
          return;
        }
      }

      await joinLocalPreview();
    } finally {
      setIsJoining(false);
    }
  };

  const handleToggleMute = async () => {
    if (!isJoined || !hasAudioTrack) return;
    const nextMuted = !isMuted;

    if (activeEngine === 'agora' && agoraMicTrackRef.current) {
      await agoraMicTrackRef.current.setEnabled(!nextMuted);
    } else if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        track.enabled = !nextMuted;
      }
    }

    setIsMuted(nextMuted);
  };

  const handleToggleCamera = async () => {
    if (!isJoined || !hasVideoTrack) return;
    const nextOff = !cameraOff;

    if (activeEngine === 'agora' && agoraCamTrackRef.current) {
      await agoraCamTrackRef.current.setEnabled(!nextOff);
    } else if (localStreamRef.current) {
      for (const track of localStreamRef.current.getVideoTracks()) {
        track.enabled = !nextOff;
      }
    }

    setCameraOff(nextOff);
  };

  const handleToggleHand = () => {
    const nextRaised = !handRaised;
    setHandRaised(nextRaised);
    syncChannelRef.current?.publish({
      type: 'hand-raise',
      sender: participantName,
      raised: nextRaised,
    });
  };

  const handleSendChat = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) return;

    const message: ChatMessage = {
      id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      sender: participantName,
      role: 'learner',
      text,
      timestampSec: Math.max(0, Math.floor(currentSec)),
      createdAt: new Date().toISOString(),
    };

    appendMessage(message);
    syncChannelRef.current?.publish({ type: 'chat', message });
    setDraft('');
  };

  const isAgoraLive = activeEngine === 'agora' && isJoined;
  const displayedLearners = isJoined ? activeLearners + 1 : activeLearners;
  const remoteRaisedLabels = remoteRaisedBy.filter((name) => name !== participantName);

  return (
    <section
      aria-label="Watch Together room"
      className="overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-paper)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <Video className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            Watch Together
          </h2>
          <span className="text-sm text-[var(--text-muted)]">
            <span className="tabular-nums">{displayedLearners}</span> here
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            isAgoraLive
              ? 'bg-[rgba(116,189,151,0.14)] text-[var(--success)]'
              : 'bg-[rgba(126,179,193,0.14)] text-[var(--primary)]'
          }`}
        >
          <Radio className="h-3.5 w-3.5" aria-hidden="true" />
          {isAgoraLive ? 'Agora RTC Live' : 'Voice & Video Ready'}
        </span>
      </div>

      <div className="border-t border-[var(--border-main)] bg-[#141414] p-4">
        <div
          className={`grid gap-3 ${
            remoteUsers.length > 0 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          <div className="relative aspect-video overflow-hidden rounded-xl bg-[#1c1c1c]">
            {isJoined && hasVideoTrack && !cameraOff ? (
              activeEngine === 'agora' ? (
                <div ref={agoraLocalContainerRef} className="h-full w-full" />
              ) : (
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
              )
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-4 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--bg-light)] text-[var(--text-muted)]">
                  {isJoined ? (
                    <CameraOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Camera className="h-5 w-5 text-[var(--primary)]" aria-hidden="true" />
                  )}
                </div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  {isJoined ? 'Camera off (listen & chat ready)' : 'Ready to join the room'}
                </p>
                <p className="max-w-xs text-xs text-[var(--text-muted)]">
                  {isJoined
                    ? 'You can still ask questions and follow along with everyone.'
                    : 'Turn on your mic and camera to study alongside other learners.'}
                </p>
              </div>
            )}

            <div className="absolute bottom-2.5 left-2.5 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-[#181818]/85 px-2 py-0.5 text-xs font-medium text-[var(--text-primary)]">
                {isJoined && (isMuted || !hasAudioTrack) && (
                  <MicOff className="h-3 w-3 text-[var(--error)]" aria-hidden="true" />
                )}
                <span>You</span>
              </span>
              {handRaised && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--secondary)] px-2 py-0.5 text-xs font-medium text-[var(--secondary-contrast)]">
                  <Hand className="h-3 w-3" aria-hidden="true" />
                  Hand raised
                </span>
              )}
            </div>
          </div>

          {remoteUsers.map((user) => (
            <RemoteVideoTile key={String(user.uid)} user={user} />
          ))}
        </div>

        {statusNotice && (
          <p className="mt-3 rounded-lg bg-[var(--bg-light)] px-3 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {statusNotice}
          </p>
        )}

        {remoteRaisedLabels.length > 0 && (
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--secondary)]">
            <Hand className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {remoteRaisedLabels.join(', ')} raised a hand
            </span>
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-main)] px-4 py-3">
        <button
          type="button"
          onClick={() => void handleJoinOrLeave()}
          disabled={isJoining}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors disabled:opacity-60 ${
            isJoined
              ? 'bg-[rgba(219,128,144,0.16)] text-[var(--error)] hover:bg-[rgba(219,128,144,0.24)]'
              : 'bg-[var(--primary)] text-[var(--primary-contrast)] hover:bg-[var(--primary-light)]'
          }`}
        >
          <Video className="h-4 w-4" aria-hidden="true" />
          <span>{isJoining ? 'Joining...' : isJoined ? 'Leave' : 'Join Mic & Cam'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleToggleMute()}
          disabled={!isJoined || !hasAudioTrack}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-light)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[#303030] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isMuted || !hasAudioTrack ? (
            <MicOff className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          ) : (
            <Mic className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          )}
          <span>{isMuted ? 'Unmute' : 'Mute'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleToggleCamera()}
          disabled={!isJoined || !hasVideoTrack}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-light)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[#303030] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {cameraOff || !hasVideoTrack ? (
            <CameraOff className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
          ) : (
            <Camera className="h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
          )}
          <span>{cameraOff ? 'Camera On' : 'Camera Off'}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleHand}
          aria-pressed={handRaised}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            handRaised
              ? 'bg-[var(--secondary)] text-[var(--secondary-contrast)] hover:bg-[var(--secondary-light)]'
              : 'bg-[var(--bg-light)] text-[var(--text-primary)] hover:bg-[#303030]'
          }`}
        >
          <Hand className="h-4 w-4" aria-hidden="true" />
          <span>{handRaised ? 'Lower Hand' : 'Raise Hand'}</span>
        </button>
      </div>

      <div className="border-t border-[var(--border-main)]">
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
          <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
            Live Q&amp;A
          </h3>
          <span className="text-xs text-[var(--text-muted)]">
            Synced across open room tabs
          </span>
        </div>

        <div
          ref={chatScrollRef}
          className="max-h-56 space-y-2 overflow-y-auto px-4 pb-3"
          aria-live="polite"
        >
          {messages.map((message) => (
            <div
              key={message.id}
              className={`rounded-xl px-3 py-2 text-sm ${
                message.role === 'system'
                  ? 'bg-[rgba(116,189,151,0.1)] text-[var(--success)]'
                  : message.role === 'creator'
                    ? 'bg-[rgba(126,179,193,0.1)] text-[var(--text-primary)]'
                    : 'bg-[var(--bg-light)] text-[var(--text-primary)]'
              }`}
            >
              <div className="mb-0.5 flex items-center justify-between gap-2 text-xs">
                <span
                  className={`font-medium ${
                    message.role === 'system'
                      ? 'text-[var(--success)]'
                      : message.role === 'creator'
                        ? 'text-[var(--primary)]'
                        : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {message.sender}
                  {message.role === 'creator' ? ' (Host)' : ''}
                </span>
                {message.role !== 'system' && (
                  <span className="font-mono tabular-nums text-[var(--text-muted)]">
                    {formatTimestamp(message.timestampSec)}
                  </span>
                )}
              </div>
              <p className="leading-relaxed text-[var(--text-secondary)]">
                {message.text}
              </p>
            </div>
          ))}
        </div>

        <form
          onSubmit={handleSendChat}
          className="flex items-center gap-2 border-t border-[var(--border-main)] px-4 py-3"
        >
          <input
            type="text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask a question or share a tip..."
            aria-label="Send a live Q&A message"
            className="min-w-0 flex-1 rounded-lg border border-[var(--border-main)] bg-[#181818] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors focus:border-[var(--primary)] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--primary)] px-3.5 py-2 text-sm font-semibold text-[var(--primary-contrast)] transition-colors hover:bg-[var(--primary-light)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </section>
  );
}
