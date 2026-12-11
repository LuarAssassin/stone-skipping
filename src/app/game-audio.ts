import type { PerspectiveCamera } from 'three';
import { vibrateWaterSink, vibrateWaterSkip } from '../adapters/haptics';
import { CinemaAudioEngine, sinkPlungeIntensity } from '../audio/engine';
import { buildSplashPlume } from '../simulation/splash-plume';
import type { createLakeReadiness } from './lake-readiness';
import type { Session } from './session';

export function mountGameAudio(
    session: Session,
    lake: Pick<ReturnType<typeof createLakeReadiness>, 'ready' | 'whenReady'>,
) {
    const audio = new CinemaAudioEngine();
    const toggle = document.querySelector<HTMLButtonElement>('#audio-toggle')!;
    const icon = document.querySelector<HTMLElement>('#audio-icon')!;
    const label = document.querySelector<HTMLElement>('#audio-label')!;
    let heardContacts = 0;
    let heardSink = false;
    let heardSecondaryCount = 0;
    let lastPatterAtMs = -Infinity;

    function syncToggle() {
        const muted = audio.isMuted;
        toggle.classList.toggle('muted', muted);
        icon.textContent = muted ? '🔇' : '🔊';
        label.textContent = muted ? '静音' : '声音';
    }

    function toggleMute() {
        audio.toggleMute();
        syncToggle();
    }

    syncToggle();
    toggle.onclick = toggleMute;
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });

    return {
        unlock,
        toggleMute,
        playStoneClink(mass: number) {
            audio.unlock();
            audio.playStoneClink(mass);
        },
        playPerfectRelease() {
            audio.unlock();
            audio.playPerfectRelease();
        },
        playThrowWhenReady(speed: number, mass: number) {
            lake.whenReady(() => {
                audio.updatePlaybackState(session.mode, false);
                audio.playThrow(speed, mass);
            });
        },
        resetThrow() {
            heardContacts = 0;
            heardSink = false;
            heardSecondaryCount = 0;
            lastPatterAtMs = -Infinity;
        },
        syncPlayback() { audio.updatePlaybackState(session.mode, false); },
        update(camera: PerspectiveCamera, inspect: boolean, allowHaptics = true) {
            const { paused, sim, mode } = session;
            audio.updatePlaybackState(mode, paused || !lake.ready || document.hidden);
            if (paused || session.mouseMode || inspect) return;

            while (heardContacts < sim.contacts.length) {
                const index = heardContacts++;
                const contact = sim.contacts[index];
                const isFinalPlunge = sim.submerged && index === sim.contacts.length - 1;
                if (contact && !isFinalPlunge) {
                    audio.playSkip(contact, index, camera, sim.stone.mass);
                    if (allowHaptics) vibrateWaterSkip(index, contact.velocity.length());
                }
            }
            if (sim.submerged && !heardSink) {
                heardSink = true;
                audio.playSink(sim.p, sim.v, sim.skips, camera, sim.stone.mass);
                if (allowHaptics) vibrateWaterSink(sinkPlungeIntensity(sim.v, sim.skips));
            }
            if (sim.contacts.length > 0 && heardSecondaryCount < 6) {
                const plume = buildSplashPlume(sim.contacts, sim.stone, session.snapshot?.seed ?? 0, session.visualTime);
                if (plume.secondaryRipples.length > heardSecondaryCount) {
                    const newest = plume.secondaryRipples[plume.secondaryRipples.length - 1];
                    heardSecondaryCount = plume.secondaryRipples.length;
                    const nowMs = performance.now();
                    if (newest && nowMs - lastPatterAtMs >= 75) {
                        lastPatterAtMs = nowMs;
                        const dist = Math.hypot(newest.x - camera.position.x, newest.z - camera.position.z);
                        audio.playDropletPatter(newest.amplitude, dist);
                    }
                }
            }
        },
    };
}
