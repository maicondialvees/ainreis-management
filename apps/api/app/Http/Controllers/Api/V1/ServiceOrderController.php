<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ServiceOrder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ServiceOrderController extends Controller
{
    public function index(): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $orders = ServiceOrder::query()
            ->where('tenant_id', $tenantId)
            ->orderByDesc('order_number')
            ->get();

        return response()->json(['data' => $orders]);
    }

    public function store(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $data = $request->validate([
            'title' => ['nullable', 'string', 'max:160'],
            'client_name' => ['required', 'string', 'max:160'],
            'client_document' => ['nullable', 'string', 'max:30'],
            'client_phone' => ['nullable', 'string', 'max:40'],
            'client_address' => ['nullable', 'string', 'max:255'],
            'equipment_name' => ['nullable', 'string', 'max:160'],
            'equipment_model' => ['nullable', 'string', 'max:120'],
            'equipment_brand' => ['nullable', 'string', 'max:120'],
            'diagnosis' => ['nullable', 'string'],
            'solution' => ['nullable', 'string'],
            'parts_replaced' => ['nullable', 'string'],
            'service_date' => ['nullable', 'date'],
            'technician' => ['nullable', 'string', 'max:120'],
            'contacts' => ['nullable', 'string', 'max:120'],
            'total_amount' => ['nullable', 'numeric', 'min:0'],
        ]);

        $nextNum = ((int) ServiceOrder::query()->where('tenant_id', $tenantId)->max('order_number')) + 1;

        $order = ServiceOrder::create(array_merge($data, [
            'tenant_id' => $tenantId,
            'order_number' => $nextNum,
            'title' => $data['title'] ?: 'Manutenção Corretiva',
            'total_amount' => $data['total_amount'] ?? 0,
            'status' => 'open',
        ]));

        return response()->json([
            'message' => 'Ordem de Serviço criada com sucesso.',
            'data' => $order,
        ], 201);
    }

    public function destroy(string $id): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        ServiceOrder::query()->where('tenant_id', $tenantId)->findOrFail($id)->delete();
        return response()->json(['message' => 'Ordem de Serviço removida.']);
    }
}