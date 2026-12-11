/** Minimal AudioBuffer for node unit tests (moment export audio trim). */
globalThis.AudioBuffer = class AudioBuffer {
  constructor({ numberOfChannels, length, sampleRate }) {
    this.numberOfChannels = numberOfChannels
    this.length = length
    this.sampleRate = sampleRate
    this.duration = length / sampleRate
    this._channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length))
  }

  getChannelData(channel) {
    return this._channels[channel]
  }

  copyToChannel(source, channel) {
    this._channels[channel].set(source)
  }
}