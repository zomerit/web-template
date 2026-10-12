// The AudioWorklet global scope is not in `lib.dom`. Just enough of it for the two processors.
declare const sampleRate: number

declare class AudioWorkletProcessor {
  readonly port: MessagePort
  constructor(options?: unknown)
  process(inputs: Float32Array[][], outputs: Float32Array[][], parameters: Record<string, Float32Array>): boolean
}

declare function registerProcessor(name: string, processor: new (options?: unknown) => AudioWorkletProcessor): void
