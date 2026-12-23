export interface Rendition {
  name: string;
  size: number;
  videoKbps: number;
  audioKbps: number;
  width: number;
  height: number;
  filter: string;
}
export const LADDER: { name: string; size: number; videoKbps: number; audioKbps: number }[];
export function pickRenditions(width: number, height: number): Rendition[];
