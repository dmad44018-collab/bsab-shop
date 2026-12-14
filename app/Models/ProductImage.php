<?php

namespace App\Models;

use App\Support\StorefrontBroadcast;
use App\Support\StorefrontCache;
use Illuminate\Database\Eloquent\Model;

class ProductImage extends Model
{
    protected static function booted(): void
    {
        static::saved(function (): void {
            app(StorefrontCache::class)->invalidate();
            app(StorefrontBroadcast::class)->catalogChanged();
        });
        static::deleted(function (): void {
            app(StorefrontCache::class)->invalidate();
            app(StorefrontBroadcast::class)->catalogChanged();
        });
    }

    protected $fillable = ['product_id', 'path', 'is_primary', 'sort_order'];

    protected function casts(): array
    {
        return ['is_primary' => 'boolean'];
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }
}
