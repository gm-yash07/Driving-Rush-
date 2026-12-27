import { useEffect, useRef, useState } from 'react';
import { AtlasModal } from './components/AtlasModal';
import { CastModal } from './components/CastModal';
import { GameHud } from './components/GameHud';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { SolisCoastEngine } from './game/engine';
import type { CameraMode, GraphicsSettings, HudSnapshot, TimeOfDay, WeaponId } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SolisCoastEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [atlasOpen, setAtlasOpen] = useState(false);
  const [castOpen, setCastOpen] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new SolisCoastEngine(el, (snap) => {
      setHud(snap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setModalOpen(atlasOpen || castOpen);
  }, [atlasOpen, castOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyG' && !e.repeat && hud?.phase === 'playing') {
        e.preventDefault();
        setCastOpen(false);
        setAtlasOpen((open) => !open);
      } else if (e.code === 'KeyV' && !e.repeat && hud?.phase === 'playing') {
        e.preventDefault();
        setAtlasOpen(false);
        setCastOpen((open) => !open);
      } else if (e.code === 'KeyH' && !e.repeat && hud?.phase === 'playing') {
        e.preventDefault();
        setDockOpen((open) => !open);
      } else if (e.code === 'Escape' && (atlasOpen || castOpen)) {
        e.preventDefault();
        setAtlasOpen(false);
        setCastOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud?.phase, atlasOpen, castOpen]);

  const handleStart = () => {
    setAtlasOpen(false);
    setCastOpen(false);
    engineRef.current?.startGame();
  };
  const handleRestart = () => {
    setAtlasOpen(false);
    setCastOpen(false);
    engineRef.current?.restartGame();
  };
  const handlePause = () => {
    setAtlasOpen(false);
    setCastOpen(false);
    engineRef.current?.togglePause();
  };
  const handleTitle = () => {
    setAtlasOpen(false);
    setCastOpen(false);
    engineRef.current?.returnToTitle();
  };
  const handleCycleCamera = () => engineRef.current?.cycleCamera();
  const handleOpenCast = () => {
    setAtlasOpen(false);
    setCastOpen(true);
  };
  const handleSelectCharacter = (id: string) => engineRef.current?.selectCharacter(id);
  const handleToggleMute = () => engineRef.current?.toggleMute();
  const handleTime = (tod: TimeOfDay) => engineRef.current?.applyTimeOfDay(tod);
  const handleWarpZone = (zoneId: string) => {
    engineRef.current?.warpToZone(zoneId);
    setAtlasOpen(false);
  };

  const handleSelectCamera = (mode: CameraMode) => engineRef.current?.setCameraMode(mode);
  const handleSelectWeapon = (id: WeaponId) => engineRef.current?.setWeapon(id);
  const handleUpdateSettings = (partial: Partial<GraphicsSettings>) =>
    engineRef.current?.setGraphicsSettings(partial);
  const handleRagdoll = () => engineRef.current?.triggerRagdollDemo();

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#0b1018]"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Dedicated isolated WebGL canvas mount container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {hud && hud.phase === 'title' && (
        <TitleScreen
          timeOfDay={hud.timeOfDay}
          bestCash={hud.bestCash}
          onStart={handleStart}
          onSelectTime={handleTime}
        />
      )}

      {hud && hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          dockOpen={dockOpen}
          onToggleDock={() => setDockOpen((v) => !v)}
          onUpdateSettings={handleUpdateSettings}
          onSelectCamera={handleSelectCamera}
          onSelectWeapon={handleSelectWeapon}
          onRagdoll={handleRagdoll}
          onCycleTime={handleTime}
          onCycleCamera={handleCycleCamera}
          onSwitchCharacter={handleOpenCast}
          onOpenAtlas={() => {
            setCastOpen(false);
            setAtlasOpen(true);
          }}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
          onRestart={handleRestart}
        />
      )}

      {atlasOpen && hud && hud.phase === 'playing' && (
        <AtlasModal
          hud={hud}
          onWarp={handleWarpZone}
          onClose={() => setAtlasOpen(false)}
        />
      )}

      {castOpen && hud && hud.phase === 'playing' && (
        <CastModal
          activeCharacterId={engineRef.current?.getActiveCharacterId() || 'mateo'}
          onSelect={handleSelectCharacter}
          onClose={() => setCastOpen(false)}
        />
      )}

      {hud && (hud.phase === 'paused' || hud.phase === 'gameover') && (
        <StatusModal
          hud={hud}
          onResume={handlePause}
          onRestart={handleRestart}
          onTitle={handleTitle}
        />
      )}
    </main>
  );
}
