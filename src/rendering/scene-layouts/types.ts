export type ScenePackId =
    | 'none'
    | 'jiangnan'
    | 'tahoe'
    | 'kyoto'
    | 'nordic'
    | 'lagoon'
    | 'fuji'
    | 'zhangjiajie'
    | 'venice'
    | 'alps'
    | 'nile';

export interface ScenePropPlacement {
    asset: string;
    position: [number, number, number];
    rotationY: number;
    scale: number;
    /** Optional animation behavior on water/wind */
    motion?: 'boat' | 'lotus' | 'willow' | 'ice' | 'static';
    /** Optional warm lantern/window light offset in local coordinates */
    lanternLightOffset?: [number, number, number];
    /** Optional custom lantern color (defaults to warm amber #ffbd69) */
    lanternColor?: string;
    /** Snap Y to shoreElevation(x, z) + offset */
    snapToShore?: number;
}
