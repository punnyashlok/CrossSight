import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import { ModelStatus, RawDetection, RoadUserCategory } from '@/src/types';

const RELEVANT_COCO_CLASSES: Record<string, RoadUserCategory> = {
  person: 'person',
  bicycle: 'bicycle',
  car: 'car',
  motorcycle: 'motorcycle',
  bus: 'bus',
  truck: 'truck',
};

class CocoDetectionService {
  private model: cocoSsd.ObjectDetection | null = null;
  private status: ModelStatus = 'idle';
  private backendName = 'uninitialized';
  private errorMessage: string | null = null;
  private loadPromise: Promise<boolean> | null = null;
  private listeners = new Set<() => void>();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  public getState(): {
    status: ModelStatus;
    backendName: string;
    errorMessage: string | null;
  } {
    return {
      status: this.status,
      backendName: this.backendName,
      errorMessage: this.errorMessage,
    };
  }

  public async ensureLoaded(): Promise<boolean> {
    if (this.status === 'ready' && this.model) return true;
    if (this.loadPromise) return this.loadPromise;

    this.status = 'loading';
    this.errorMessage = null;
    this.notify();

    this.loadPromise = (async () => {
      try {
        await tf.ready();
        try {
          await tf.setBackend('webgl');
        } catch {
          await tf.setBackend('cpu');
        }
        await tf.ready();
        this.backendName = tf.getBackend() || 'cpu';

        this.model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        this.status = 'ready';
        this.errorMessage = null;
        this.notify();
        return true;
      } catch (err) {
        this.model = null;
        this.status = 'error';
        this.errorMessage =
          err instanceof Error
            ? `COCO-SSD model failed to load: ${err.message}`
            : 'COCO-SSD model failed to load in browser.';
        this.notify();
        return false;
      } finally {
        this.loadPromise = null;
      }
    })();

    return this.loadPromise;
  }

  public async detectFrame(
    source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
    options: {
      confidenceThreshold: number;
      enabledCategories: Record<RoadUserCategory, boolean>;
      timestampMs: number;
    }
  ): Promise<RawDetection[]> {
    if (this.status !== 'ready' || !this.model) {
      throw new Error(
        this.errorMessage || 'Detection model is not loaded. Cannot run inference.'
      );
    }

    const width =
      source instanceof HTMLVideoElement ? source.videoWidth : source.width;
    const height =
      source instanceof HTMLVideoElement ? source.videoHeight : source.height;

    if (!width || !height) return [];

    const predictions = await this.model.detect(source, 25, options.confidenceThreshold);
    const detections: RawDetection[] = [];

    for (const pred of predictions) {
      const mapped = RELEVANT_COCO_CLASSES[pred.class];
      if (!mapped) continue;
      if (!options.enabledCategories[mapped]) continue;
      if (pred.score < options.confidenceThreshold) continue;

      const [bx, by, bw, bh] = pred.bbox;
      const x = Math.max(0, Math.min(1, bx / width));
      const y = Math.max(0, Math.min(1, by / height));
      const w = Math.max(0.01, Math.min(1 - x, bw / width));
      const h = Math.max(0.01, Math.min(1 - y, bh / height));

      detections.push({
        category: mapped,
        rawLabel: pred.class,
        confidence: pred.score,
        bbox: { x, y, width: w, height: h },
        timestampMs: options.timestampMs,
      });
    }

    return detections;
  }
}

export const cocoDetector = new CocoDetectionService();
