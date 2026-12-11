import * as THREE from 'three';
import type { Session } from './session';

export function mountWaterProbe(
    canvas: HTMLCanvasElement,
    camera: THREE.PerspectiveCamera,
    session: Session,
    onToggle: (enabled: boolean) => void,
    onPoke: () => void,
) {
    const label = document.createElement('label');
    label.className = 'mouse-water-toggle';
    label.innerHTML = '<input type="checkbox" id="mouse-water"> 鼠标拨水验证 · 拖动连续水面';
    document.querySelector('.actions')!.after(label);
    const input = label.querySelector<HTMLInputElement>('input')!;
    input.onchange = () => onToggle(input.checked);

    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    for (const kind of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) {
        canvas.addEventListener(kind, pointer => {
            if (!input.checked) return;
            pointer.stopImmediatePropagation();
            if (kind === 'pointerup' || kind === 'pointercancel') {
                session.mouse = undefined;
                return;
            }
            if (kind === 'pointermove' && !pointer.buttons) return;
            const box = canvas.getBoundingClientRect();
            const pointOnCanvas = new THREE.Vector2(
                (pointer.clientX - box.left) / box.width * 2 - 1,
                1 - (pointer.clientY - box.top) / box.height * 2,
            );
            ray.setFromCamera(pointOnCanvas, camera);
            const point = ray.ray.intersectPlane(plane, new THREE.Vector3());
            if (!point) return;
            session.mouse = { x: point.x, z: point.z, y: 0, radius: 0.22, depth: 0.075 };
            session.paused = false;
            onPoke();
            canvas.setPointerCapture(pointer.pointerId);
        }, true);
    }
    return input;
}
