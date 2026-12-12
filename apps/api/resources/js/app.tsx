import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';

import { colors } from './colors';

void createInertiaApp({
    serverHead: true,
    progress: {
        color: colors.esmeralda,
    },
});

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}
