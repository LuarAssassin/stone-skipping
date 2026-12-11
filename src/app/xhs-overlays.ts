import { isXhsMinitool } from '../adapters/runtime-profile';
import { mountShareCardModal, type ShareCardPayload } from '../ui/share-card';
import { mountXhsSocial } from '../ui/leaderboard-modal';

/** Unified controller for poster share modal and (in XHS MiniTool) leaderboard overlays. */
export function mountXhsOverlays(onBeforeOpenLeaderboard: () => void) {
    const shareModal = mountShareCardModal();
    const social = isXhsMinitool
        ? mountXhsSocial(() => {
            onBeforeOpenLeaderboard();
            shareModal.close();
        })
        : undefined;

    return {
        get isOpen() {
            return shareModal.isOpen || Boolean(social?.isOpen);
        },
        close() {
            shareModal.close();
            social?.close();
        },
        openShare(payload: ShareCardPayload) {
            social?.close();
            void shareModal.open(payload);
        },
        submitScore(skips: number, distance: number) {
            social?.submitScore(skips, distance);
        },
    };
}
