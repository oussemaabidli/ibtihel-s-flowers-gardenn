import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlowerGarden } from './components/FlowerGarden';
import { Interface } from './components/Interface';
import { detectSoftwareWebGL } from './three/softwareGl';
import { BotanicalAudioEngine } from './audio/ambientAudio';
import type { QualityPreference } from './bloom/bloomMath';

export default function App() {
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const skipIntro = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [isLoaded, setIsLoaded] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [qualityPreference, setQualityPreference] = useState<QualityPreference>('auto');
  const [restartSignal, setRestartSignal] = useState(0);
  const [resetCameraSignal, setResetCameraSignal] = useState(0);
  const [bloomCount, setBloomCount] = useState(0);
  const [hoveredFlower, setHoveredFlower] = useState<{
    id: string;
    name: string;
    phase: string;
  } | null>(null);

  const audioRef = useRef<BotanicalAudioEngine | null>(null);

  useEffect(() => {
    audioRef.current = new BotanicalAudioEngine();
    return () => {
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, []);

  const handleReady = useCallback(() => {
    setIsLoaded(true);
  }, []);

  const handleRestartBloom = useCallback(() => {
    setRestartSignal((s) => s + 1);
    setBloomCount((c) => c + 1);
    audioRef.current?.playBloomChime(0);
  }, []);

  const handleToggleMotion = useCallback(() => {
    setMotionEnabled((prev) => !prev);
  }, []);

  const handleResetCamera = useCallback(() => {
    setResetCameraSignal((s) => s + 1);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      audioRef.current?.setEnabled(next);
      return next;
    });
  }, []);

  const handleCycleQuality = useCallback(() => {
    setQualityPreference((prev) =>
      prev === 'auto' ? 'high' : prev === 'high' ? 'balanced' : 'auto',
    );
  }, []);

  const handleFlowerBloomed = useCallback((flowerName: string) => {
    setBloomCount((c) => c + 1);
    audioRef.current?.playBloomChime(flowerName.length);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#080609]">
      <FlowerGarden
        isSoftwareGl={isSoftwareGl}
        qualityPreference={qualityPreference}
        motionEnabled={motionEnabled}
        restartSignal={restartSignal}
        resetCameraSignal={resetCameraSignal}
        onReady={handleReady}
        onHoverFlower={setHoveredFlower}
        onFlowerBloomed={handleFlowerBloomed}
      />

      <Interface
        isLoaded={isLoaded}
        skipIntro={skipIntro}
        motionEnabled={motionEnabled}
        soundEnabled={soundEnabled}
        qualityPreference={qualityPreference}
        hoveredFlower={hoveredFlower}
        bloomCount={bloomCount}
        onRestartBloom={handleRestartBloom}
        onToggleMotion={handleToggleMotion}
        onResetCamera={handleResetCamera}
        onToggleSound={handleToggleSound}
        onCycleQuality={handleCycleQuality}
      />
    </main>
  );
}
