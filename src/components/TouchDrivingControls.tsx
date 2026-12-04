import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, MoveHorizontal, Smartphone, Zap } from 'lucide-react';
import {
  computeDragSteer,
  computeTiltSteer,
  type MobileSteerMode,
  type TouchControlState,
} from '../game/input';

interface TouchDrivingControlsProps {
  onTouchInputChange: (partial: Partial<TouchControlState>) => void;
  onToggleDrs?: () => void;
  drsAvailable?: boolean;
  drsActive?: boolean;
  ersPct?: number;
  ersActive?: boolean;
  showAeroControls?: boolean;
}

const MODE_LABELS: Record<MobileSteerMode, string> = {
  buttons: 'Buttons',
  drag: 'Drag Wheel',
  tilt: 'Tilt Phone',
};

export const TouchDrivingControls: React.FC<TouchDrivingControlsProps> = ({
  onTouchInputChange,
  onToggleDrs,
  drsAvailable = false,
  drsActive = false,
  ersPct = 100,
  ersActive = false,
  showAeroControls = true,
}) => {
  const [steerMode, setSteerMode] = useState<MobileSteerMode>('buttons');
  const [autoGas, setAutoGas] = useState(false);
  const [tiltStatus, setTiltStatus] = useState<'idle' | 'active' | 'denied'>('idle');

  const heldRef = useRef({
    left: false,
    right: false,
    throttle: false,
    brake: false,
    ers: false,
  });
  const analogSteerRef = useRef(0);
  const autoGasRef = useRef(false);
  const dragPointerIdRef = useRef<number | null>(null);
  const dragStartXRef = useRef(0);
  const steerZoneRef = useRef<HTMLDivElement | null>(null);
  const steerPointerIdRef = useRef<number | null>(null);

  const [uiActive, setUiActive] = useState({
    left: false,
    right: false,
    throttle: false,
    brake: false,
    ers: false,
    analogSteer: 0,
  });

  const syncToEngine = () => {
    const h = heldRef.current;
    const buttonSteer = (h.left ? 1 : 0) - (h.right ? 1 : 0);
    const steer = steerMode === 'buttons' ? buttonSteer : analogSteerRef.current;
    const brake = h.brake ? 1 : 0;
    const throttle = h.throttle ? 1 : autoGasRef.current && brake < 0.15 ? 1 : 0;

    onTouchInputChange({
      steer,
      throttle,
      brake,
      ersHeld: h.ers,
    });
    setUiActive({
      ...h,
      analogSteer: steer,
    });
  };

  useEffect(() => {
    autoGasRef.current = autoGas;
    syncToEngine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGas, steerMode]);

  useEffect(() => {
    const resetAll = () => {
      heldRef.current = {
        left: false,
        right: false,
        throttle: false,
        brake: false,
        ers: false,
      };
      analogSteerRef.current = 0;
      dragPointerIdRef.current = null;
      steerPointerIdRef.current = null;
      onTouchInputChange({ steer: 0, throttle: 0, brake: 0, ersHeld: false });
      setUiActive({
        left: false,
        right: false,
        throttle: false,
        brake: false,
        ers: false,
        analogSteer: 0,
      });
    };
    window.addEventListener('blur', resetAll);
    return () => {
      window.removeEventListener('blur', resetAll);
      onTouchInputChange({ steer: 0, throttle: 0, brake: 0, ersHeld: false });
    };
  }, [onTouchInputChange]);

  // DeviceOrientation tilt-to-steer listener when Tilt mode is selected
  useEffect(() => {
    if (steerMode !== 'tilt') {
      analogSteerRef.current = 0;
      syncToEngine();
      return;
    }

    const handleOrientation = (ev: DeviceOrientationEvent) => {
      const orientationAngle =
        typeof window.screen?.orientation?.angle === 'number'
          ? window.screen.orientation.angle
          : typeof (window as Window & { orientation?: number }).orientation === 'number'
            ? ((window as Window & { orientation?: number }).orientation ?? 0)
            : window.innerWidth > window.innerHeight
              ? 90
              : 0;
      analogSteerRef.current = computeTiltSteer(ev.gamma, ev.beta, orientationAngle);
      setTiltStatus('active');
      syncToEngine();
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      analogSteerRef.current = 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [steerMode]);

  const cycleSteerMode = async () => {
    const nextOrder: MobileSteerMode[] = ['buttons', 'drag', 'tilt'];
    const next = nextOrder[(nextOrder.indexOf(steerMode) + 1) % nextOrder.length];
    heldRef.current.left = false;
    heldRef.current.right = false;
    analogSteerRef.current = 0;

    if (next === 'tilt') {
      const devOri = window.DeviceOrientationEvent as
        | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> })
        | undefined;
      if (devOri && typeof devOri.requestPermission === 'function') {
        try {
          const perm = await devOri.requestPermission();
          if (perm !== 'granted') {
            setTiltStatus('denied');
            setSteerMode('buttons');
            return;
          }
          setTiltStatus('active');
        } catch {
          setTiltStatus('denied');
          setSteerMode('buttons');
          return;
        }
      }
    }
    setSteerMode(next);
  };

  // Slide-friendly steering zone so thumb can slide cleanly between Left and Right without lifting
  const updateButtonsFromClientX = (clientX: number) => {
    const rect = steerZoneRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const rel = (clientX - rect.left) / rect.width;
    heldRef.current.left = rel < 0.48;
    heldRef.current.right = rel >= 0.48;
    syncToEngine();
  };

  const bindPad = (key: keyof typeof heldRef.current) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore on synthetic events
      }
      heldRef.current[key] = true;
      syncToEngine();
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      heldRef.current[key] = false;
      syncToEngine();
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      heldRef.current[key] = false;
      syncToEngine();
    },
  });

  return (
    <div
      data-testid="mobile-touch-controls"
      className="pointer-events-none flex items-end justify-between gap-1.5 sm:gap-2 w-full max-w-full"
    >
      {/* Left Hand: Mode Selector + Multi-Touch Steering */}
      <div className="pointer-events-auto flex flex-col items-start gap-1.5 touch-none select-none shrink-0">
        <button
          type="button"
          tabIndex={-1}
          data-testid="touch-steer-mode-btn"
          onClick={cycleSteerMode}
          className="px-1.5 sm:px-2 py-1 rounded-md border border-white/20 bg-[#0B0E15]/85 text-[9.5px] sm:text-[10px] font-display font-bold uppercase tracking-wider text-slate-200 flex items-center gap-1 cursor-pointer shadow-md whitespace-nowrap"
        >
          {steerMode === 'tilt' ? (
            <Smartphone className="w-3 h-3 text-sky-400" aria-hidden="true" />
          ) : steerMode === 'drag' ? (
            <MoveHorizontal className="w-3 h-3 text-amber-400" aria-hidden="true" />
          ) : (
            <ChevronLeft className="w-3 h-3 text-[#E10600]" aria-hidden="true" />
          )}
          <span>Steer: {MODE_LABELS[steerMode]}</span>
        </button>

        {steerMode === 'buttons' && (
          <div
            ref={steerZoneRef}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              steerPointerIdRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore synthetic events
              }
              updateButtonsFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (steerPointerIdRef.current !== e.pointerId) return;
              e.preventDefault();
              e.stopPropagation();
              updateButtonsFromClientX(e.clientX);
            }}
            onPointerUp={(e) => {
              if (steerPointerIdRef.current !== e.pointerId) return;
              steerPointerIdRef.current = null;
              heldRef.current.left = false;
              heldRef.current.right = false;
              syncToEngine();
            }}
            onPointerCancel={(e) => {
              if (steerPointerIdRef.current !== e.pointerId) return;
              steerPointerIdRef.current = null;
              heldRef.current.left = false;
              heldRef.current.right = false;
              syncToEngine();
            }}
            className="flex items-center gap-1.5 sm:gap-2 touch-none select-none"
          >
            <button
              type="button"
              tabIndex={-1}
              data-testid="touch-steer-left"
              aria-label="Steer Left"
              className={`w-14 h-14 [@media(min-height:540px)]:sm:w-20 [@media(min-height:540px)]:sm:h-20 rounded-xl border flex items-center justify-center transition-colors touch-none select-none cursor-pointer shadow-xl ${
                uiActive.left
                  ? 'bg-[#E10600]/90 border-white text-white'
                  : 'bg-[#0B0E15]/82 border-white/25 text-white'
              }`}
            >
              <ChevronLeft className="w-7 h-7 [@media(min-height:540px)]:sm:w-8 [@media(min-height:540px)]:sm:h-8 pointer-events-none" aria-hidden="true" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              data-testid="touch-steer-right"
              aria-label="Steer Right"
              className={`w-14 h-14 [@media(min-height:540px)]:sm:w-20 [@media(min-height:540px)]:sm:h-20 rounded-xl border flex items-center justify-center transition-colors touch-none select-none cursor-pointer shadow-xl ${
                uiActive.right
                  ? 'bg-[#E10600]/90 border-white text-white'
                  : 'bg-[#0B0E15]/82 border-white/25 text-white'
              }`}
            >
              <ChevronRight className="w-7 h-7 [@media(min-height:540px)]:sm:w-8 [@media(min-height:540px)]:sm:h-8 pointer-events-none" aria-hidden="true" />
            </button>
          </div>
        )}

        {steerMode === 'drag' && (
          <div
            data-testid="touch-steer-drag-pad"
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              dragPointerIdRef.current = e.pointerId;
              dragStartXRef.current = e.clientX;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore
              }
            }}
            onPointerMove={(e) => {
              if (dragPointerIdRef.current !== e.pointerId) return;
              e.preventDefault();
              e.stopPropagation();
              analogSteerRef.current = computeDragSteer(e.clientX - dragStartXRef.current, 56);
              syncToEngine();
            }}
            onPointerUp={(e) => {
              if (dragPointerIdRef.current !== e.pointerId) return;
              dragPointerIdRef.current = null;
              analogSteerRef.current = 0;
              syncToEngine();
            }}
            onPointerCancel={(e) => {
              if (dragPointerIdRef.current !== e.pointerId) return;
              dragPointerIdRef.current = null;
              analogSteerRef.current = 0;
              syncToEngine();
            }}
            className="w-[136px] [@media(min-height:540px)]:sm:w-44 h-14 [@media(min-height:540px)]:sm:h-20 rounded-xl border border-white/25 bg-[#0B0E15]/85 flex flex-col items-center justify-center px-3 gap-1.5 touch-none select-none shadow-xl"
          >
            <div className="text-[10px] font-display font-bold uppercase tracking-wider text-slate-300 pointer-events-none">
              Slide to Steer
            </div>
            <div className="relative w-full h-2.5 rounded-full bg-white/10 overflow-hidden pointer-events-none">
              <div
                className="absolute top-0 bottom-0 w-5 -ml-2.5 rounded-full bg-[#E10600] border border-white"
                style={{ left: `${50 - uiActive.analogSteer * 42}%` }}
              />
            </div>
          </div>
        )}

        {steerMode === 'tilt' && (
          <div
            data-testid="touch-steer-tilt-pad"
            className="w-[136px] [@media(min-height:540px)]:sm:w-44 h-14 [@media(min-height:540px)]:sm:h-20 rounded-xl border border-sky-400/40 bg-[#0B0E15]/85 flex flex-col items-center justify-center px-3 gap-1.5 touch-none select-none shadow-xl"
          >
            <div className="text-[10px] font-display font-bold uppercase tracking-wider text-sky-300">
              {tiltStatus === 'denied' ? 'Sensor Blocked' : 'Tilt Phone Left / Right'}
            </div>
            <div className="relative w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="absolute top-0 bottom-0 w-5 -ml-2.5 rounded-full bg-sky-400 border border-white"
                style={{ left: `${50 - uiActive.analogSteer * 42}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Right Hand: Auto-Gas / Aero Quick Buttons + Brake & Throttle Pedals */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5 touch-none select-none min-w-0">
        <div className="flex flex-wrap items-center justify-end gap-1">
          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-auto-gas"
            onClick={() => setAutoGas((v) => !v)}
            className={`px-1.5 sm:px-2 py-1 rounded-md border text-[9.5px] sm:text-[10px] font-display font-bold uppercase tracking-wider touch-none select-none cursor-pointer shadow-lg whitespace-nowrap flex items-center gap-1 ${
              autoGas
                ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                : 'bg-[#0B0E15]/85 text-slate-300 border-white/20'
            }`}
          >
            <Zap className="w-3 h-3 shrink-0" aria-hidden="true" />
            {autoGas ? 'Auto Gas' : 'Manual'}
          </button>

          {showAeroControls && onToggleDrs && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="touch-drs"
              aria-label="Toggle DRS"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onToggleDrs();
              }}
              className={`px-2 sm:px-2.5 py-1 rounded-md border text-[9.5px] sm:text-[10px] font-display font-bold uppercase tracking-wider touch-none select-none cursor-pointer shadow-lg whitespace-nowrap ${
                drsActive
                  ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                  : drsAvailable
                    ? 'bg-amber-400 text-slate-950 border-amber-200'
                    : 'bg-[#0B0E15]/85 text-slate-300 border-white/20'
              }`}
            >
              {drsActive ? 'DRS ON' : 'DRS'}
            </button>
          )}

          {showAeroControls && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="touch-ers"
              aria-label="ERS Overtake Boost"
              {...bindPad('ers')}
              className={`px-2 sm:px-2.5 py-1 rounded-md border text-[9.5px] sm:text-[10px] font-display font-bold uppercase tracking-wider touch-none select-none cursor-pointer shadow-lg whitespace-nowrap ${
                uiActive.ers || ersActive
                  ? 'bg-sky-400 text-slate-950 border-sky-200'
                  : 'bg-[#0B0E15]/85 text-sky-300 border-sky-400/35'
              }`}
            >
              ERS {ersPct}%
            </button>
          )}
        </div>

        <div className="flex items-end gap-1.5 sm:gap-2">
          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-brake"
            aria-label="Brake or Reverse"
            {...bindPad('brake')}
            className={`w-14 h-14 [@media(min-height:540px)]:sm:w-20 [@media(min-height:540px)]:sm:h-20 rounded-xl border flex flex-col items-center justify-center font-display font-bold text-xs uppercase tracking-wider transition-colors touch-none select-none cursor-pointer shadow-xl ${
              uiActive.brake
                ? 'bg-rose-600 border-rose-200 text-white'
                : 'bg-[#0B0E15]/85 border-rose-500/50 text-rose-300'
            }`}
          >
            <span>BRK</span>
            <span className="text-[9px] text-white/60 font-sans">REV</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            data-testid="touch-throttle"
            aria-label="Throttle Gas"
            {...bindPad('throttle')}
            className={`w-14 h-16 [@media(min-height:540px)]:sm:w-20 [@media(min-height:540px)]:sm:h-24 rounded-xl border flex flex-col items-center justify-center font-display font-bold text-xs uppercase tracking-wider transition-colors touch-none select-none cursor-pointer shadow-xl ${
              uiActive.throttle || (autoGas && !uiActive.brake)
                ? 'bg-emerald-500 border-emerald-200 text-slate-950'
                : 'bg-[#0B0E15]/85 border-emerald-400/55 text-emerald-300'
            }`}
          >
            <span>GAS</span>
            <span className="text-[9px] text-white/60 font-sans">
              {autoGas ? 'AUTO' : 'GO'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
