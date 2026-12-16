import { useEffect, useEffectEvent, useState } from 'react'
import type { Room } from 'livekit-client'
import { CHAT_KEPT, CHAT_MAX_CHARS, CHAT_TOPIC, HAND_ATTRIBUTE, encodeChat, parseChat, roomEvents, tilesOf, type ChatMessage, type LiveTile } from './liveSnapshot'
import type { MediaChoice } from './useMediaPreview'

export type LiveStatus = 'connecting' | 'connected' | 'reconnecting' | 'ended' | 'failed'
export type DeviceKind = 'audioinput' | 'videoinput' | 'audiooutput'
export type LiveToken = { url: string; token: string }

export type LiveControls = {
  setMic: (on: boolean) => Promise<void>
  setCamera: (on: boolean) => Promise<void>
  setScreen: (on: boolean) => Promise<void>
  setHand: (on: boolean) => Promise<void>
  useDevice: (kind: DeviceKind, id: string) => Promise<void>
  leave: () => Promise<void>
  sendChat: (text: string) => Promise<void>
}

type Live = { status: LiveStatus; tiles: LiveTile[]; controls: LiveControls | null; chat: ChatMessage[] }

const IDLE: Live = { status: 'connecting', tiles: [], controls: null, chat: [] }

function withMessage(previous: Live, message: ChatMessage): Live {
  return { ...previous, chat: [...previous.chat, message].slice(-CHAT_KEPT) }
}

function controlsOf(room: Room, remember: (message: ChatMessage) => void): LiveControls {
  const local = room.localParticipant
  return {
    setMic: async (on) => void (await local.setMicrophoneEnabled(on)),
    setCamera: async (on) => void (await local.setCameraEnabled(on)),
    setScreen: async (on) => void (await local.setScreenShareEnabled(on)),
    setHand: (on) => local.setAttributes({ [HAND_ATTRIBUTE]: on ? '1' : '' }),
    useDevice: async (kind, id) => void (await room.switchActiveDevice(kind, id)),
    leave: () => room.disconnect(),
    sendChat: async (text) => {
      const message: ChatMessage = { id: crypto.randomUUID(), name: local.name || local.identity, text: text.slice(0, CHAT_MAX_CHARS), at: Date.now(), mine: true }
      await local.publishData(encodeChat(message), { reliable: true, topic: CHAT_TOPIC })
      remember(message)
    },
  }
}

export function useLiveRoom(enabled: boolean, fetchToken: () => Promise<LiveToken>, choice: MediaChoice): Live {
  const [live, setLive] = useState<Live>(IDLE)
  const connect = useEffectEvent(fetchToken)
  const chosen = useEffectEvent(() => choice)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    let current: Room | null = null
    const run = async () => {
      const lk = await import('livekit-client')
      const start = chosen()
      const { url, token } = await connect()
      if (cancelled) return
      const room = new lk.Room({
        adaptiveStream: true,
        dynacast: true,
        audioCaptureDefaults: { deviceId: start.micId || undefined, echoCancellation: true, noiseSuppression: true },
        videoCaptureDefaults: { deviceId: start.camId || undefined, resolution: lk.VideoPresets.h720.resolution },
        publishDefaults: { simulcast: true },
      })
      current = room
      const controls = controlsOf(room, (message) => setLive((previous) => withMessage(previous, message)))
      room.on(lk.RoomEvent.DataReceived, (payload, participant, _kind, topic) => {
        const message = topic === CHAT_TOPIC && participant ? parseChat(payload, participant.name || participant.identity) : null
        if (message) setLive((previous) => withMessage(previous, message))
      })
      const refresh = () => setLive((previous) => ({ ...previous, tiles: tilesOf(lk, room) }))
      roomEvents(lk).forEach((event) => room.on(event, refresh))
      room.on(lk.RoomEvent.ConnectionStateChanged, (state) => {
        if (state === lk.ConnectionState.Reconnecting) setLive((previous) => ({ ...previous, status: 'reconnecting' }))
        if (state === lk.ConnectionState.Connected) setLive((previous) => ({ ...previous, status: 'connected' }))
      })
      room.on(lk.RoomEvent.Disconnected, () => setLive((previous) => ({ ...previous, status: 'ended', controls: null })))
      await room.connect(url, token)
      if (start.speakerId) await room.switchActiveDevice('audiooutput', start.speakerId).catch(() => false)
      await room.startAudio().catch(() => undefined)
      await Promise.all([start.micOn ? room.localParticipant.setMicrophoneEnabled(true).catch(() => undefined) : undefined, start.camOn ? room.localParticipant.setCameraEnabled(true).catch(() => undefined) : undefined])
      if (cancelled) return
      setLive((previous) => ({ ...previous, status: 'connected', tiles: tilesOf(lk, room), controls }))
    }
    void run().catch(() => {
      if (!cancelled) setLive((previous) => ({ ...previous, status: 'failed', controls: null }))
    })
    return () => {
      cancelled = true
      void current?.disconnect()
    }
  }, [enabled])

  return live
}
