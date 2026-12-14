<?php

namespace App\Models;

use App\Support\StorefrontBroadcast;
use App\Support\StorefrontCache;
use Illuminate\Database\Eloquent\Model;

class Category extends Model
{
    protected $fillable = ['parent_id', 'name', 'slug', 'image'];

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

    public function parent()
    {
        return $this->belongsTo(Category::class, 'parent_id');
    }

    public function children()
    {
        return $this->hasMany(Category::class, 'parent_id');
    }

    public function products()
    {
        return $this->hasMany(Product::class);
    }

    public function vouchers()
    {
        return $this->belongsToMany(Voucher::class, 'voucher_categories')->withTimestamps();
    }
}
