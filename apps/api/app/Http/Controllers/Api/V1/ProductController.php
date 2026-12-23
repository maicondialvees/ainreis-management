<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends Controller
{
    public function index(): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $products = Product::query()
            ->where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $products]);
    }

    public function store(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'sku' => ['nullable', 'string', 'max:60'],
            'price' => ['required', 'numeric', 'min:0'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $product = Product::create(array_merge($data, [
            'tenant_id' => $tenantId,
            'stock' => $data['stock'] ?? 0,
        ]));

        return response()->json([
            'message' => 'Produto cadastrado com sucesso.',
            'data' => $product,
        ], 201);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $product = Product::query()
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:160'],
            'sku' => ['nullable', 'string', 'max:60'],
            'price' => ['sometimes', 'numeric', 'min:0'],
            'stock' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $product->update($data);

        return response()->json([
            'message' => 'Produto atualizado com sucesso.',
            'data' => $product,
        ]);
    }

    public function destroy(string $id): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $product = Product::query()
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $product->delete();

        return response()->json(['message' => 'Produto removido com sucesso.']);
    }
}