import { DemoScenarioId, SimulatedRoadScenario } from './simulatedScenarioEngine';

/**
 * Generates a short playable WebM sample video file in-browser using HTML5 Canvas
 * + MediaRecorder so judges can test or download a local video file without external URLs.
 */
export async function generateSampleWebmClip(
  scenarioId: DemoScenarioId = 'urban_crossing',
  durationMs = 4500
): Promise<Blob> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder is not supported in this browser.');
  }

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : MediaRecorder.isTypeSupported('video/webm')
    ? 'video/webm'
    : '';

  if (!mimeType) {
    throw new Error('WebM recording codec is unavailable in this browser.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const sim = new SimulatedRoadScenario();
  sim.setScenario(scenarioId);

  const stream = canvas.captureStream(20);
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: BlobPart[] = [];

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  return new Promise<Blob>((resolve, reject) => {
    recorder.onerror = () => reject(new Error('Failed to record sample clip.'));
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      resolve(new Blob(chunks, { type: mimeType }));
    };

    recorder.start(250);
    const start = performance.now();
    const tick = () => {
      const elapsed = performance.now() - start;
      const { actors } = sim.step(0.05);
      sim.drawScene(ctx, canvas.width, canvas.height, actors);

      if (elapsed < durationMs) {
        window.setTimeout(tick, 50);
      } else {
        recorder.stop();
      }
    };
    tick();
  });
}
