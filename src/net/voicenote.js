// A voice note's limits, for whoever records or takes one: the microphone (src/client/voice.js), the watch (src/client/wrist.js), and Tell us on both sides of the wire.
export const VOICE_NOTE = {
  maxSeconds: 30,              // a voice note stops itself here
  maxVoice: 900 * 1024,        // the voice note, as a data URL (30 s of Opus is about 120 KB)
  minMs: 1500,                 // a recording shorter than this is a slip of the finger: never offered for sending, and the server refuses it alone
  silent: 0.01,                // the loudest the microphone got, 0 to 1: under this nothing was said
};
// a recording the page may offer for sending: { voice, ms, peak } as voice.js hands it back. A length or a level the browser could not give is not held against it
export const usableVoice = r => !!(r && r.voice && !(r.ms != null && r.ms < VOICE_NOTE.minMs) && !(r.peak != null && r.peak < VOICE_NOTE.silent));
