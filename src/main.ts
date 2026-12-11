import { installEs2017Compat } from './adapters/es2017-compat';
import { isCompactMobileWeb, isXhsMinitool } from './adapters/runtime-profile';
import {
    hydrateXhsStorage,
    setXhsKeepScreenOn,
    syncXhsWindowInsets,
} from './adapters/xhs-bridge';
import './ui/style.css';
import { boot } from './app/bootstrap';

installEs2017Compat();

const XHS_STORAGE_KEYS = [
    'stone-skipping-best-v1',
    'stone-skipping-box-v1',
    'stone-skipping-theme-v1',
    'stone-skipping-weather-v1',
    'stone-skipping-muted-v1',
];

function bindXhsContainerLifecycle() {
    void syncXhsWindowInsets();
    void setXhsKeepScreenOn(true);
    window.addEventListener('resize', () => {
        void syncXhsWindowInsets();
    });
    document.addEventListener('visibilitychange', () => {
        void setXhsKeepScreenOn(!document.hidden);
    });
    window.addEventListener('pagehide', () => {
        void setXhsKeepScreenOn(false);
    });
}

if (isXhsMinitool) {
    document.title = '掠水';
    document.body.classList.add('xhs-mode');
    bindXhsContainerLifecycle();
    void hydrateXhsStorage(XHS_STORAGE_KEYS).finally(() => boot());
} else {
    document.body.classList.toggle('mobile-web-mode', isCompactMobileWeb());
    boot();
}
