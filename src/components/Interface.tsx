import { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Compass,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { QualityPreference } from '../bloom/bloomMath';

export interface InterfaceProps {
  isLoaded: boolean;
  skipIntro: boolean;
  motionEnabled: boolean;
  soundEnabled: boolean;
  qualityPreference: QualityPreference;
  hoveredFlower: { id: string; name: string; phase: string } | null;
  bloomCount: number;
  onRestartBloom: () => void;
  onToggleMotion: () => void;
  onResetCamera: () => void;
  onToggleSound: () => void;
  onCycleQuality: () => void;
}

export function Interface({
  isLoaded,
  skipIntro,
  motionEnabled,
  soundEnabled,
  qualityPreference,
  hoveredFlower,
  bloomCount,
  onRestartBloom,
  onToggleMotion,
  onResetCamera,
  onToggleSound,
  onCycleQuality,
}: InterfaceProps) {
  const [controlsOpen, setControlsOpen] = useState(true);
  const [showLoader, setShowLoader] = useState(!skipIntro);

  useEffect(() => {
    if (skipIntro) {
      setShowLoader(false);
      return;
    }
    if (isLoaded) {
      const timer = window.setTimeout(() => setShowLoader(false), 380);
      return () => window.clearTimeout(timer);
    }
  }, [isLoaded, skipIntro]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        setControlsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-7"
      data-motion={motionEnabled ? 'active' : 'paused'}
      data-bloom-count={bloomCount}
      data-loaded={isLoaded ? 'true' : 'false'}
    >
      {/* Smooth dark botanical loading curtain */}
      <div
        aria-hidden={!showLoader}
        className={`fixed inset-0 z-30 flex flex-col items-center justify-center bg-[#080609] transition-opacity duration-700 ${
          showLoader ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex flex-col items-center gap-4 text-center px-6">
          <div className="h-8 w-8 rounded-full border border-[#FF2E93]/40 border-t-[#FF2E93] animate-spin" />
          <p className="font-display text-2xl tracking-[0.14em] text-[#F5EFF4]">
            A FLOWER IN MOTION
          </p>
          <p className="text-xs tracking-[0.08em] text-[#A899A3]">
            Preparing botanical geometry &amp; light
          </p>
        </div>
      </div>

      {/* Top Editorial Header (minimal, unobtrusive) */}
      <header className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto select-none max-w-md">
          <h1 className="font-display text-xl sm:text-3xl font-medium tracking-[0.12em] text-[#F5EFF4] leading-tight">
            A FLOWER IN MOTION
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#B8A8B3] tracking-[0.02em]">
            An exploration of nature, motion and light.
          </p>
        </div>

        <p className="hidden md:block text-xs text-[#9C8B97] tracking-[0.03em] pt-1 select-none">
          Click any flower to bloom · Drag to orbit
        </p>
      </header>

      {/* Bottom Dock + Subtle Hover Readout */}
      <div className="flex flex-col items-center gap-2.5 w-full">
        {/* Quiet unboxed hover botanical readout */}
        <div
          className={`h-5 transition-opacity duration-200 text-xs tracking-[0.05em] text-[#E9D7E3] ${
            hoveredFlower ? 'opacity-100' : 'opacity-0'
          }`}
          aria-live="polite"
        >
          {hoveredFlower ? (
            <span>
              {hoveredFlower.name}
              <span className="mx-2 text-[#FF6BB5]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#B8A8B3]">{hoveredFlower.phase}</span>
            </span>
          ) : null}
        </div>

        {/* Collapsible bottom control dock */}
        <div className="pointer-events-auto flex flex-col items-center max-w-full">
          <button
            type="button"
            onClick={() => setControlsOpen((prev) => !prev)}
            aria-expanded={controlsOpen}
            aria-label={controlsOpen ? 'Hide Controls' : 'Show Controls'}
            className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium tracking-[0.04em] text-[#B8A8B3] hover:text-[#F5EFF4] bg-[#0F0B12]/90 border border-white/10 rounded-t-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#FF2E93] whitespace-nowrap shrink-0"
          >
            {controlsOpen ? (
              <>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hide Controls</span>
              </>
            ) : (
              <>
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Show Controls</span>
              </>
            )}
          </button>

          <nav
            aria-label="Scene controls"
            className={`transition-all duration-300 ease-out origin-bottom ${
              controlsOpen
                ? 'opacity-100 translate-y-0 max-h-24'
                : 'opacity-0 translate-y-4 max-h-0 overflow-hidden pointer-events-none'
            }`}
          >
            <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 py-2 sm:px-3.5 sm:py-2 bg-[#110C14]/95 border border-white/10 rounded-xl shadow-2xl">
              <button
                type="button"
                onClick={onRestartBloom}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-white bg-[#D81B78] hover:bg-[#EE288A] rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-white whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restart Bloom</span>
              </button>

              <button
                type="button"
                onClick={onToggleMotion}
                aria-pressed={!motionEnabled}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-[#ECE3EA] hover:text-white bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#FF2E93] whitespace-nowrap shrink-0"
              >
                {motionEnabled ? (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Pause Motion</span>
                    <span className="sm:hidden">Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Resume Motion</span>
                    <span className="sm:hidden">Resume</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onResetCamera}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 text-xs font-medium text-[#ECE3EA] hover:text-white bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#FF2E93] whitespace-nowrap shrink-0"
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Reset Camera</span>
                <span className="sm:hidden">Reset</span>
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? 'Mute ambient sound' : 'Enable ambient sound'}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#ECE3EA] hover:text-white bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#FF2E93] whitespace-nowrap shrink-0"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-[#FF6BB5]" aria-hidden="true" />
                    <span className="hidden md:inline">Sound On</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden md:inline">Sound Off</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onCycleQuality}
                aria-label={`Render quality: ${qualityPreference}`}
                className="hidden sm:inline-flex items-center min-h-[38px] px-3 py-1.5 text-xs font-medium text-[#B8A8B3] hover:text-white bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#FF2E93] whitespace-nowrap shrink-0"
              >
                Quality: {qualityPreference === 'auto' ? 'Auto' : qualityPreference === 'high' ? 'High' : 'Balanced'}
              </button>
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
}
