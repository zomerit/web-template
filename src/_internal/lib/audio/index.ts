/**
 * Browser audio for voice features: the microphone as 16 kHz PCM16 (`startMicPcm`, or
 * `startAudio` for two-way PCM), clip playback (`playAudio`) and voice-activity detection
 * (`createVad`). Imported as `@internal/lib/audio` — not from `@internal/lib`, so apps that never
 * use audio don't bundle its worklets.
 */
export { AudioStartError, startAudio, type AudioIo, type AudioStartFailure, type StartAudioOptions } from './audio-io'
export { CAPTURE_RATE, FRAME_SAMPLES, PLAYBACK_RATE, floatToInt16, int16ToFloat, rms } from './audio-dsp'
export { startMicPcm } from './mic-pcm'
export { playAudio } from './play-audio'
export { createVad } from './vad'
