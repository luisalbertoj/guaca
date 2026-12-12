import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';

import { colors } from './colors';

void createInertiaApp({
    serverHead: true,
    // The pages are small: one bundle saves a round trip on each page's first visit.
    pages: { path: './pages', lazy: false },
    progress: {
        color: colors.esmeralda,
    },
});

// The tabs prefetch their pages. Any write (a movement, an account, signing in or out) makes those
// copies stale, so they are dropped before and after it: a balance never shows without the last change.
router.on('before', (event) => {
    if (event.detail.visit.method !== 'get') router.flushAll();
});
router.on('finish', (event) => {
    if (event.detail.visit.method !== 'get') router.flushAll();
});

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}
