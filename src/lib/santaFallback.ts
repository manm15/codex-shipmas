export type Row = {
  kind: "commit" | "pr";
  repo: string;
  label: string; // actual subject or PR title
  utc: string; // ISO timestamp
  ref?: string; // e.g. "#42" if known
};
export type Sheet = {
  target: string; // @login or owner/repo
  rows: Row[]; // every sampled commit, plus available PRs
  score: number;
  tier: "CERTIFIED_NICE" | "MOSTLY_NICE" | "ON_THIN_ICE" | "PURE_COAL";
  demo: boolean;
};
export type Frame = {
  beat: "idle" | "waiting" | "read" | "laugh" | "naughty" | "nice" | "result";
  t: number; // 0..1 within this beat
  seconds: number; // continuous stage time in seconds
  talking: number; // 0..1 mouth opening, 0 when silent
  reducedMotion: boolean;
};
export type Stage = {
  setSheet(sheet: Sheet | null): void;
  render(frame: Frame): void;
  dispose(): void;
};
