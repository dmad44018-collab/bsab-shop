<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\Shop;
use App\Models\SiteSetting;
use App\Models\User;
use App\Models\Wishlist;
use App\Services\StorefrontCatalog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StorefrontCatalogCacheTest extends TestCase
{
    use RefreshDatabase;

    public function test_product_cache_is_invalidated_on_catalog_changes_and_favorites_are_per_user(): void
    {
        $customer = User::factory()->create();
        $firstProduct = $this->makeProduct('First product');
        $catalog = app(StorefrontCatalog::class);

        $this->assertFalse($catalog->products($customer->id)[0]['is_favorited']);

        Wishlist::create([
            'user_id' => $customer->id,
            'product_id' => $firstProduct->id,
        ]);
        $this->assertTrue($catalog->products($customer->id)[0]['is_favorited']);
        $this->assertFalse($catalog->products()[0]['is_favorited']);

        $secondProduct = $this->makeProduct('Second product');
        $productIds = array_column($catalog->products(), 'id');

        $this->assertEqualsCanonicalizing([$firstProduct->id, $secondProduct->id], $productIds);
    }

    public function test_category_and_homepage_caches_refresh_after_model_updates(): void
    {
        $category = Category::create([
            'name' => 'Original category',
            'slug' => 'original-category',
        ]);
        $catalog = app(StorefrontCatalog::class);

        $this->assertSame('Original category', $catalog->categories()[0]['name']);
        $category->update(['name' => 'Renamed category']);
        $this->assertSame('Renamed category', $catalog->categories()[0]['name']);

        SiteSetting::updateOrCreate(['key' => 'hero_title'], ['value' => 'First title']);
        $this->assertSame('First title', SiteSetting::homeSettings()['hero_title']);
        SiteSetting::updateOrCreate(['key' => 'hero_title'], ['value' => 'Updated title']);
        $this->assertSame('Updated title', SiteSetting::homeSettings()['hero_title']);
    }

    private function makeProduct(string $name): Product
    {
        $seller = User::factory()->create();
        $shop = Shop::create([
            'user_id' => $seller->id,
            'name' => $name.' Shop',
            'slug' => str()->slug($name.'-shop-'.$seller->id),
        ]);
        $category = Category::create([
            'name' => $name.' Category',
            'slug' => str()->slug($name.'-category-'.$seller->id),
        ]);

        return Product::create([
            'shop_id' => $shop->id,
            'category_id' => $category->id,
            'name' => $name,
            'slug' => str()->slug($name.'-'.$seller->id),
            'base_price' => 100,
            'sku' => 'CACHE-'.$seller->id,
            'status' => 'published',
            'is_approved' => true,
        ]);
    }
}
