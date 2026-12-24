/** A real recording from an open dataset, played behind a sample event (API: modules/events/dataset.py). */
export type ClipSource = {
  key: string;
  place: string; // message key clip.places.<place>
  year: number;
  citation: string;
  licence: string;
  url: string;
};

export type ClipMeta = { seconds: number; synthetic: boolean; source?: ClipSource };

export type ClipNote =
  | { kind: "dataset"; source: ClipSource; link?: string }
  | { kind: "synthetic" }
  | { kind: "microphone" }
  | { kind: "recorder"; station: string };

/** Which note goes under the player: where the sound comes from, said plainly. */
export function clipNote(clip: ClipMeta | null, ev: { source: string; station: string }): ClipNote {
  if (clip?.source) {
    const link = clip.source.url.startsWith("https://doi.org/") ? clip.source.url : undefined;
    return link ? { kind: "dataset", source: clip.source, link } : { kind: "dataset", source: clip.source };
  }
  if (clip?.synthetic) return { kind: "synthetic" };
  if (ev.source === "microphone") return { kind: "microphone" };
  return { kind: "recorder", station: ev.station };
}
