import type { CarInput } from './physics';
import type { InputBindings } from './types';

export type MobileSteerMode = 'buttons' | 'drag' | 'tilt';

export interface TouchControlState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (right) .. +1 (left)
  ersHeld: boolean;
}

export function computeDragSteer(deltaXPx: number, maxRangePx = 56): number {
  if (!Number.isFinite(deltaXPx) || maxRangePx <= 0 || deltaXPx === 0) return 0;
  // Dragging left (negative dx) -> positive steer (+1), dragging right -> negative steer (-1)
  return Math.max(-1, Math.min(1, -deltaXPx / maxRangePx));
}

export function computeTiltSteer(
  gammaDeg: number | null,
  betaDeg: number | null,
  orientationAngle = 0,
  deadzoneDeg = 3.5,
  maxTiltDeg = 28
): number {
  let tilt = 0;
  const angle = ((orientationAngle % 360) + 360) % 360;
  if (angle === 90) {
    tilt = betaDeg ?? 0;
  } else if (angle === 270) {
    tilt = -(betaDeg ?? 0);
  } else {
    tilt = gammaDeg ?? 0;
  }
  if (!Number.isFinite(tilt)) return 0;
  const abs = Math.abs(tilt);
  if (abs <= deadzoneDeg) return 0;
  const mag = Math.min(1, (abs - deadzoneDeg) / Math.max(1, maxTiltDeg - deadzoneDeg));
  // Tilting phone left (negative tilt) -> steer left (+1)
  return -Math.sign(tilt) * mag;
}

export interface GamepadPollResult {
  connected: boolean;
  name: string;
  steer: number; // -1 (right) .. +1 (left), matching CarInput convention
  throttle: number; // 0..1
  brake: number; // 0..1
  ersHeld: boolean;
  drsPressed: boolean;
  mfdPressed: boolean;
  boxPressed: boolean;
  cameraPressed: boolean;
  shiftUpPressed: boolean;
  shiftDownPressed: boolean;
}

export function mergeDrivingInputs(params: {
  kbThrottle: number;
  kbBrake: number;
  kbSteer: number;
  kbErsHeld: boolean;
  pad: GamepadPollResult;
  touch: TouchControlState;
  drsRequested: boolean;
  shiftUp: boolean;
  shiftDown: boolean;
}): CarInput {
  const throttle = Math.max(0, Math.min(1, Math.max(params.kbThrottle, params.pad.throttle, params.touch.throttle)));
  const brake = Math.max(0, Math.min(1, Math.max(params.kbBrake, params.pad.brake, params.touch.brake)));

  let steer = params.kbSteer;
  if (Math.abs(params.pad.steer) > Math.abs(steer)) {
    steer = params.pad.steer;
  }
  if (Math.abs(params.touch.steer) > Math.abs(steer)) {
    steer = params.touch.steer;
  }
  steer = Math.max(-1, Math.min(1, steer));

  return {
    throttle,
    brake,
    steer,
    drsRequested: params.drsRequested,
    ersRequested: params.kbErsHeld || params.pad.ersHeld || params.touch.ersHeld,
    shiftUp: params.shiftUp,
    shiftDown: params.shiftDown,
  };
}

export function applyCameraOrbitDelta(
  currentYaw: number,
  currentPitch: number,
  dxPx: number,
  dyPx: number,
  yawSensitivity = 0.0065,
  pitchSensitivity = 0.0045
): { yawOffset: number; pitchOffset: number } {
  const nextYaw = Math.max(-Math.PI, Math.min(Math.PI, currentYaw - dxPx * yawSensitivity));
  const nextPitch = Math.max(-0.35, Math.min(0.85, currentPitch + dyPx * pitchSensitivity));
  return {
    yawOffset: nextYaw,
    pitchOffset: nextPitch,
  };
}

/**
 * Hor+ aspect-aware vertical FOV solver: keeps desktop/landscape vertical FOV unchanged,
 * while widening vertical FOV on portrait mobile screens so horizontal track/car framing matches PC.
 */
export function computeAspectAwareFov(
  baseVerticalFovDeg: number,
  aspect: number,
  minHorizontalFovDeg = 66,
  maxVerticalFovDeg = 96
): number {
  if (!Number.isFinite(aspect) || aspect <= 0 || aspect >= 1.1) {
    return baseVerticalFovDeg;
  }
  const safeAspect = Math.max(0.36, aspect);
  const halfHorizRad = ((minHorizontalFovDeg * Math.PI) / 180) * 0.5;
  const requiredVerticalRad = 2 * Math.atan(Math.tan(halfHorizRad) / safeAspect);
  const requiredVerticalDeg = (requiredVerticalRad * 180) / Math.PI;
  return Math.min(maxVerticalFovDeg, Math.max(baseVerticalFovDeg, requiredVerticalDeg));
}

/**
 * Pulls showcase/chase/podium camera back slightly on narrow portrait screens so full car width and adjacent rivals stay in view.
 */
export function computeAspectDistanceMultiplier(aspect: number, maxScale = 1.4): number {
  if (!Number.isFinite(aspect) || aspect <= 0 || aspect >= 1.1) {
    return 1;
  }
  const t = Math.max(0, Math.min(1, (1.1 - aspect) / (1.1 - 0.42)));
  return 1 + t * (maxScale - 1);
}

export function applyAxisDeadzone(raw: number, deadzone = 0.08): number {
  if (!Number.isFinite(raw)) return 0;
  const clamped = Math.max(-1, Math.min(1, raw));
  const abs = Math.abs(clamped);
  if (abs <= deadzone) return 0;
  const scaled = (abs - deadzone) / (1 - deadzone);
  return Math.sign(clamped) * scaled;
}

