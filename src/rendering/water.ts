import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { type WaterRenderer, CoherentWater, FINE_GRID, type CoherentWaterOptions, type WaterGrid, type WaterTick } from './coherent';
import { SUN_DIRECTION } from './sunset-env';
import { themeSunDirection, type SceneTheme } from './themes';
import type { WeatherPreset } from './weather';
import { RippleField, rippleShader } from './ripple-field';
import type { RipplePacket } from '../simulation/ripples';

export interface WaterQualityOptions extends CoherentWaterOptions {
 reflectionSize?: number;
 transmissionSize?: number;
 maxMeshColumns?: number;
 maxMeshRows?: number;
}

function buildWaterGeometry(grid: WaterGrid, options: WaterQualityOptions) {
 const {width,height:depth}=grid;
 // State resolution and visible mesh resolution are independent. Keep the
 // original fine mesh for the calibration domain; cap the long-course mesh.
 const columns=Math.min(width,options.maxMeshColumns??2048),rows=Math.min(depth,options.maxMeshRows??512);
 const axesX=[-200,-30,-5,-1,0,...Array.from({length:columns},(_,i)=>(i+.5)*grid.sizeX/columns),grid.sizeX,Math.max(200,grid.sizeX+1)];
 const half=grid.sizeZ/2;
 const outerZ=Math.max(200,half+2);
 const axesZ=[-outerZ,-half-1,-half,...Array.from({length:rows},(_,i)=>-half+(i+.5)*grid.sizeZ/rows),half,half+1,outerZ];
 const count=axesX.length*axesZ.length,positions=new Float32Array(count*3),normalsData=new Float32Array(count*3),indices=new Uint32Array((axesX.length-1)*(axesZ.length-1)*6);
 let cursor=0;
 for(let row=0;row<axesZ.length;row++)for(let col=0;col<axesX.length;col++){
  const vertex=row*axesX.length+col;positions[vertex*3]=axesX[col];positions[vertex*3+1]=-axesZ[row];normalsData[vertex*3+2]=1;
  if(row<axesZ.length-1&&col<axesX.length-1){const next=vertex+axesX.length;indices[cursor++]=vertex;indices[cursor++]=next;indices[cursor++]=vertex+1;indices[cursor++]=vertex+1;indices[cursor++]=next;indices[cursor++]=next+1;}
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normalsData,3));geometry.setIndex(new THREE.BufferAttribute(indices,1));
 return geometry;
}

