import type { Group } from 'three';

export interface EteruEffect {
  group: Group;
  readonly duration: number;
  update(seconds: number): void;
  setLOD(level: number): void;
  setTransform(scale: number, height: number, rate: number): void;
  dispose(): void;
}
export const presets: Record<string, { duration: number; loop: boolean; short: string }>;
export function createNamedEffect(name: string, options?: Record<string, unknown>): EteruEffect;
