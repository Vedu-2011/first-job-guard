/**
 * The one bridge between the scroll timeline (GSAP) and the 3D clock's frame loop (react-three-fiber).
 * GSAP tweens these numbers; the clock reads them every frame. It is deliberately a single mutable object:
 * React state here would re-render the canvas 60 times a second.
 *  - punch: 0 → 1, the time card is pushed down into the slot
 *  - sweep: 0 → 1, the hands run to the end of Maya's Tuesday shift (11:30)
 *  - turn:  0 → 1, the clock turns from its hero pose to face the result panels
 */
export interface ClockState { punch: number; sweep: number; turn: number }

export const clockState: ClockState = { punch: 0, sweep: 0, turn: 0 };

export function resetClockState(): void {
  clockState.punch = 0;
  clockState.sweep = 0;
  clockState.turn = 0;
}
