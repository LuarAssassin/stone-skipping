import { isFiniteNumber, isRecord } from '../data/validation';
import type { Launch } from './physics';
import { isStoneSpec } from './stone-data';
import { validateVisual, type VisualSettings } from './visual-variation';
import type { StoneSpec } from './stones';

export const DEFAULT_TEMPERATURE=1;
export const AMPLITUDES={speed:.035,direction:1.5,elevation:1.5,tilt:1.5,spin:.04};
export interface ThrowSnapshot { version:1; seed:number; temperature:number; target:Launch; sampled:Launch; visual?:VisualSettings; stone?:StoneSpec }
export function sampleThrow(target:Launch,temperature:number,seed:number,stone?:StoneSpec):ThrowSnapshot {
 if(!Number.isFinite(temperature)||temperature<0||temperature>2)throw new RangeError('Temperature must be 0..2');
 if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new RangeError('Seed must be uint32');
 for(const key of Object.keys(AMPLITUDES) as (keyof typeof AMPLITUDES)[])if(!Number.isFinite(target[key]))throw new RangeError('Launch must be finite');
 if(target.roll!==undefined&&(!Number.isFinite(target.roll)||Math.abs(target.roll)>45))throw new RangeError('Invalid roll');
 if(target.speed<=0||Math.abs(target.spin)>100||target.tilt<0||target.tilt>85||Math.abs(target.elevation)>80)throw new RangeError('Invalid launch');
 let state=seed;
 const uniform=()=>{state=(state+0x6d2b79f5)>>>0;let value=state;value=Math.imul(value^(value>>>15),value|1);value^=value+Math.imul(value^(value>>>7),value|61);return ((value^(value>>>14))>>>0)/4294967296;};
 const smooth=()=>((uniform()+uniform()+uniform())*2/3-1)*temperature;
 const sampled:Launch={...target};
 if(temperature>0){
  sampled.speed=target.speed*(1+AMPLITUDES.speed*smooth());
  sampled.direction=target.direction+AMPLITUDES.direction*smooth();
  sampled.elevation=Math.max(-80,Math.min(80,target.elevation+AMPLITUDES.elevation*smooth()));
  sampled.tilt=Math.max(0,Math.min(85,target.tilt+AMPLITUDES.tilt*smooth()));
  sampled.spin=target.spin*(1+AMPLITUDES.spin*smooth());
  if(target.roll!==undefined){
   sampled.roll=Math.max(-45,Math.min(45,target.roll+1.5*smooth()));
  }
 }
 return {version:1,seed,temperature,target:{...target},sampled,...(stone?{stone:{...stone}}:{})};
}
export function replayLaunch(snapshot:ThrowSnapshot):Launch {return {...snapshot.sampled};}

function isLaunch(value: unknown): value is Launch {
    return isRecord(value) && Object.keys(AMPLITUDES).every(key => isFiniteNumber(value[key]))
        && (value.roll === undefined || isFiniteNumber(value.roll));
}

export function parseSnapshot(json:string):ThrowSnapshot {
    const value: unknown = JSON.parse(json);
    if (!isRecord(value) || value.version !== 1) throw new Error('Unsupported snapshot version');
    const { target, sampled, temperature, seed, stone, visual } = value;
    if (!isLaunch(target) || !isLaunch(sampled) || !isFiniteNumber(temperature) || !isFiniteNumber(seed)) {
        throw new Error('Invalid snapshot launch or seed');
    }
    if (stone !== undefined && !isStoneSpec(stone)) throw new Error('Invalid snapshot stone');
    const expected = sampleThrow(target, temperature, seed, stone);
    const keys = Object.keys(AMPLITUDES) as (keyof typeof AMPLITUDES)[];
    if (keys.some(key => expected.sampled[key] !== sampled[key]) || expected.sampled.roll !== sampled.roll) {
        throw new Error('Snapshot sampled launch mismatch');
    }
    if (visual !== undefined) expected.visual = validateVisual(visual);
    return expected;
}
