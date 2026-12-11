/**
 * Lightweight ES2017 / Chrome 61 WebView compatibility layer.
 * Only patches missing runtime methods used by Three.js or app code.
 */

export function installEs2017Compat() {
    if (typeof globalThis === 'undefined' && typeof window !== 'undefined') {
        Object.defineProperty(window, 'globalThis', {
            value: window,
            configurable: true,
            writable: true,
        });
    }

    if (typeof Promise !== 'undefined' && typeof Promise.prototype.finally !== 'function') {
        Object.defineProperty(Promise.prototype, 'finally', {
            configurable: true,
            writable: true,
            value<T>(this: Promise<T>, onFinally?: (() => unknown) | null): Promise<T> {
                const handler = typeof onFinally === 'function' ? onFinally : () => undefined;
                return this.then(
                    value => Promise.resolve(handler()).then(() => value),
                    reason => Promise.resolve(handler()).then(() => { throw reason; }),
                );
            },
        });
    }

    if (typeof Promise !== 'undefined' && typeof Promise.allSettled !== 'function') {
        Object.defineProperty(Promise, 'allSettled', {
            configurable: true,
            writable: true,
            value<T>(values: Iterable<T | PromiseLike<T>>): Promise<PromiseSettledResult<T>[]> {
                const items = Array.from(values);
                return Promise.all(
                    items.map(item =>
                        Promise.resolve(item).then(
                            (value): PromiseFulfilledResult<T> => ({ status: 'fulfilled', value }),
                            (reason: unknown): PromiseRejectedResult => ({ status: 'rejected', reason }),
                        ),
                    ),
                );
            },
        });
    }

    if (typeof Array.prototype.at !== 'function') {
        Object.defineProperty(Array.prototype, 'at', {
            configurable: true,
            writable: true,
            value<T>(this: readonly T[], index: number): T | undefined {
                const n = Math.trunc(index) || 0;
                const pos = n < 0 ? this.length + n : n;
                return pos >= 0 && pos < this.length ? this[pos] : undefined;
            },
        });
    }

    if (typeof Array.prototype.flatMap !== 'function') {
        Object.defineProperty(Array.prototype, 'flatMap', {
            configurable: true,
            writable: true,
            value<T, U>(this: readonly T[], callback: (value: T, index: number, array: readonly T[]) => U | readonly U[], thisArg?: unknown): U[] {
                const out: U[] = [];
                for (let i = 0; i < this.length; i++) {
                    const mapped = callback.call(thisArg, this[i], i, this);
                    if (Array.isArray(mapped)) out.push(...mapped);
                    else out.push(mapped as U);
                }
                return out;
            },
        });
    }

    if (typeof String.prototype.replaceAll !== 'function') {
        Object.defineProperty(String.prototype, 'replaceAll', {
            configurable: true,
            writable: true,
            value(this: string, search: string | RegExp, replace: string): string {
                if (search instanceof RegExp) {
                    if (!search.global) throw new TypeError('replaceAll requires global RegExp');
                    return this.replace(search, replace);
                }
                return this.split(search).join(replace);
            },
        });
    }

    if (typeof Object.fromEntries !== 'function') {
        Object.defineProperty(Object, 'fromEntries', {
            configurable: true,
            writable: true,
            value<V>(entries: Iterable<readonly [PropertyKey, V]>): Record<string, V> {
                const result: Record<string, V> = {};
                for (const [key, val] of entries) {
                    result[String(key)] = val;
                }
                return result;
            },
        });
    }
}

export function observeResize(element: Element, onResize: () => void): () => void {
    if (typeof ResizeObserver === 'function') {
        const observer = new ResizeObserver(() => onResize());
        observer.observe(element);
        return () => observer.disconnect();
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
        window.removeEventListener('resize', onResize);
        window.removeEventListener('orientationchange', onResize);
    };
}
