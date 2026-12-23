<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Service;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServiceController extends Controller
{
    public function index(): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $services = Service::query()
            ->where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get();

        return response()->json(['data' => $services]);
    }

    public function store(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $data =$request->validate([
            'name' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string'],
            'duration_minutes' => ['sometimes', 'integer', 'min:5', 'max:480'],
            'price' => ['required', 'numeric', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $service = Service::create(array_merge($data, [
            'tenant_id' => $tenantId,
        ]));

        return response()->json([
            'message' => 'Servico criado com sucesso.',
            'data' => $service,
        ], 201);
    }

    public function update(Request $request, string$id): JsonResponse
    {
        $tenantId = app('current_tenant_id');$service = Service::query()
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $data =$request->validate([
            'name' => ['sometimes', 'string', 'max:160'],
            'description' => ['nullable', 'string'],
            'duration_minutes' => ['sometimes', 'integer', 'min:5', 'max:480'],
            'price' => ['sometimes', 'numeric', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $service->update($data);

        return response()->json([
            'message' => 'Servico atualizado com sucesso.',
            'data' => $service,
        ]);
    }

    public function destroy(string $id): JsonResponse
    {
        $tenantId = app('current_tenant_id');$service = Service::query()
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $service->delete();

        return response()->json(['message' => 'Servico removido com sucesso.']);
    }
}