import '../css/app.css';

import { createInertiaApp, router } from '@inertiajs/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Echo from 'laravel-echo';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import Pusher from 'pusher-js';
import { registerSW } from 'virtual:pwa-register';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { route as routeFn } from 'ziggy-js';
import { initializeTheme } from './hooks/use-appearance';
import PWAInstallPrompt from './components/pwa-install-prompt';

declare global {
    const route: typeof routeFn;

    interface Window {
        Pusher: typeof Pusher;
        reverbConfig?: {
            key?: string;
            host?: string;
            port?: number | string;
            scheme?: string;
        };
    }
}

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';
const queryClient = new QueryClient();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener(
        'load',
        () => {
            registerSW({
                immediate: true,
                onRegisterError: (error: unknown) => console.error('BSAB-SHOP service worker registration failed:', error),
            });
        },
        { once: true },
    );
}

function updateFavicon(logoPath?: string | null) {
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]') ?? document.createElement('link');
    const faviconUrl = logoPath ? (logoPath.startsWith('http') || logoPath.startsWith('/') ? logoPath : `/storage/${logoPath}`) : '/favicon.png';

    favicon.rel = 'icon';
    favicon.type = logoPath?.toLowerCase().endsWith('.svg') ? 'image/svg+xml' : 'image/png';
    favicon.href = `${faviconUrl}?v=${encodeURIComponent(logoPath || 'default')}`;

    if (!favicon.parentNode) document.head.appendChild(favicon);
}

function FaviconSync({ initialLogoPath }: { initialLogoPath?: string | null }) {
    useEffect(() => {
        updateFavicon(initialLogoPath);

        return router.on('navigate', (event) => {
            const settings = event.detail.page.props.siteSettings as { logo_path?: string | null } | undefined;
            updateFavicon(settings?.logo_path);
        });
    }, [initialLogoPath]);

    return null;
}

function ProductCatalogRealtime() {
    useEffect(() => {
        let echo: Echo | null = null;
        let currentPath = '';

        const updateSubscription = () => {
            const pathname = window.location.pathname;

            if (pathname === currentPath) {
                return;
            }

            currentPath = pathname;
            echo?.leave('public-catalog');
            echo?.disconnect();
            echo = null;

            const isCatalogPage =
                pathname === '/' ||
                pathname === '/marketplace' ||
                pathname === '/customer/products' ||
                pathname.startsWith('/customer/categories/');

            if (!isCatalogPage) {
                return;
            }

            const key = window.reverbConfig?.key || import.meta.env.VITE_REVERB_APP_KEY;
            const host = window.reverbConfig?.host || import.meta.env.VITE_REVERB_HOST;

            if (!key || !host) {
                return;
            }

            window.Pusher = Pusher;

            const scheme = window.reverbConfig?.scheme || import.meta.env.VITE_REVERB_SCHEME;
            const forceTLS = scheme === 'https';
            const port = Number(
                window.reverbConfig?.port || import.meta.env.VITE_REVERB_PORT || (forceTLS ? '443' : '8080'),
            );
            echo = new Echo({
                broadcaster: 'reverb',
                key,
                wsHost: host,
                wsPort: port,
                wssPort: port,
                forceTLS,
                enabledTransports: forceTLS ? ['wss'] : ['ws', 'wss'],
            });

            echo.channel('public-catalog').listen('.catalog.updated', () => {
                router.reload({ preserveScroll: true });
            });
        };

        updateSubscription();
        const removeListener = router.on('navigate', updateSubscription);

        return () => {
            removeListener();
            echo?.leave('public-catalog');
            echo?.disconnect();
        };
    }, []);

    return null;
}

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) => resolvePageComponent(`./pages/${name}.tsx`, import.meta.glob(['./pages/*.tsx', './pages/**/*.tsx'])),
    setup({ el, App, props }) {
        const root = createRoot(el);
        const initialSettings = props.initialPage.props.siteSettings as { logo_path?: string | null } | undefined;
        const initialLogoPath = initialSettings?.logo_path;

        root.render(
            <QueryClientProvider client={queryClient}>
                <FaviconSync initialLogoPath={initialLogoPath} />
                <ProductCatalogRealtime />
                <PWAInstallPrompt />
                <App {...props} />
            </QueryClientProvider>,
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
