// Loaded by the WebGL regression runner in the Vite page.
import * as THREE from 'three';
import { Session } from '../../src/app/session';
import { rippleShader } from '../../src/rendering/ripple-field';
import { evaluateRippleField, extractRipplePackets } from '../../src/simulation/ripples';

export function probeWaterGpu({ world, session }) {
    const { renderer, waterField, churn } = world;
    const { sim } = session;
    const scene = new THREE.Scene(), camera = new THREE.Camera();
    const geometry = new THREE.PlaneGeometry(2, 2);
    const vertexShader = 'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const point = { value: new THREE.Vector2() }, pixel = { value: 0 };
    const wave = new THREE.ShaderMaterial({
        uniforms: { ...waterField.mesh.material.uniforms, point, pixel }, vertexShader,
        fragmentShader: rippleShader + `
            uniform vec2 point; uniform float pixel;
            void main(){gl_FragColor=vec4(dispersiveRipples(point,vec2(pixel,0.),vec2(0.,pixel)),1.);}`,
    });
    const foam = new THREE.ShaderMaterial({
        uniforms: { churn: { value: churn.texture }, domain: waterField.mesh.material.uniforms.domainSize },
        vertexShader, fragmentShader: `
            varying vec2 coord; uniform sampler2D churn; uniform vec2 domain;
            void main(){
                vec2 p=vec2(8.,0.)+(coord-.5)*1.2;
                gl_FragColor=vec4(texture2D(churn,p/domain+vec2(0.,.5)).r,0.,0.,1.);
            }`,
    });
    const mesh = new THREE.Mesh(geometry, wave);
    scene.add(mesh);
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false });
    const previous = renderer.getRenderTarget();
    function read() {
        const values = new Float32Array(target.width * target.height * 4);
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(target, 0, 0, target.width, target.height, values);
        renderer.setRenderTarget(previous);
        return values;
    }
    function slope(packets, time, x, z) {
        point.value.set(x, z);
        pixel.value = 0;
        waterField.updateRipples(packets, time);
        const [gx, gz] = read();
        const expected = evaluateRippleField(packets, x, z, time);
        if (!(Math.hypot(gx - expected.gx, gz - expected.gz) < 0.0001)) {
            throw new Error('GPU ripple slope disagrees with the full field at ' + [x, z, time]);
        }
        return gz;
    }
    let generation = -100;
    function stamp(ticks, age) {
        churn.update(renderer, ticks, generation--, age);
        return read();
    }
    function impact(motion) {
        const footprint = { x: 8, z: 0, y: 0.008, radius: .04, depth: .009 };
        return [{ old: footprint, next: { ...footprint, x: 8 + motion, y: -.008 },
            momentum: { x: 8, z: 0, wetArea: .009, impulseX: motion ? .09 : 0, impulseY: -.04 } }];
    }
    function compareWake(base, detailed) {
        let baseSum = 0, detailedSum = 0, difference = 0;
        for (let i = 0; i < base.length; i += 4) {
            baseSum += base[i];
            detailedSum += detailed[i];
            difference += Math.abs(base[i] - detailed[i]);
        }
        if (!(baseSum > 0)) throw new Error('Missing contact foam');
        return { difference: difference / baseSum, totalChange: detailedSum / baseSum - 1 };
    }
    try {
        const first = sim.contacts[0].point, cutoff = sim.contacts[48].time;
        const firstSlope = slope(extractRipplePackets(sim.contacts, sim.stone, cutoff), cutoff, first.x, first.z + .502);
        pixel.value = .6;
        const coarse = read();
        if (!(firstSlope > .07 && Math.abs(coarse[1]) < .001 && coarse[2] > .001)) {
            throw new Error('Subpixel waves did not transfer slope to highlight variance');
        }
        const birth = sim.contacts[0].time;
        const single = extractRipplePackets([sim.contacts[0]], sim.stone, birth);
        slope(single, birth + .018, first.x, first.z + .06);
        slope(single, birth + 8.3, first.x, first.z + 2.4);
        slope(single, birth + 9.01, first.x, first.z + 2.4);
        const dense = Array.from({ length: 160 }, (_, i) => ({
            x: i % 2 ? 65.5 : -2, z: -16.2, birth: i * .0002, amplitude: .0002,
            dirX: 1, dirZ: 0, forwardBias: 0, waveSpeed: .64,
        }));
        for (const x of [65.5, -2, 30]) slope(dense, 2, x, -16.7);
        slope([], 13, first.x, first.z + .502);
        mesh.material = foam;
        target.setSize(96, 96);
        const replay = new Session();
        replay.replay(session.snapshot);
        replay.advance(.55);
        const sampleWakes = () => [
            stamp(impact(.15), .28), stamp(replay.waterTicks, replay.visualTime),
            stamp(impact(0), .28), stamp(impact(.15), 1.02),
        ];
        const rendered = sampleWakes();
        churn.setResolution(waterField.solver.grid, false);
        const [shallow, firstContactWake, vertical, old] = sampleWakes().map((base, i) => compareWake(base, rendered[i]));
        if (!(vertical.difference === 0 && old.difference === 0
            && Math.abs(shallow.totalChange) < .06 && Math.abs(firstContactWake.totalChange) < .06)) {
            throw new Error('Wake changed vertical entry, old foam or total coverage: ' + JSON.stringify({ shallow, firstContactWake, vertical, old }));
        }
        if (world.graphicsQuality.tier === 'low' && (shallow.difference !== 0 || firstContactWake.difference !== 0)) {
            throw new Error('Low-tier wake differs from the base mask');
        }
        if (world.graphicsQuality.tier !== 'low' && !(shallow.difference > .04 && firstContactWake.difference > .01)) {
            throw new Error('Missing directional wake: ' + JSON.stringify({ shallow, firstContactWake }));
        }
        return { firstSlope, subpixelSlope: coarse[1], subpixelVariance: coarse[2], shallow, firstContactWake, vertical, old };
    } finally {
        churn.setResolution(waterField.solver.grid, world.graphicsQuality.tier !== 'low');
        waterField.updateRipples(extractRipplePackets(sim.contacts, sim.stone, session.visualTime), session.visualTime);
        renderer.setRenderTarget(previous);
        target.dispose(); wave.dispose(); foam.dispose(); geometry.dispose();
    }
}
