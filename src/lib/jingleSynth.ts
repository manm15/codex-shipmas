import { ringBell } from "./santaAudio";

export const JINGLE_LINE_SECONDS = 3.68;

const melody: readonly (readonly [note: number, beats: number])[][] = [
  [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2]],
  [[76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4]],
  [[77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 1]],
  [[79, 1], [79, 1], [77, 1], [74, 1], [72, 4]],
];

const accompaniment = [
  [48, 55, 48, 55],
  [48, 55, 48, 55],
  [53, 60, 48, 55],
  [55, 59, 48, 55],
];

function frequency(note: number) {
  return 440 * 2 ** ((note - 69) / 12);
}

export function playJingle(
  context: AudioContext,
  output: AudioNode,
  delay = 0,
) {
  const channel = context.createGain();
  channel.connect(output);
  const beatLength = JINGLE_LINE_SECONDS / 8;
  const start = context.currentTime + delay;
  const oscillators: OscillatorNode[] = [];

  function bell(at: number, pitch: number, length: number, gain: number) {
    oscillators.push(...ringBell(context, channel, at, pitch, length, gain));
  }

  melody.forEach((line, lineIndex) => {
    const lineStart = start + lineIndex * JINGLE_LINE_SECONDS;
    let noteStart = lineStart;
    for (const [note, beats] of line) {
      bell(noteStart, frequency(note), Math.min(0.9, beats * beatLength), 0.105);
      noteStart += beats * beatLength;
    }

    accompaniment[lineIndex].forEach((note, index) => {
      const beatStart = lineStart + index * beatLength * 2;
      bell(beatStart, frequency(note), 0.57, 0.047);
      bell(beatStart + beatLength * 0.5, 1430 + index * 93, 0.14, 0.017);
      bell(beatStart + beatLength * 1.5, 1250 + index * 81, 0.12, 0.012);
    });
  });

  return () => {
    channel.disconnect();
    oscillators.forEach((oscillator) => oscillator.stop());
  };
}
