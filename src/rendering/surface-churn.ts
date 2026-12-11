import * as THREE from 'three';
import { WATER_DT, type WaterGrid, type WaterTick } from '../simulation/water-grid';

const lifetime = 1.8;
const capacity = Math.ceil(lifetime / WATER_DT) + 2;
interface Patch {
    x: number; z: number; dx: number; dz: number; birth: number;
    length: number; width: number; drift: number; scatteringArea: number; shear: number;
}

/** Unresolved bubbles and rough water deposited along the actual wetted path.
 * The accumulated optical depth is sampled by the water material. */
export class SurfaceChurn {
    private patches: Patch[] = [];
    private tickTime = 0;
    private generation = -1;
    private wasVisible = false;
    private time = -1;
    private readonly positions = new Float32Array(capacity * 4);
    private readonly shapes = new Float32Array(capacity * 4);
    private readonly streaks = new Float32Array(capacity);
    private readonly geometry = new THREE.InstancedBufferGeometry();
    private readonly material: THREE.ShaderMaterial;
    private readonly scene = new THREE.Scene();
    private readonly camera = new THREE.Camera();
    private readonly target: THREE.WebGLRenderTarget;

    constructor(
        grid: WaterGrid,
        detailed = true,
        targetFormat: THREE.PixelFormat = THREE.RedFormat,
        targetType: THREE.TextureDataType = THREE.HalfFloatType,
    ) {
        this.target = new THREE.WebGLRenderTarget(Math.min(2048, grid.width), Math.min(1024, grid.height), {
            format: targetFormat, type: targetType, depthBuffer: false,
            minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter
        });
        this.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 1,-1,0, -1,1,0, 1,1,0],3));
        this.geometry.setIndex([0,1,2,2,1,3]);
        this.geometry.setAttribute('path', new THREE.InstancedBufferAttribute(this.positions,4).setUsage(THREE.DynamicDrawUsage));
        this.geometry.setAttribute('shape', new THREE.InstancedBufferAttribute(this.shapes,4).setUsage(THREE.DynamicDrawUsage));
        this.geometry.setAttribute('streak', new THREE.InstancedBufferAttribute(this.streaks,1).setUsage(THREE.DynamicDrawUsage));
        this.material = new THREE.ShaderMaterial({
            defines: { DIRECTIONAL_WAKE: detailed },
            uniforms:{domain:{value:new THREE.Vector2(grid.sizeX,grid.sizeZ)}},
            depthTest:false, depthWrite:false, transparent:true, blending:THREE.AdditiveBlending,
            vertexShader:`
                uniform vec2 domain;
                attribute vec4 path,shape;
                varying vec2 offset;
                varying float depth;
                #ifdef DIRECTIONAL_WAKE
                attribute float streak;
                varying float strength;
                varying float phase;
                #endif
                void main(){
                    offset=position.xy*2.8;
                    vec2 side=vec2(-path.w,path.z);
                    vec2 point=path.xy+path.zw*(shape.w+offset.x*shape.x)+side*offset.y*shape.y;
                    gl_Position=vec4(point/domain*2.-vec2(1.,0.),0.,1.);
                    depth=shape.z;
                    #ifdef DIRECTIONAL_WAKE
                    strength=streak;
                    phase=dot(path.xy,vec2(0.73,1.37));
                    #endif
                }`,
            fragmentShader:`
                varying vec2 offset;
                varying float depth;
                #ifdef DIRECTIONAL_WAKE
                varying float strength;
                varying float phase;
                #endif
                void main(){
                    float r2=dot(offset,offset);
                    float density=depth*exp(-.5*r2)*(1.-smoothstep(5.,8.,r2));
                    #ifdef DIRECTIONAL_WAKE
                    // offset.x follows this contact. Redistribute the existing foam across its track.
                    float pixelAcross=fwidth(offset.y);
                    float lane=offset.y*min(3.1,1.65/max(pixelAcross,.001));
                    float resolved=1.-smoothstep(1.35,2.6,pixelAcross);
                    // Odd across the track: a brighter strand borrows foam from its other side.
                    float strands=sin(lane)*(.74+.26*cos(1.4*offset.x+phase));
                    density*=1.+0.48*strength*resolved*strands;
                    #endif
                    gl_FragColor=vec4(density,0.,0.,1.);
                }`
        });
        const mesh = new THREE.Mesh(this.geometry,this.material);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
    }
    get texture() { return this.target.texture; }

    setResolution(grid: WaterGrid, detailed = this.material.defines.DIRECTIONAL_WAKE === true) {
        this.target.setSize(Math.min(2048, grid.width), Math.min(1024, grid.height));
        if (this.material.defines.DIRECTIONAL_WAKE !== detailed) {
            this.material.defines.DIRECTIONAL_WAKE = detailed;
            this.material.needsUpdate = true;
        }
        this.generation = -1;
    }

    private deposit(tick: WaterTick) {
        const m=tick.momentum;
        if (!m) return;
        const from=m.from??0, to=m.to??1, mid=(from+to)*.5;
        const depth=tick.old.y+(tick.next.y-tick.old.y)*mid;
        if (depth < -Math.max(tick.next.depth*2,.022)) return;
        const sx=tick.next.x-tick.old.x, sz=tick.next.z-tick.old.z, travel=Math.hypot(sx,sz);
        const impulse=Math.hypot(m.impulseX??0,m.impulseZ??0);
        const radius=Math.sqrt((m.wetArea??0)/Math.PI);
        const slipSpeed=travel/WATER_DT;
        const verticalTravel=Math.abs(tick.next.y-tick.old.y);
        const shear=THREE.MathUtils.smoothstep(travel/Math.max(1e-6,Math.hypot(travel,verticalTravel)),.55,.95)
            * THREE.MathUtils.smoothstep(slipSpeed,.6,4);
        const work=impulse*slipSpeed+Math.abs(m.impulseY)*Math.abs(tick.next.y-tick.old.y)/WATER_DT;
        if (work<1e-6) return;
        this.patches.push({
            x:m.x,z:m.z,dx:travel?sx/travel:1,dz:travel?sz/travel:0,
            birth:this.tickTime+mid*WATER_DT,width:Math.max(.016,radius),
            length:Math.max(.02,radius+.38*travel*(to-from)),
            drift:Math.min(1.4,slipSpeed*.08),shear,
            // Effective scattering cross-section (m²) per joule of near-surface work.
            scatteringArea:.065*work/(1+work/.36)
        });
    }
    update(renderer: THREE.WebGLRenderer,ticks: WaterTick[],generation: number,time: number) {
        const reset=generation!==this.generation;
        if (reset) { this.patches=[]; this.tickTime=0; this.generation=generation; }
        if (!reset && !ticks.length && time===this.time) return;
        this.time=time;
        for (const tick of ticks) { this.deposit(tick); this.tickTime+=WATER_DT; }
        this.patches=this.patches.filter(p=>time-p.birth<lifetime);
        if (this.patches.length>capacity) this.patches=this.patches.slice(-capacity);
        if (!reset && !this.patches.length && !this.wasVisible) return;
        for (let i=0;i<this.patches.length;i++) {
            const p=this.patches[i], age=Math.max(0,time-p.birth);
            const advance=p.drift*.19*(1-Math.exp(-age/.19));
            const length=Math.sqrt(p.length*p.length+.025*age)+.46*advance;
            const width=Math.sqrt(p.width*p.width+.013*age);
            const density=p.scatteringArea*Math.exp(-age/.52)/(2*Math.PI*length*width);
            this.positions.set([p.x,p.z,p.dx,p.dz],i*4);
            this.shapes.set([length,width,density,advance],i*4);
            if (this.material.defines.DIRECTIONAL_WAKE) this.streaks[i]=p.shear*(1-THREE.MathUtils.smoothstep(age,.10,.95));
        }
        this.geometry.instanceCount=this.patches.length;
        this.geometry.attributes.path.needsUpdate=this.geometry.attributes.shape.needsUpdate=true;
        if (this.material.defines.DIRECTIONAL_WAKE) this.geometry.attributes.streak.needsUpdate=true;
        const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();
        const previous=renderer.getClearColor(new THREE.Color());
        renderer.setRenderTarget(this.target);
        renderer.setClearColor(0,0);
        renderer.render(this.scene,this.camera);
        renderer.setClearColor(previous,alpha);
        renderer.setRenderTarget(target);
        this.wasVisible=this.patches.length>0;
    }
}
