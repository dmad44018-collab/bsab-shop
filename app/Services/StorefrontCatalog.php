<?php

namespace App\Services;

use App\Models\Category;
use App\Models\Product;
use App\Models\Wishlist;
use App\Support\StorefrontCache;

class StorefrontCatalog
{
    public function __construct(private readonly StorefrontCache $cache) {}

    public function categories(bool $withPublishedProductCount = false): array
    {
        $key = $withPublishedProductCount ? 'categories:with-published-count' : 'categories';

        return $this->cache->remember($key, function () use ($withPublishedProductCount): array {
            $query = Category::query();

            if ($withPublishedProductCount) {
                $query->withCount(['products' => fn ($products) => $products->published()]);
            }

            return $query->orderBy('name')
                ->get($withPublishedProductCount ? ['id', 'name', 'slug', 'image'] : ['id', 'name', 'slug'])
                ->toArray();
        });
    }

    public function products(?int $userId = null): array
    {
        $products = $this->cache->remember('products', fn (): array => Product::published()
            ->with(['shop:id,name', 'category:id,name,slug', 'images' => fn ($query) => $query->where('is_primary', true)->limit(1)])
            ->withSum(['variants as active_variant_stock' => fn ($query) => $query->where('is_active', true)], 'stock_quantity')
            ->withAvg('reviews', 'rating')
            ->withCount('reviews')
            ->latest()
            ->get()
            ->map(function (Product $product): array {
                $variantStock = $product->active_variant_stock;
                $availableStock = $variantStock !== null ? (int) $variantStock : 0;

                return array_merge($product->toArray(), [
                    'average_rating' => $product->reviews_avg_rating ? round((float) $product->reviews_avg_rating, 1) : 0,
                    'review_count' => (int) $product->reviews_count,
                    'available_stock' => $availableStock,
                    'is_out_of_stock' => $availableStock < 1,
                    'is_favorited' => false,
                ]);
            })
            ->all());

        if ($userId === null || $products === []) {
            return $products;
        }

        $favoriteIds = Wishlist::query()
            ->where('user_id', $userId)
            ->whereIn('product_id', array_column($products, 'id'))
            ->pluck('product_id')
            ->map(static fn ($id): int => (int) $id)
            ->all();

        return array_map(
            fn (array $product): array => array_merge($product, [
                'is_favorited' => in_array((int) $product['id'], $favoriteIds, true),
            ]),
            $products,
        );
    }

    public function categoryProducts(int $categoryId): array
    {
        return $this->cache->remember("category:{$categoryId}:products", fn (): array => Product::published()
            ->where('category_id', $categoryId)
            ->with(['shop:id,name', 'category:id,name,slug', 'images' => fn ($query) => $query->where('is_primary', true)->limit(1)])
            ->latest()
            ->get()
            ->toArray());
    }
}
