<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Contracts\Broadcasting\ShouldRescue;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;

class ProductCatalogChanged implements ShouldBroadcastNow, ShouldRescue
{
    public function broadcastOn(): array
    {
        return [new Channel('public-catalog')];
    }

    public function broadcastAs(): string
    {
        return 'catalog.updated';
    }

    public function broadcastWith(): array
    {
        return ['updatedAt' => now()->toIso8601String()];
    }
}