export function formatKeyLabel(code: string): string {
  if (!code) return 'Unbound';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'Space') return 'Space';
  if (code === 'Tab') return 'Tab';
  if (code.startsWith('Arrow')) return code.slice(5);
  return code;
}

const PAD_BTN_NAMES: Record<number, string> = {
  0: 'Btn A / Cross',
  1: 'Btn B / Circle',
  2: 'Btn X / Square',
  3: 'Btn Y / Triangle',
  4: 'LB / L1',
  5: 'RB / R1',
  6: 'LT / L2',
  7: 'RT / R2',
  8: 'View / Share',
  9: 'Menu / Options',
  10: 'L3',
  11: 'R3',
};

export function formatPadBtnLabel(btnIndex: number): string {
  return PAD_BTN_NAMES[btnIndex] ?? `Pad Btn ${btnIndex}`;
}

export class HardwareInputController {
  private prevButtons: boolean[] = [];
  private lastRumbleMs = 0;

  public poll(bindings: InputBindings): GamepadPollResult {
    const empty: GamepadPollResult = {
      connected: false,
      name: '',
      steer: 0,
      throttle: 0,
      brake: 0,
      ersHeld: false,
      drsPressed: false,
      mfdPressed: false,
      boxPressed: false,
      cameraPressed: false,
      shiftUpPressed: false,
      shiftDownPressed: false,
    };

    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return empty;
    }

    const pads = navigator.getGamepads();
    const pad = Array.from(pads).find((g): g is Gamepad => Boolean(g && g.connected));
    if (!pad) {
      this.prevButtons = [];
      return empty;
    }

    // Standard Gamepad X-axis: -1 left, +1 right -> CarInput steer expects +1 left, -1 right
    const rawSteer = pad.axes[0] ?? 0;
    const steer = -applyAxisDeadzone(rawSteer, 0.08);

    // Analog triggers (buttons 7 RT throttle, 6 LT brake) OR racing pedal combined/split axes
    let throttle = pad.buttons[7]?.value ?? 0;
    let brake = pad.buttons[6]?.value ?? 0;

    // Fallback for wheel/pedal sets that expose pedals on axis 2/3 or axis 1 (right stick / pedals)
    if (throttle < 0.05 && brake < 0.05 && pad.axes.length >= 2) {
      const yAxis = applyAxisDeadzone(pad.axes[1] ?? 0, 0.14);
      if (yAxis < 0) throttle = Math.max(throttle, -yAxis);
      if (yAxis > 0) brake = Math.max(brake, yAxis);
    }

    const isPressed = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
    const wasPressed = (idx: number) => Boolean(this.prevButtons[idx]);
    const edgePressed = (idx: number) => isPressed(idx) && !wasPressed(idx);

    const result: GamepadPollResult = {
      connected: true,
      name: pad.id.replace(/\s*\(.*?\)\s*/g, '').slice(0, 28) || 'Controller / Wheel',
      steer,
      throttle: Math.max(0, Math.min(1, throttle)),
      brake: Math.max(0, Math.min(1, brake)),
      ersHeld: isPressed(bindings.padErsBtn),
      drsPressed: edgePressed(bindings.padDrsBtn),
      mfdPressed: edgePressed(bindings.padMfdBtn),
      boxPressed: edgePressed(bindings.padBoxBtn),
      cameraPressed: edgePressed(bindings.padCameraBtn),
      shiftUpPressed: edgePressed(bindings.padShiftUpBtn),
      shiftDownPressed: edgePressed(bindings.padShiftDownBtn),
    };

    this.prevButtons = pad.buttons.map((b) => Boolean(b?.pressed));
    return result;
  }

  public detectNewlyPressedButton(): number | null {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const pad = Array.from(navigator.getGamepads()).find((g): g is Gamepad => Boolean(g && g.connected));
    if (!pad) return null;
    for (let i = 0; i < pad.buttons.length; i++) {
      if (pad.buttons[i]?.pressed && !this.prevButtons[i]) {
        this.prevButtons = pad.buttons.map((b) => Boolean(b?.pressed));
        return i;
      }
    }
    this.prevButtons = pad.buttons.map((b) => Boolean(b?.pressed));
    return null;
  }

  public applyDualRumbleFfb(params: {
    active: boolean;
    ffbStrength: number;
    ffbTorque: number;
    impactIntensity: number;
    onKerb: boolean;
    speedMs: number;
  }) {
    if (!params.active || params.ffbStrength <= 0.02) return;
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastRumbleMs < 55) return;

    const pad = Array.from(navigator.getGamepads()).find((g): g is Gamepad => Boolean(g && g.connected));
    const actuator = (pad as Gamepad & {
      vibrationActuator?: {
        playEffect?: (type: string, opts: Record<string, number>) => Promise<unknown>;
      };
    } | undefined)?.vibrationActuator;

    if (!actuator || typeof actuator.playEffect !== 'function') return;

    const kerbBuzz = params.onKerb && params.speedMs > 8 ? 0.32 : 0;
    const strong = Math.min(
      1,
      (params.impactIntensity * 0.95 + Math.abs(params.ffbTorque) * 0.45) * params.ffbStrength
    );
    const weak = Math.min(
      1,
      (kerbBuzz + Math.abs(params.ffbTorque) * 0.65 + params.impactIntensity * 0.5) * params.ffbStrength
    );

    if (strong < 0.04 && weak < 0.04) return;
    this.lastRumbleMs = now;
    actuator
      .playEffect('dual-rumble', {
        startDelay: 0,
        duration: 75,
        weakMagnitude: weak,
        strongMagnitude: strong,
      })
      .catch(() => {});
  }
}
