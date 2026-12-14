<?php

namespace App\Support;

use App\Events\ProductCatalogChanged;
use Illuminate\Support\Facades\DB;

class StorefrontBroadcast
{
    public function catalogChanged(): void
    {
        DB::afterCommit(fn () => event(new ProductCatalogChanged()));
    }
}
