import { parseSnapshot, type ThrowSnapshot } from '../simulation/launch-randomness';
import type { mountLaunchPanel } from '../ui/launch-panel';
import type { Session } from './session';

export function mountSnapshotControls(
    session: Session,
    fields: ReturnType<typeof mountLaunchPanel>['fields'],
    onReplay: () => void,
) {
    const textarea = document.querySelector<HTMLTextAreaElement>('#snapshot')!;
    const message = document.querySelector<HTMLElement>('#snapshot-message')!;
    const summary = document.querySelector<HTMLElement>('#launch-summary')!;

    document.querySelector<HTMLButtonElement>('#copy-snapshot')!.onclick = async () => {
        try {
            await navigator.clipboard.writeText(JSON.stringify(session.snapshot, null, 2));
            message.textContent = '已复制';
        } catch {
            message.textContent = '请在文本框中全选复制';
        }
    };
    document.querySelector<HTMLButtonElement>('#load-snapshot')!.onclick = () => {
        try {
            session.snapshot = parseSnapshot(textarea.value);
            onReplay();
            message.textContent = '已载入';
        } catch {
            message.textContent = '无效或不匹配的快照';
        }
    };

    return {
        show(snapshot: ThrowSnapshot, stoneName: string) {
            const { seed, temperature, target, sampled } = snapshot;
            textarea.value = JSON.stringify(snapshot, null, 2);
            summary.textContent = `本次 seed ${seed} · T=${temperature.toFixed(2)} · ${stoneName}\n目标 → 实际出手\n`
                + fields.map(([key, label, , , , unit]) =>
                    `${label} ${(target[key] ?? 0).toFixed(3)} → ${(sampled[key] ?? 0).toFixed(3)} ${unit}`,
                ).join('\n');
        },
        clear() {
            textarea.value = '';
            message.textContent = '';
            summary.textContent = '尚未投掷';
        },
    };
}
