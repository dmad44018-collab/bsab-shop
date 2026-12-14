<?php

namespace App\Support;

use Closure;
use Illuminate\Support\Facades\Cache;

class StorefrontCache
{
    private const VERSION_KEY = 'storefront:cache-version';

    public function remember(string $key, Closure $callback, int $seconds = 60): mixed
    {
        $version = (int) Cache::get(self::VERSION_KEY, 1);

        return Cache::remember(
            "storefront:v{$version}:{$key}",
            now()->addSeconds($seconds),
            $callback,
        );
    }

    public function invalidate(): void
    {
        Cache::add(self::VERSION_KEY, 1, now()->addYears(10));
        Cache::increment(self::VERSION_KEY);
    }
}
