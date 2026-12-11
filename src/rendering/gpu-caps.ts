import * as THREE from 'three';

export interface GpuRenderCapabilities {
    canRenderFloat: boolean;
    canRenderHalfFloat: boolean;
    postTargetType: THREE.TextureDataType;
    churnFormat: THREE.PixelFormat;
    churnType: THREE.TextureDataType;
}

function canRenderToFloatTarget(renderer: THREE.WebGLRenderer, type: THREE.TextureDataType): boolean {
    const gl = renderer.getContext();
    if (!gl) return false;
    const isWebGL2 = renderer.capabilities.isWebGL2;

    if (type === THREE.FloatType) {
        const hasExt = isWebGL2
            ? renderer.extensions.has('EXT_color_buffer_float') && renderer.extensions.has('OES_texture_float_linear')
            : renderer.extensions.has('OES_texture_float') && renderer.extensions.has('OES_texture_float_linear');
        if (!hasExt) return false;
    } else if (type === THREE.HalfFloatType) {
        const hasExt = isWebGL2
            ? renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
            : renderer.extensions.has('OES_texture_half_float') && renderer.extensions.has('OES_texture_half_float_linear');
        if (!hasExt) return false;
    }

    // Probe actual FBO completeness on low-end mobile WebGL drivers.
    const testTarget = new THREE.WebGLRenderTarget(2, 2, {
        type,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
        stencilBuffer: false,
    });
    const prevTarget = renderer.getRenderTarget();
    let complete = false;
    try {
        renderer.setRenderTarget(testTarget);
        complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    } catch {
        complete = false;
    } finally {
        renderer.setRenderTarget(prevTarget);
        testTarget.dispose();
    }
    return complete;
}

export function detectGpuCapabilities(renderer: THREE.WebGLRenderer): GpuRenderCapabilities {
    const canRenderFloat = canRenderToFloatTarget(renderer, THREE.FloatType);
    const canRenderHalfFloat = canRenderFloat || canRenderToFloatTarget(renderer, THREE.HalfFloatType);
    return {
        canRenderFloat,
        canRenderHalfFloat,
        postTargetType: canRenderHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
        churnFormat: canRenderHalfFloat ? THREE.RedFormat : THREE.RGBAFormat,
        churnType: canRenderHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    };
}
