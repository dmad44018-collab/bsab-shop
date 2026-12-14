# bsab-shop

## Railway Redis

The Railway Redis service is intended for storefront catalog and homepage caches, plus short-lived dashboard metrics. In the `bsab-shop` Railway service, reference the Redis service URL with `REDIS_URL=${{Redis.REDIS_URL}}`, set `REDIS_CLIENT=phpredis` and `CACHE_STORE=redis`, and deploy an image built from this repository so the PHP Redis extension is present.

Keep `SESSION_DRIVER=database` and `QUEUE_CONNECTION=database` until their Redis-backed replacements have been configured and tested separately. MySQL remains the primary database.

## Railway Reverb

The storefront broadcasts product catalog changes over Laravel Reverb. Create a separate Railway service from this repository, set `APP_PROCESS=reverb`, and give it a public domain. On the storefront app service, set `BROADCAST_CONNECTION=reverb`. Configure the app and Reverb services with the same `REVERB_APP_ID`, `REVERB_APP_KEY`, and `REVERB_APP_SECRET`; set `REVERB_HOST` to the Reverb public hostname, `REVERB_PORT=443`, `REVERB_SCHEME=https`, and `REVERB_ALLOWED_ORIGINS` to the storefront hostname (without the scheme). Runtime page configuration supplies the public WebSocket settings to the frontend, so no rebuild-time Vite secrets are needed.

Keep `SESSION_DRIVER=database` and `QUEUE_CONNECTION=database`. Reverb runs as its own long-lived service; Redis scaling for Reverb is unnecessary while using a single Reverb instance.
