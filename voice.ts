// Голосовой чат: WebRTC mesh, сигналинг идёт через sync-канал игры
interface Peer {
  pc: RTCPeerConnection;
  polite: boolean;
  making: boolean;
  ignore: boolean;
  audio: HTMLAudioElement;
  sender: RTCRtpSender | null;
}

type Sig = { d?: RTCSessionDescriptionInit; c?: RTCIceCandidateInit };

export class VoiceChat {
  peers = new Map<string, Peer>();
  stream: MediaStream | null = null;
  track: MediaStreamTrack | null = null;
  enabled = false;
  micOn = false;

  constructor(
    private myId: string,
    private send: (to: string, d: unknown) => void,
  ) {}

  async enable(): Promise<boolean> {
    if (this.enabled) return true;
    try {
      if (!navigator.mediaDevices?.getUserMedia) return false;
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      this.track = this.stream.getAudioTracks()[0];
      this.enabled = true;
      this.micOn = true;
      for (const p of this.peers.values()) void p.sender?.replaceTrack(this.track);
      return true;
    } catch {
      return false;
    }
  }

  setMic(on: boolean) {
    this.micOn = on;
    if (this.track) this.track.enabled = on;
  }

  disable() {
    this.enabled = false;
    this.micOn = false;
    for (const p of this.peers.values()) void p.sender?.replaceTrack(null);
    this.track?.stop();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.track = null;
    this.stream = null;
  }

  private make(id: string): Peer {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] });
    const audio = new Audio();
    audio.autoplay = true;
    const peer: Peer = { pc, polite: this.myId < id, making: false, ignore: false, audio, sender: null };
    const tr = pc.addTransceiver("audio", { direction: "sendrecv" });
    peer.sender = tr.sender;
    if (this.track) void tr.sender.replaceTrack(this.track);
    pc.ontrack = (ev) => {
      audio.srcObject = ev.streams[0] ?? new MediaStream([ev.track]);
      void audio.play().catch(() => {});
    };
    pc.onicecandidate = (ev) => {
      if (ev.candidate) this.send(id, { c: ev.candidate.toJSON() } satisfies Sig);
    };
    pc.onnegotiationneeded = async () => {
      try {
        peer.making = true;
        await pc.setLocalDescription();
        this.send(id, { d: pc.localDescription?.toJSON() } satisfies Sig);
      } catch {
        /* ignore */
      } finally {
        peer.making = false;
      }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") pc.restartIce();
    };
    this.peers.set(id, peer);
    return peer;
  }

  // wanted — те, с кем нужно поддерживать соединение
  sync(wanted: string[]) {
    for (const id of wanted) if (id !== this.myId && !this.peers.has(id)) this.make(id);
    for (const [id, p] of this.peers) {
      if (!wanted.includes(id) && !this.enabled) {
        // оставляем, если пир сам инициировал — удалим только если он исчез из комнаты
      }
      void p;
    }
  }

  prune(existing: string[]) {
    for (const [id, p] of this.peers) {
      if (!existing.includes(id)) {
        p.pc.close();
        p.audio.srcObject = null;
        this.peers.delete(id);
      }
    }
  }

  async onSignal(from: string, data: unknown) {
    const s = data as Sig;
    const peer = this.peers.get(from) ?? this.make(from);
    const pc = peer.pc;
    try {
      if (s.d) {
        const collision = s.d.type === "offer" && (peer.making || pc.signalingState !== "stable");
        peer.ignore = !peer.polite && collision;
        if (peer.ignore) return;
        await pc.setRemoteDescription(s.d);
        if (s.d.type === "offer") {
          await pc.setLocalDescription();
          this.send(from, { d: pc.localDescription?.toJSON() } satisfies Sig);
        }
      } else if (s.c) {
        try {
          await pc.addIceCandidate(s.c);
        } catch (e) {
          if (!peer.ignore) throw e;
        }
      }
    } catch {
      /* ignore */
    }
  }

  setVolume(id: string, v: number) {
    const p = this.peers.get(id);
    if (p) p.audio.volume = Math.max(0, Math.min(1, v));
  }

  destroy() {
    this.disable();
    for (const p of this.peers.values()) {
      p.pc.close();
      p.audio.srcObject = null;
    }
    this.peers.clear();
  }
}
