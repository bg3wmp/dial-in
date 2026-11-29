// Get audio from "anywhere": record what a browser tab is playing (YouTube,
// Spotify web player, Apple Music web, SoundCloud...) or what the microphone
// hears. Audio stays in memory on this device and is never uploaded or saved.

export const captureSupport = () => ({
  tab: !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !/iPhone|iPad|iPod/.test(navigator.userAgent),
  mic: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
});

/** Asks the browser to share a tab's audio. Chrome/Edge on a computer: tick "Share tab audio". */
export async function getTabAudioStream() {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true, // required by browsers; we ignore and stop the video track
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    preferCurrentTab: false,
    selfBrowserSurface: 'exclude',
    systemAudio: 'include',
  });
  stream.getVideoTracks().forEach((t) => t.stop());
  if (!stream.getAudioTracks().length) {
    throw new Error('No audio was shared. Pick a browser TAB and make sure "Share tab audio" is switched on.');
  }
  return stream;
}

/** Microphone with all voice processing off, so the guitar is heard as it is. */
export async function getMicStream() {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } },
  });
  const settings = stream.getAudioTracks()[0]?.getSettings?.() || {};
  const processingOn = settings.echoCancellation || settings.noiseSuppression || settings.autoGainControl;
  return { stream, processingOn: !!processingOn };
}

/**
 * Records a stream for up to maxSeconds. Returns a controller:
 *   { stop(): Promise<AudioBuffer>, level(): number (0..1), elapsed(): seconds, cancel() }
 */
export async function recordStream(stream, { maxSeconds = 45, onAutoStop } = {}) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  await ctx.audioWorklet.addModule(new URL('../audio/recorder-worklet.js', import.meta.url));
  const src = ctx.createMediaStreamSource(stream);
  const node = new AudioWorkletNode(ctx, 'dialin-recorder', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' });
  // Route through a silent gain to the output so every browser keeps the node running.
  const mute = ctx.createGain();
  mute.gain.value = 0;
  node.connect(mute).connect(ctx.destination);
  const left = [];
  const right = [];
  let count = 0;
  let peak = 0;
  const limit = maxSeconds * ctx.sampleRate;
  let finished = false;
  let resolveStop;
  const stopped = new Promise((r) => (resolveStop = r));

  node.port.onmessage = (e) => {
    if (finished) return;
    const [l, r] = e.data;
    left.push(l);
    right.push(r);
    count += l.length;
    let p = 0;
    for (let i = 0; i < l.length; i++) p = Math.max(p, Math.abs(l[i]), Math.abs(r[i]));
    peak = Math.max(p, peak * 0.9);
    if (count >= limit) {
      finish().then((buf) => onAutoStop && onAutoStop(buf));
    }
  };
  src.connect(node);

  async function finish() {
    if (finished) return stopped;
    finished = true;
    src.disconnect();
    node.port.onmessage = null;
    const buf = ctx.createBuffer(2, Math.max(count, 1), ctx.sampleRate);
    const L = buf.getChannelData(0);
    const R = buf.getChannelData(1);
    let o = 0;
    for (let i = 0; i < left.length; i++) {
      L.set(left[i], o);
      R.set(right[i], o);
      o += left[i].length;
    }
    stream.getTracks().forEach((t) => t.stop());
    await ctx.close();
    resolveStop(buf);
    return buf;
  }

  return {
    stop: finish,
    level: () => peak,
    elapsed: () => count / ctx.sampleRate,
    cancel: () => {
      finished = true;
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
    },
  };
}