export function createWater(grid:WaterGrid=FINE_GRID,churn:THREE.Texture|null=null,options:WaterQualityOptions={}){
 let solver=new CoherentWater(grid,options);
 const normals=new THREE.DataTexture(new Uint8Array([128,128,255,255]),1,1);normals.needsUpdate=true;

 const ripples = new RippleField(grid.sizeX, grid.sizeZ);

 const reflectionSize=options.reflectionSize??1024;
 const transmissionSize=options.transmissionSize??1024;
 const mesh=new Water(buildWaterGeometry(grid,options),{
  textureWidth:reflectionSize,textureHeight:reflectionSize,waterNormals:normals,
  sunDirection:SUN_DIRECTION.clone(),sunColor:0xffb066,waterColor:0x132531,
  distortionScale:.35,fog:false
 });
 mesh.rotation.x=-Math.PI/2;
 const material=mesh.material;
 const transmission=new THREE.WebGLRenderTarget(transmissionSize,transmissionSize,{depthTexture:new THREE.DepthTexture(transmissionSize,transmissionSize)});
 Object.assign(material.uniforms,{
  heightState:{value:solver.texture},
  gridSpacing:{value:new THREE.Vector2(grid.dx,grid.dz)},
  fieldStrength:{value:1},
  churnMap:{value:churn},
  transmission:{value:transmission.texture},
  transmissionDepth:{value:transmission.depthTexture},
  cameraRange:{value:new THREE.Vector2(.01,180)},
  surfaceInspection:{value:0},
  domainSize:{value:new THREE.Vector2(grid.sizeX,grid.sizeZ)},
  uTime:{value:0},
  ...ripples.uniforms,
  uWaterScatter:{value:new THREE.Vector3(0.011,0.026,0.038)},
  uRimCatch:{value:new THREE.Vector3(0.42,0.25,0.13)},
  uFoamDark:{value:new THREE.Vector3(0.34,0.34,0.42)},
  uFoamLit:{value:new THREE.Vector3(1.04,0.74,0.52)},
  uFogBase:{value:new THREE.Vector3(0.49,0.32,0.32)},
  uFogSun:{value:new THREE.Vector3(0.84,0.49,0.32)},
  uRainIntensity:{value:0},
  uBreezeScale:{value:1},
  uFogRange:{value:new THREE.Vector2(34.0,152.0)},
 });

 const localHeightGLSL=`uniform sampler2D heightState;uniform vec2 domainSize;uniform float fieldStrength;
 float localHeight(vec2 point){if(fieldStrength<=0.0)return 0.0;vec2 coord=vec2(point.x/domainSize.x,point.y/domainSize.y+.5);if(any(lessThan(coord,vec2(0.0)))||any(greaterThan(coord,vec2(1.0))))return 0.0;return texture2D(heightState,coord).r*fieldStrength;}`;
 const rippleGLSL=localHeightGLSL+rippleShader+`uniform vec2 gridSpacing;uniform float surfaceInspection;
 uniform vec3 uWaterScatter,uRimCatch,uFoamDark,uFoamLit,uFogBase,uFogSun;
 uniform float uRainIntensity,uBreezeScale;uniform vec2 uFogRange;
 `;

 material.vertexShader=material.vertexShader
  .replace('void main() {',localHeightGLSL+'\nvarying vec4 transmissionCoord;\nvoid main() {\nvec2 wPt=vec2(position.x,-position.y); vec3 displaced=position; displaced.z=localHeight(wPt);')
  .replaceAll('vec4( position, 1.0 )','vec4( displaced, 1.0 )')
  .replace('gl_Position = projectionMatrix * mvPosition;','gl_Position = projectionMatrix * mvPosition; transmissionCoord=gl_Position;');
 material.fragmentShader=material.fragmentShader
  .replace('void main() {',rippleGLSL+`
 float surfaceGrain(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec4 k=vec4(0.,1.,127.,128.)+i.x+127.*i.y;
  vec4 h=fract(sin(mod(k,8192.))*4375.47);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
 }
 float breezeBand(vec2 k, vec2 pixelX, vec2 pixelY){
  return resolvedWave(max(abs(dot(k,pixelX)),abs(dot(k,pixelY))));
 }
 vec2 breezeSlope(vec2 p, float t, vec2 pixelX, vec2 pixelY){
  // Dual-direction non-collinear cross-swell + 2D capillary shimmer (band-limited per pixel)
  vec2 k1=vec2(1.65,1.15), k2=vec2(2.85,-1.75);
  vec2 k3=vec2(-2.10,3.35), k4=vec2(4.60,3.10);
  vec2 k5=vec2(8.40,-6.20), k6=vec2(-7.10,-9.30);
  vec2 s1=breezeBand(k1,pixelX,pixelY)*k1*cos(dot(p,k1)+t*1.12)*0.44
         +breezeBand(k2,pixelX,pixelY)*k2*cos(dot(p,k2)-t*0.92)*0.34;
  vec2 s2=breezeBand(k3,pixelX,pixelY)*k3*cos(dot(p,k3)+t*1.38)*0.24
         +breezeBand(k4,pixelX,pixelY)*k4*cos(dot(p,k4)-t*1.65)*0.16;
  vec2 s3=breezeBand(k5,pixelX,pixelY)*k5*cos(dot(p,k5)+t*2.25)*0.075
         +breezeBand(k6,pixelX,pixelY)*k6*cos(dot(p,k6)-t*2.05)*0.065;
  return (s1+s2+s3)*(0.0024*uBreezeScale);
 }
 vec2 rainLayerSlope(vec2 p, float t, float scale, float speed){
  vec2 sp = p * scale;
  vec2 cell = floor(sp);
  vec2 f = fract(sp);
  vec2 acc = vec2(0.0);
  for(int oy=-1;oy<=1;oy++){
   for(int ox=-1;ox<=1;ox++){
    vec2 c = cell + vec2(float(ox), float(oy));
    float h1 = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453);
    float h2 = fract(sin(dot(c, vec2(269.5, 183.3))) * 43758.5453);
    float cycle = t * speed + h1 * 6.2831;
    float age = fract(cycle);
    float id = floor(cycle);
    vec2 jitter = vec2(
     fract(sin(dot(c + id * 1.37, vec2(41.2, 89.7))) * 43758.5453),
     fract(sin(dot(c + id * 2.19, vec2(73.4, 29.1))) * 43758.5453)
    );
    vec2 center = vec2(float(ox), float(oy)) + 0.16 + jitter * 0.68;
    vec2 rel = f - center;
    float dist = length(rel);
    float radius = age * 0.58;
    float band = dist - radius;
    float env = exp(-band * band * 260.0) * (1.0 - age) * smoothstep(0.0, 0.08, age);
    if(env > 0.002 && dist > 0.004){
     float wave = sin(band * 46.0) * env;
     acc += (rel / dist) * wave * (0.45 + 0.55 * h2);
    }
   }
  }
  return acc;
 }
 vec2 rainRippleSlope(vec2 p, float t, float distToCam){
  if(uRainIntensity <= 0.01) return vec2(0.0);
  float lod = 1.0 - smoothstep(14.0, 48.0, distToCam);
  if(lod <= 0.005) return vec2(0.0);
  vec2 r1 = rainLayerSlope(p, t, 1.45, 0.95);
  vec2 r2 = rainLayerSlope(p + vec2(17.3, 9.1), t + 0.43, 2.35, 1.30);
  return (r1 * 0.65 + r2 * 0.45) * (0.048 * uRainIntensity * lod);
 }
 `+'uniform mat4 textureMatrix; uniform sampler2D churnMap; uniform sampler2D transmission; uniform sampler2D transmissionDepth; uniform vec2 cameraRange; uniform float uTime; varying vec4 transmissionCoord;\nvoid main() {')
  .replace('vec3 surfaceNormal = normalize( noise.xzy * vec3( 1.5, 1.0, 1.5 ) );',`vec2 spacing=gridSpacing;
 vec2 point=worldPosition.xz;
 float camDistNow=length(cameraPosition-worldPosition.xyz);
 vec2 screenUV=transmissionCoord.xy/transmissionCoord.w*.5+.5;
 float rawBedDepth=texture2D(transmissionDepth,clamp(screenUV,vec2(.001),vec2(.999))).r;
 float rawBedDist=cameraRange.x*cameraRange.y/(cameraRange.y-rawBedDepth*(cameraRange.y-cameraRange.x));
 float surfaceDistance=cameraRange.x*cameraRange.y/(cameraRange.y-gl_FragCoord.z*(cameraRange.y-cameraRange.x));
 float rawDepth=clamp(rawBedDist-surfaceDistance,0.0,8.0);
 vec2 gradient=vec2(localHeight(point+vec2(spacing.x,0.0))-localHeight(point-vec2(spacing.x,0.0)),localHeight(point+vec2(0.0,spacing.y))-localHeight(point-vec2(0.0,spacing.y)))/(2.0*spacing);
 vec2 pixelX=dFdx(point), pixelY=dFdy(point);
 vec3 ripple=surfaceInspection>0.5 ? vec3(0.0) : dispersiveRipples(point,pixelX,pixelY);
 float shoreCalm=mix(smoothstep(0.02,0.35,rawDepth),1.0,surfaceInspection);
 float ripplePriority=1.0/(1.0+14.0*length(ripple.xy));
 vec2 calmWind=breezeSlope(point,uTime,pixelX,pixelY)*(1.0-surfaceInspection)*shoreCalm*ripplePriority;
 vec2 rainSlope=rainRippleSlope(point,uTime,camDistNow)*(1.0-surfaceInspection);
 vec2 baseSlope=gradient+rainSlope;
 vec2 totalSlope=baseSlope+ripple.xy+calmWind;
 vec3 surfaceNormal=normalize(vec3(-totalSlope.x,1.0,-totalSlope.y));`)
  .replace('mirrorCoord.xy / mirrorCoord.w + distortion','reflectionUV')
  .replace('vec3 reflectionSample =',`vec4 ray=textureMatrix*vec4(reflect(-eyeDirection,surfaceNormal),0.0);
 vec2 reflectionUV=ray.w>0.001?clamp(ray.xy/ray.w,vec2(.001),vec2(.999)):mirrorCoord.xy/mirrorCoord.w;
 vec3 reflectionSample =`)
  .replace('float rf0 = 0.3;','float rf0 = 0.0204;')
  .replace('sunLight( surfaceNormal, eyeDirection, 100.0, 2.0, 0.5, diffuseLight, specularLight );',`vec3 halfDirection=normalize(sunDirection+eyeDirection);
 float viewCosine=max(dot(surfaceNormal,eyeDirection),.001);
 float lightCosine=max(dot(surfaceNormal,sunDirection),0.0);
 float halfCosine=max(dot(surfaceNormal,halfDirection),0.0);
 float sunFresnel=.0204+.9796*pow(1.0-max(dot(eyeDirection,halfDirection),0.0),5.0);
 vec3 baseNormal=normalize(vec3(-baseSlope.x,1.0,-baseSlope.y));
 vec3 normalDx=dFdx(baseNormal), normalDy=dFdy(baseNormal);
 float variance=min(0.018, ripple.z + 0.35*(dot(normalDx,normalDx)+dot(normalDy,normalDy)));
 float exponent=1.0/(1.0/520.0+variance);
 float tightCore=pow(halfCosine,exponent);
 float midGlint=pow(halfCosine,96.0);
 float warmSheen=pow(halfCosine,24.0);
 float sp1=surfaceGrain(vec2(point.x*3.8+uTime*0.45,point.y*1.35-uTime*0.28));
 float sp2=surfaceGrain(vec2(point.x*11.5-uTime*0.72,point.y*4.2+uTime*0.52));
 float sparkle=mix(0.28,1.35,smoothstep(0.32,0.86,0.58*sp1+0.42*sp2));
 float rippleBoost=1.0+1.8*smoothstep(0.008,0.09,length(ripple.xy));
 float geom=sunFresnel*smoothstep(0.0,0.08,lightCosine)*(0.45+0.55*smoothstep(0.02,0.25,viewCosine));
 float rawSpec=(tightCore*1.45*sparkle*rippleBoost + midGlint*0.32*sparkle + warmSheen*0.07)*geom;
 float softSpec=rawSpec/(1.0+rawSpec*0.85);
 vec3 glintTint=mix(sunColor,mix(sunColor,vec3(1.0),0.26),smoothstep(0.42,1.10,softSpec));
 specularLight=glintTint*softSpec;`)
  .replace('vec3 outgoingLight = albedo;',`vec2 bend=(mat3(viewMatrix)*(surfaceNormal-vec3(0.,1.,0.))).xy;
 float refractScale=0.055*smoothstep(0.0,0.24,rawDepth);
 vec2 refractedUV=clamp(screenUV-bend*refractScale,vec2(.001),vec2(.999));
 float bedDepth=texture2D(transmissionDepth,refractedUV).r;
 float bedDistance=cameraRange.x*cameraRange.y/(cameraRange.y-bedDepth*(cameraRange.y-cameraRange.x));
 // Guard against refracting dry shore pixels above the waterline
 if(bedDistance < surfaceDistance - 0.01){
  refractedUV=clamp(screenUV,vec2(.001),vec2(.999));
  bedDistance=rawBedDist;
 }
 vec3 transmitted=texture2D(transmission,refractedUV).rgb;
 float depth=clamp(bedDistance-surfaceDistance,0.0,8.0);
 vec3 absorption=exp(-vec3(2.85,1.62,1.38)*depth);
 float shallowFactor=(1.0-smoothstep(0.04,1.35,depth))*(1.0-surfaceInspection);
 vec3 shallowScatter=uWaterScatter*1.65+sunColor*vec3(0.012,0.026,0.030);
 vec3 waterScatter=mix(uWaterScatter,shallowScatter,shallowFactor*0.55);
 vec3 bed=transmitted*absorption+waterScatter*(1.0-absorption);
 bed=mix(bed,uWaterScatter,surfaceInspection);
 vec2 wetUV=vec2(point.x/domainSize.x,point.y/domainSize.y+.5);
 float opticalDepth=0.;
 if(all(greaterThanEqual(wetUV,vec2(0.)))&&all(lessThanEqual(wetUV,vec2(1.))))opticalDepth=texture2D(churnMap,wetUV).r;
 // Crisp Fresnel reflection with soft shoreline edge feathering and landmark occlusion on sun glint
 float edgeReflect=reflectance*mix(smoothstep(0.0,0.035,depth),1.0,surfaceInspection);
 float reflLuma=dot(reflectionSample,vec3(0.2126,0.7152,0.0722));
 float skyOpen=mix(smoothstep(0.10,0.56,reflLuma),1.0,surfaceInspection);
 vec3 outgoingLight=mix(bed,reflectionSample,edgeReflect)+specularLight*skyOpen;
 // Delicate organic shoreline contact meniscus where water meets wet gravel
 float shoreBand=smoothstep(0.002,0.024,depth)*(1.0-smoothstep(0.032,0.14,depth));
 if(shoreBand>0.005 && surfaceInspection<0.5){
  float sg1=surfaceGrain(point*18.5+vec2(uTime*0.22,-uTime*0.16));
  float sg2=surfaceGrain(point*54.0-vec2(uTime*0.35,uTime*0.28));
  float meniscus=shoreBand*smoothstep(0.42,0.86,0.65*sg1+0.35*sg2)*0.34;
  vec3 meniscusCol=mix(uFoamDark,uFoamLit,0.45+0.55*lightCosine);
  outgoingLight=mix(outgoingLight,meniscusCol,meniscus);
 }
 // Subtle directional rim catch on steep ripple crests
 float rippleSlopeMag=length(ripple.xy);
 if(rippleSlopeMag>0.008){
  float rimCatch=pow(max(0.0,dot(surfaceNormal,sunDirection)),1.2)*smoothstep(0.008,0.16,rippleSlopeMag);
  outgoingLight+=uRimCatch*rimCatch*(0.25+0.75*reflectance);
 }
 if(opticalDepth>.002){
  float coarse=surfaceGrain(point*27.+.8*gradient);
  float detail=surfaceGrain(point*91.+coarse*2.);
  float breakup=smoothstep(.04,.95,.66*coarse+.34*detail);
  float coverage=(1.-exp(-opticalDepth*(.55+1.85*breakup)))*(.26+.74*breakup);
  float sunCatch=0.35+0.65*pow(max(0.0,dot(surfaceNormal,sunDirection)),0.7);
  vec3 foamColor=mix(uFoamDark,uFoamLit,sunCatch);
  outgoingLight=mix(outgoingLight,foamColor,coverage*.78);
 }
 // Soft atmospheric horizon blend over distant lake
 float viewDist=length(cameraPosition-worldPosition.xyz);
 float horizonFog=smoothstep(uFogRange.x,uFogRange.y,viewDist)*(1.0-surfaceInspection);
 vec3 fogCol=mix(uFogBase,uFogSun,pow(max(0.0,dot(-eyeDirection,sunDirection)),2.2));
 outgoingLight=mix(outgoingLight,fogCol,horizonFog*0.86);`);
 let transmissionHidden:THREE.Object3D[]=[];
 const reflection=mesh.onBeforeRender;
 mesh.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
  reflection.call(this,renderer,scene,camera,geometry,material,group);
  const target=renderer.getRenderTarget();const visible=mesh.visible;mesh.visible=false;
  const saved=transmissionHidden.map(o=>o.visible);
  for(const o of transmissionHidden)o.visible=false;
  renderer.setRenderTarget(transmission);renderer.clear();renderer.render(scene,camera);
  for(let i=0;i<transmissionHidden.length;i++)transmissionHidden[i].visible=saved[i];
  renderer.setRenderTarget(target);mesh.visible=visible;
 };
 let generation=-1, sleeping=false;
 return {
  mesh,
  get solver(){return solver;},
  setQuality(nextGrid: WaterGrid, nextOptions: WaterQualityOptions) {
   const nextSolver=new CoherentWater(nextGrid,nextOptions);
   const nextGeometry=buildWaterGeometry(nextGrid,nextOptions);
   solver.dispose();
   mesh.geometry.dispose();
   solver=nextSolver;
   mesh.geometry=nextGeometry;
   generation=-1;
   material.uniforms.heightState.value=solver.texture;
   material.uniforms.domainSize.value.set(nextGrid.sizeX,nextGrid.sizeZ);
   material.uniforms.gridSpacing.value.set(nextGrid.dx,nextGrid.dz);
   const reflections=nextOptions.reflectionSize??1024;
   const refractions=nextOptions.transmissionSize??1024;
   const reflectionTexture=material.uniforms.mirrorSampler.value as THREE.Texture;
   reflectionTexture.renderTarget?.setSize(reflections,reflections);
   transmission.setSize(refractions,refractions);
  },
  setTime(time:number){material.uniforms.uTime.value=time;},
  applyTheme(theme:SceneTheme){
   material.uniforms.sunDirection.value.copy(themeSunDirection(theme));
   material.uniforms.sunColor.value.set(theme.water.sunColor);
   material.uniforms.waterColor.value.set(theme.water.waterColor);
   material.uniforms.uWaterScatter.value.set(...theme.water.scatter);
   material.uniforms.uRimCatch.value.set(...theme.water.rimCatch);
   material.uniforms.uFoamDark.value.set(...theme.water.foamDark);
   material.uniforms.uFoamLit.value.set(...theme.water.foamLit);
   material.uniforms.uFogBase.value.set(...theme.water.fogBase);
   material.uniforms.uFogSun.value.set(...theme.water.fogSun);
  },
  applyWeather(weather:WeatherPreset){
   material.uniforms.uRainIntensity.value=weather.rainIntensity;
   material.uniforms.uBreezeScale.value=weather.breezeScale;
   material.uniforms.uFogRange.value.set(34.0*weather.fogNearScale,152.0*weather.fogFarScale);
  },
  setTransmissionHidden(objects:THREE.Object3D[]){transmissionHidden=objects;},
  updateRipples(packets:readonly RipplePacket[],time:number){ripples.update(packets,time);},
  update(renderer:WaterRenderer,ticks:WaterTick[],version:number,strength=1){
   const resting=strength===0;
   const reset=version!==generation||resting&&!sleeping;
   if(reset){solver.clear(renderer);generation=version;}
   if(!resting)for(const tick of ticks)solver.step(renderer,tick,false);
   if(reset||!resting&&ticks.length){solver.updateNormals(renderer);solver.updateCaustics(renderer);}
   sleeping=resting;
   ticks.length=0;
   material.uniforms.heightState.value=solver.texture;
   material.uniforms.fieldStrength.value=strength;
  }
 };
}
