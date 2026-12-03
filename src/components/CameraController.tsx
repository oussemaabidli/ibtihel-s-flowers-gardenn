import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

export const DEFAULT_CAMERA_POS = new THREE.Vector3(0.1, 0.45, 5.15);
export const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0.05, 0.12, 0.0);

export interface CameraControllerProps {
  resetSignal: number;
  isSoftwareGl: boolean;
  motionEnabledRef: React.MutableRefObject<boolean>;
}

const _desiredOffset = new THREE.Vector3();

export function CameraController({
  resetSignal,
  isSoftwareGl,
  motionEnabledRef,
}: CameraControllerProps) {
  const { camera, gl, invalidate } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const smoothedPointerRef = useRef({ x: 0, y: 0 });
  const resettingRef = useRef(false);
  const userDraggingRef = useRef(false);
  const lastResetSignalRef = useRef(resetSignal);

  // Track mouse & touch parallax coordinates cleanly
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      pointerRef.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerRef.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  // Trigger smooth camera reset whenever resetSignal increments
  useEffect(() => {
    if (lastResetSignalRef.current !== resetSignal) {
      lastResetSignalRef.current = resetSignal;
      resettingRef.current = true;
    }
  }, [resetSignal]);

  // Software-WebGL fence-sync afterDraw frame pacing (keeps SwiftShader responsive)
  useFrame(() => {
    if (!isSoftwareGl) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const ctx = gl.getContext() as WebGL2RenderingContext;
      if (!ctx || typeof ctx.fenceSync !== 'function') {
        window.setTimeout(() => invalidate(), 80);
        return;
      }
      const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      ctx.flush();
      const poll = () => {
        if (cancelled) return;
        const status = sync && ctx.getSyncParameter(sync, ctx.SYNC_STATUS);
        if (status === ctx.UNSIGNALED) {
          window.setTimeout(poll, 5);
        } else {
          if (sync) ctx.deleteSync(sync);
          window.setTimeout(() => invalidate(), 80);
        }
      };
      window.setTimeout(poll, 5);
    });
    return () => {
      cancelled = true;
    };
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const controls = controlsRef.current;
    if (!controls) return;

    // Smooth camera reset animation (cancels immediately if user starts orbiting)
    if (resettingRef.current) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, DEFAULT_CAMERA_POS.x, 4.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, DEFAULT_CAMERA_POS.y, 4.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, DEFAULT_CAMERA_POS.z, 4.5, dt);

      controls.target.x = THREE.MathUtils.damp(controls.target.x, DEFAULT_CAMERA_TARGET.x, 5, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, DEFAULT_CAMERA_TARGET.y, 5, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, DEFAULT_CAMERA_TARGET.z, 5, dt);

      if (
        camera.position.distanceTo(DEFAULT_CAMERA_POS) < 0.015 &&
        controls.target.distanceTo(DEFAULT_CAMERA_TARGET) < 0.015
      ) {
        camera.position.copy(DEFAULT_CAMERA_POS);
        controls.target.copy(DEFAULT_CAMERA_TARGET);
        resettingRef.current = false;
      }
      controls.update();
      return;
    }

    // Subtle camera parallax driven by mouse/touch when not actively dragging
    if (!userDraggingRef.current && motionEnabledRef.current) {
      smoothedPointerRef.current.x = THREE.MathUtils.damp(
        smoothedPointerRef.current.x,
        pointerRef.current.x,
        3.2,
        dt,
      );
      smoothedPointerRef.current.y = THREE.MathUtils.damp(
        smoothedPointerRef.current.y,
        pointerRef.current.y,
        3.2,
        dt,
      );

      _desiredOffset.set(
        DEFAULT_CAMERA_TARGET.x + smoothedPointerRef.current.x * 0.22,
        DEFAULT_CAMERA_TARGET.y + smoothedPointerRef.current.y * 0.14,
        DEFAULT_CAMERA_TARGET.z,
      );
      controls.target.lerp(_desiredOffset, 0.06);
    }

    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={[DEFAULT_CAMERA_TARGET.x, DEFAULT_CAMERA_TARGET.y, DEFAULT_CAMERA_TARGET.z]}
      enableDamping={!isSoftwareGl}
      dampingFactor={0.055}
      enablePan={false}
      minDistance={2.8}
      maxDistance={8.5}
      minPolarAngle={Math.PI * 0.22}
      maxPolarAngle={Math.PI * 0.66}
      minAzimuthAngle={-Math.PI * 0.42}
      maxAzimuthAngle={Math.PI * 0.42}
      rotateSpeed={0.65}
      zoomSpeed={0.75}
      onStart={() => {
        userDraggingRef.current = true;
        resettingRef.current = false;
      }}
      onEnd={() => {
        userDraggingRef.current = false;
      }}
    />
  );
}
