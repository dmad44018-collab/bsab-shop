<?php

namespace App\Http\Controllers\Api;

use App\Models\Address;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerAddressController
{
    public function store(Request $request): JsonResponse
    {
        $data = $this->validatedAddress($request);
        $address = DB::transaction(function () use ($request, $data) {
            $isDefault = $data['is_default'] ?? ! $request->user()->addresses()->exists();
            if ($isDefault) {
                $request->user()->addresses()->update(['is_default' => false]);
            }

            return $request->user()->addresses()->create([
                ...$data,
                'label' => $data['label'] ?? 'Home',
                'is_default' => $isDefault,
            ]);
        });

        return response()->json(['address' => $address], 201);
    }

    public function update(Request $request, Address $address): JsonResponse
    {
        abort_unless($address->user_id === $request->user()->id, 404);
        $data = $this->validatedAddress($request);

        DB::transaction(function () use ($request, $address, $data) {
            if ($data['is_default'] ?? false) {
                $request->user()->addresses()->where('id', '!=', $address->id)->update(['is_default' => false]);
            }

            $address->update($data);
        });

        return response()->json(['address' => $address->refresh()]);
    }

    private function validatedAddress(Request $request): array
    {
        return $request->validate([
            'label' => ['nullable', 'string', 'max:80'],
            'full_name' => ['required', 'string', 'max:255'],
            'phone' => ['required', 'string', 'max:50'],
            'line1' => ['required', 'string', 'max:255'],
            'barangay' => ['required', 'string', 'max:150'],
            'city' => ['required', 'string', 'in:Hinoba-an'],
            'province' => ['required', 'string', 'in:Negros Occidental'],
            'postal_code' => ['required', 'string', 'max:20'],
            'latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'is_default' => ['sometimes', 'boolean'],
        ], [
            'city.in' => 'Customer addresses must be in Hinoba-an, Negros Occidental.',
            'province.in' => 'Customer addresses must be in Hinoba-an, Negros Occidental.',
        ]);
    }
}
