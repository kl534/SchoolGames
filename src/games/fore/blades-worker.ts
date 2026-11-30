/**
 * The blades worker: lays out the close grass blades for a spot (`bladeLayout`) off the main
 * thread, so a new lie never stalls the camera move. Asked by `createBlades` in `grass.ts`.
 */
import { bladeLayout } from './blade-layout';
import { HOLES } from './course';

export interface BladeRequest {
  key: string;
  hole: number;
  at: { x: number; z: number };
  count: number;
  seed: number;
  a: [number, number, number];
  b: [number, number, number];
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<BladeRequest>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
};

scope.onmessage = (e) => {
  const r = e.data;
  const out = bladeLayout(HOLES[r.hole], r.at, r.count, r.seed, r.a, r.b);
  scope.postMessage({ key: r.key, ...out }, [out.matrices.buffer, out.colours.buffer]);
};
