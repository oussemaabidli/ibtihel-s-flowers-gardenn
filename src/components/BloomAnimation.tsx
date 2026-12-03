import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { GARDEN_SPECIMENS, type FlowerSpecimenConfig } from '../bloom/bloomMath';

export interface FlowerAnimationState {
  progress: number;
  hoverIntensity: number;
  /** Increments on each user click to gently pulse petals */
  pulseTime: number;
}

export interface BloomController {
  statesRef: React.MutableRefObject<Record<string, FlowerAnimationState>>;
  motionEnabledRef: React.MutableRefObject<boolean>;
  envTimeRef: React.MutableRefObject<number>;
  triggerFlowerBloom: (id: string) => void;
  restartAllBlooms: () => void;
}

export function useBloomAnimation(
  specimens: FlowerSpecimenConfig[] = GARDEN_SPECIMENS,
  motionEnabled: boolean,
  onBloomTriggered?: (flowerName: string) => void,
): BloomController {
  const statesRef = useRef<Record<string, FlowerAnimationState>>({});
  const timelinesRef = useRef<Record<string, gsap.core.Tween>>({});
  const motionEnabledRef = useRef<boolean>(motionEnabled);
  const envTimeRef = useRef<number>(0);
  const onBloomCallbackRef = useRef(onBloomTriggered);

  useEffect(() => {
    motionEnabledRef.current = motionEnabled;
  }, [motionEnabled]);

  useEffect(() => {
    onBloomCallbackRef.current = onBloomTriggered;
  }, [onBloomTriggered]);

  // Initialize state map synchronously on first render
  for (const spec of specimens) {
    if (!statesRef.current[spec.id]) {
      statesRef.current[spec.id] = {
        progress: 0.04,
        hoverIntensity: 0,
        pulseTime: -10,
      };
    }
  }

  const animateSpecimen = useCallback(
    (spec: FlowerSpecimenConfig, fromProgress: number, toProgress: number, delay = 0) => {
      const state = statesRef.current[spec.id];
      if (!state) return;

      timelinesRef.current[spec.id]?.kill();
      state.progress = fromProgress;

      timelinesRef.current[spec.id] = gsap.to(state, {
        progress: toProgress,
        duration: spec.bloomDuration,
        delay,
        ease: 'power2.inOut',
      });
    },
    [],
  );

  const restartAllBlooms = useCallback(() => {
    for (const spec of specimens) {
      const state = statesRef.current[spec.id];
      if (!state) continue;
      timelinesRef.current[spec.id]?.kill();
      state.progress = 0.03;
      animateSpecimen(spec, 0.03, spec.targetBloom, spec.bloomDelay);
    }
  }, [animateSpecimen, specimens]);

  const triggerFlowerBloom = useCallback(
    (id: string) => {
      const spec = specimens.find((s) => s.id === id);
      const state = statesRef.current[id];
      if (!spec || !state) return;

      timelinesRef.current[id]?.kill();
      state.pulseTime = envTimeRef.current;

      // If flower is already mostly open, close gently then bloom open again;
      // if it is a bud or partially closed, bloom all the way to full 1.0!
      if (state.progress > 0.72) {
        const tl = gsap.timeline();
        tl.to(state, {
          progress: 0.08,
          duration: 0.95,
          ease: 'power2.inOut',
        }).to(state, {
          progress: 1.0,
          duration: spec.bloomDuration * 0.9,
          ease: 'power2.out',
        });
        timelinesRef.current[id] = tl as unknown as gsap.core.Tween;
      } else {
        animateSpecimen(spec, state.progress, 1.0, 0);
      }

      onBloomCallbackRef.current?.(spec.name);
    },
    [animateSpecimen, specimens],
  );

  // Kick off initial blooming sequence on mount
  useEffect(() => {
    restartAllBlooms();
    const timelines = timelinesRef.current;
    return () => {
      Object.values(timelines).forEach((t) => t.kill());
    };
  }, [restartAllBlooms]);

  return {
    statesRef,
    motionEnabledRef,
    envTimeRef,
    triggerFlowerBloom,
    restartAllBlooms,
  };
}
