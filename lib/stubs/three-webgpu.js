// three-globe imports WebGPU only for its optional heatmap accelerator.
export class StorageInstancedBufferAttribute {}
export class WebGPURenderer {
  dispose() {}
  async computeAsync() {}
  async getArrayBufferAsync() { return new ArrayBuffer(0); }
}
