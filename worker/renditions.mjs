// Escada de qualidades HLS. Nunca aumenta a resolução do vídeo original.
export const LADDER = [
  { name: "360p", size: 360, videoKbps: 800, audioKbps: 96 },
  { name: "480p", size: 480, videoKbps: 1400, audioKbps: 128 },
  { name: "720p", size: 720, videoKbps: 2800, audioKbps: 128 },
  { name: "1080p", size: 1080, videoKbps: 5000, audioKbps: 160 },
];

const even = (n) => Math.max(2, Math.round(n / 2) * 2);

/**
 * Escolhe as qualidades possíveis a partir do tamanho do original.
 * A referência é o menor lado (um vídeo vertical 1080x1920 é "1080p").
 */
export function pickRenditions(width, height) {
  const shortSide = Math.min(width, height);
  const landscape = width >= height;
  const chosen = LADDER.filter((r) => r.size <= shortSide);
  const list = chosen.length
    ? chosen
    : [{ name: `${even(shortSide)}p`, size: even(shortSide), videoKbps: 500, audioKbps: 96 }];
  return list.map((r) => {
    const scale = r.size / shortSide;
    return {
      ...r,
      width: landscape ? even(width * scale) : r.size,
      height: landscape ? r.size : even(height * scale),
      filter: landscape ? `scale=-2:${r.size}` : `scale=${r.size}:-2`,
    };
  });
}
