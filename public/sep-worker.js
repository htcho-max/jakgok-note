// 작곡 노트 — 소리 나누기 워커
// Meta HTDemucs(MIT) → demucs-web(MIT, timcsy) ONNX를 onnxruntime-web(MIT)로 실행. WebGPU 우선, 안 되면 WASM.
// 모델(약 172MB)은 처음 한 번 Hugging Face에서 받아 Cache API에 저장해요.
import { DemucsProcessor } from './vendor/demucs-web/processor.js';

const ORT_VER = '1.31.1';
let ORT_BASE = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VER}/dist/`;
let MODEL_URL = 'https://huggingface.co/timcsy/demucs-web-onnx/resolve/main/htdemucs_embedded.onnx';
const CACHE = 'jakgok-models-v1';
const SR = 44100, OUT_SR = 22050;
const CHUNK = 30 * SR, MARGIN = 1 * SR;   // 30초씩, 앞뒤 1초 겹쳐 메모리를 줄임

let ort = null, proc = null, ep = '';
const post = (type, data = {}) => self.postMessage({ type, ...data });

async function getModel() {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(MODEL_URL);
  if (hit) { post('stage', { stage: 'model', text: '저장된 AI 모델 여는 중' }); return await hit.arrayBuffer(); }
  post('stage', { stage: 'download', text: 'AI 모델 받는 중 (처음 한 번, 약 172MB)' });
  const r = await fetch(MODEL_URL);
  if (!r.ok) throw new Error('model-http-' + r.status);
  const total = +r.headers.get('content-length') || 172_000_000;
  const reader = r.body.getReader(); const chunks = []; let got = 0, last = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length;
    if (got - last > 1_500_000) { last = got; post('progress', { stage: 'download', p: Math.min(0.999, got / total), got, total }); } }
  const blob = new Blob(chunks);
  try { await cache.put(MODEL_URL, new Response(blob, { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) { post('warn', { text: '기기 저장 공간이 부족해 모델을 저장하지 못했어요. 다음에 다시 받아요' }); }
  return await blob.arrayBuffer();
}

async function ensure() {
  if (proc) return;
  if (!ort) {
    ort = await import(ORT_BASE + 'ort.webgpu.min.mjs');
    ort.env.wasm.wasmPaths = ORT_BASE;
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
  }
  const buf = await getModel();
  post('stage', { stage: 'init', text: 'AI 모델 준비 중' });
  let gpu = false;
  try { gpu = !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (e) {}
  const tryCreate = async (eps) => { const p = new DemucsProcessor({ ort, sessionOptions: { executionProviders: eps } }); await p.loadModel(buf); return p; };
  if (gpu) { try { proc = await tryCreate(['webgpu']); ep = 'webgpu'; } catch (e) { post('warn', { text: 'GPU로 열지 못해 CPU로 바꿔요 (많이 느려요)' }); } }
  if (!proc) { proc = await tryCreate(['wasm']); ep = 'wasm'; }
  post('ready', { ep });
}

// 44.1kHz 스테레오 → 네 줄기(드럼·베이스·그 밖·보컬)를 22.05kHz 모노로
async function separate(left, right) {
  const N = left.length, M = Math.floor(N / 2);
  const outs = { drums: new Float32Array(M), bass: new Float32Array(M), other: new Float32Array(M), vocals: new Float32Array(M) };
  const nChunks = Math.ceil(N / CHUNK);
  for (let c = 0; c < nChunks; c++) {
    const s = c * CHUNK, e = Math.min(N, s + CHUNK);
    const a = Math.max(0, s - MARGIN), b = Math.min(N, e + MARGIN);
    proc.onProgress = ({ progress }) => post('progress', { stage: 'separate', p: (c + progress) / nChunks });
    const res = await proc.separate(left.subarray(a, b), right.subarray(a, b));
    for (const k of Object.keys(outs)) {
      const L = res[k].left, R = res[k].right, o = outs[k];
      for (let i = s - (s % 2); i < e; i += 2) { const j = i - a; const v = (L[j] + R[j] + (L[j + 1] || 0) + (R[j + 1] || 0)) * 0.25; o[i >> 1] = v; }
    }
  }
  return outs;
}

self.onmessage = async (ev) => {
  const d = ev.data;
  try {
    if (d.type === 'config') { if (d.ortBase) ORT_BASE = d.ortBase; if (d.modelUrl) MODEL_URL = d.modelUrl; return; }
    if (d.type === 'separate') {
      await ensure();
      post('stage', { stage: 'separate', text: ep === 'webgpu' ? '소리 나누는 중 (GPU)' : '소리 나누는 중 (CPU, 오래 걸려요)' });
      const t0 = performance.now();
      const outs = await separate(d.left, d.right);
      self.postMessage({ type: 'done', outs, sr: OUT_SR, ep, ms: performance.now() - t0 }, Object.values(outs).map(x => x.buffer));
      return;
    }
    if (d.type === 'clear') { await caches.delete(CACHE); proc = null; post('cleared'); return; }
    if (d.type === 'status') { const c = await caches.open(CACHE); post('status', { cached: !!(await c.match(MODEL_URL)) }); return; }
  } catch (e) {
    post('error', { message: String(e && e.message || e) });
  }
};
