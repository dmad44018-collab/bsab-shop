<?php

namespace App\Models;

use App\Support\StorefrontBroadcast;
use App\Support\StorefrontCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class ProductVariant extends Model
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

    use SoftDeletes;

    protected $fillable = ['product_id', 'name', 'sku', 'price', 'stock_quantity', 'image', 'is_active'];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function product()
    {
        return $this->belongsTo(Product::class);
    }

    public function optionValues()
    {
        return $this->hasMany(VariantOptionValue::class, 'product_variant_id');
    }

    public function inventoryMovements()
    {
        return $this->hasMany(InventoryMovement::class, 'product_variant_id');
    }

    public function vouchers()
    {
        return $this->belongsToMany(Voucher::class, 'voucher_variants', 'product_variant_id', 'voucher_id')->withTimestamps();
    }
}
