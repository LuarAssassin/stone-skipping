/** Generate a lightweight open-water horizon stereo reverb impulse response. */
export function createLakeReverbImpulse(ctx: AudioContext): AudioBuffer {
    const duration = 1.6;
    const length = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
        const out = impulse.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < length; i++) {
            const t = i / length;
            const env = Math.pow(1 - t, 2.8) * (0.25 + 0.75 * Math.min(1, t * 28));
            const white = Math.random() * 2 - 1;
            const alpha = 0.24 - 0.16 * t;
            lp += (white - lp) * alpha;
            out[i] = lp * env;
        }
    }
    return impulse;
}

/**
 * Crystalline water-bell "ding" chime for releasing inside the golden sweet spot.
 * Pure Web Audio synthesis (zero external assets) designed to sit organically over lake ambience.
 */
export function triggerPerfectReleaseChime(
    ctx: AudioContext,
    destination: AudioNode,
    reverbSendTarget?: AudioNode,
) {
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.linearRampToValueAtTime(0.24, now + 0.004);
    bus.gain.exponentialRampToValueAtTime(0.0008, now + 0.56);
    bus.connect(destination);

    if (reverbSendTarget) {
        const wet = ctx.createGain();
        wet.gain.value = 0.42;
        bus.connect(wet);
        wet.connect(reverbSendTarget);
    }

    // Main crystalline E6 chime + delicate E7 harmonic shimmer + soft E5 warmth
    const partials: readonly [number, number, number][] = [
        [1318.5, 0.72, 0.52],
        [2637.0, 0.24, 0.28],
        [1975.5, 0.14, 0.22],
        [659.25, 0.16, 0.40],
    ];
    for (const [freq, amp, decay] of partials) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(amp, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + decay);
        osc.connect(gain);
        gain.connect(bus);
        osc.start(now);
        osc.stop(now + decay + 0.02);
    }
}

/** Delicate Minnaert water-drop "plip" chirp when secondary rebound globules fall back onto the lake. */
export function triggerDropletPatter(
    ctx: AudioContext,
    destination: AudioNode,
    reverbSendTarget: AudioNode | undefined,
    volume: number,
    pitchScale = 1,
) {
    if (ctx.state !== 'running' || volume <= 0.005) return;
    const now = ctx.currentTime;
    const baseFreq = (480 + Math.random() * 440) * pitchScale;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.95, now + 0.048);

    const amp = Math.min(0.11, volume);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(amp, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + 0.068);

    osc.connect(gain);
    gain.connect(destination);
    if (reverbSendTarget) {
        const wet = ctx.createGain();
        wet.gain.value = 0.45;
        gain.connect(wet);
        wet.connect(reverbSendTarget);
    }
    osc.start(now);
    osc.stop(now + 0.075);
}
