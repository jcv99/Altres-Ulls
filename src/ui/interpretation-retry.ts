export const LENIENT_AFTER = 3;
export const OPTIONS_AFTER = 4;

export function interpretationStage(
  clarifyStreak: number,
): { mode: 'strict' | 'lenient'; showOptions: boolean } {
  return {
    mode: clarifyStreak >= LENIENT_AFTER ? 'lenient' : 'strict',
    showOptions: clarifyStreak >= OPTIONS_AFTER,
  };
}
