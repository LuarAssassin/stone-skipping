import * as THREE from 'three';
import type { Session } from '../app/session';
import type { createWorld } from './world';
import { extractRipplePackets } from '../simulation/ripples';
import { buildSplashPlume } from '../simulation/splash-plume';
import type { Contact } from '../simulation/physics';

export function createFeedback(world: ReturnType<typeof createWorld>) {
    const { waterField, stone, halo, trail, trailGeometry } = world;
    let trailCount=0;
    let lastTrail = 0;
    let lastRippleTime = -1;
    let lastContacts: readonly Contact[] | undefined;
    return {
        reset() {
            lastTrail = 0;
            trailCount=0;
            trailGeometry.setDrawRange(0,0);
            waterField.updateRipples([], 0);
            world.splashPlume.update({ beads: [], columns: [], secondaryRipples: [] }, 0);
            lastRippleTime = -1;
            lastContacts = undefined;
        },
        update(session: Session, helpers: boolean) {
            const { sim } = session;
            world.churn.update(world.renderer,session.waterTicks,session.waterGeneration,session.visualTime);
            waterField.update(world.renderer, session.waterTicks, session.waterGeneration, session.waterStrength);
            const contacts = session.mouseMode ? undefined : sim.contacts;
            let plumeBeads = 0;
            if (lastRippleTime !== session.visualTime || lastContacts !== contacts) {
                if (contacts && contacts.length > 0) {
                    const primary = extractRipplePackets(contacts, sim.stone, session.visualTime);
                    const plume = buildSplashPlume(contacts, sim.stone, session.snapshot?.seed ?? 0, session.visualTime);
                    plumeBeads = world.splashPlume.update(plume, session.visualTime);
                    const merged = plume.secondaryRipples.length > 0
                        ? [...primary, ...plume.secondaryRipples]
                        : primary;
                    waterField.updateRipples(merged, session.visualTime);
                } else {
                    world.splashPlume.update({ beads: [], columns: [], secondaryRipples: [] }, session.visualTime);
                    waterField.updateRipples([], session.visualTime);
                }
                lastRippleTime = session.visualTime;
                lastContacts = contacts;
            }

            stone.position.copy(sim.p);
            stone.quaternion.copy(sim.q);
            halo.position.set(sim.p.x, .006, sim.p.z);
            halo.visible = sim.p.y > -.04 && helpers;
            trail.visible = halo.visible;
            if (sim.time - lastTrail > .012 && trailCount<2048) {
                const positions=trailGeometry.getAttribute('position') as THREE.BufferAttribute;
                positions.setXYZ(trailCount++,sim.p.x,sim.p.y,sim.p.z);positions.needsUpdate=true;
                lastTrail = sim.time;
                trailGeometry.setDrawRange(0,trailCount);
            }
            return world.spray.update(session.spray,session.visualTime) + plumeBeads;
        }
    };
}
