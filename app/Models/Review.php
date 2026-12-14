<?php

namespace App\Models;

use App\Support\StorefrontBroadcast;
use App\Support\StorefrontCache;
use Illuminate\Database\Eloquent\Model;

class Review extends Model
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

    protected $fillable = ['product_id', 'user_id', 'order_item_id', 'rating', 'comment'];

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function orderItem()
    {
        return $this->belongsTo(OrderItem::class);
    }
}
