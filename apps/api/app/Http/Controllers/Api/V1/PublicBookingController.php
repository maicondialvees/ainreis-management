<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Client;
use App\Models\CompanyProfile;
use App\Models\Service;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicBookingController extends Controller
{
    public function info(string $tenantId): JsonResponse
    {
        $tenant = Tenant::query()->find($tenantId);
        if (!$tenant) {
            return response()->json(['message' => 'Empresa não encontrada.'], 404);
        }

        $profile = CompanyProfile::query()->where('tenant_id', $tenantId)->first();
        $services = Service::query()
            ->where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get(['id', 'name', 'duration_minutes', 'price']);

        return response()->json([
            'company' => [
                'id' => $tenant->id,
                'name' => $profile?->name ?: $tenant->name,
                'phone' => $profile?->phone,
                'address' => $profile?->address,
                'logo_data' => $profile?->logo_data,
            ],
            'services' => $services,
        ]);
    }

    public function book(Request $request, string $tenantId): JsonResponse
    {
        $tenant = Tenant::query()->find($tenantId);
        if (!$tenant) {
            return response()->json(['message' => 'Empresa não encontrada.'], 404);
        }

        $data = $request->validate([
            'service_id' => ['required', 'uuid'],
            'starts_at' => ['required', 'date'],
            'client_name' => ['required', 'string', 'max:160'],
            'client_phone' => ['required', 'string', 'max:40'],
            'client_email' => ['nullable', 'email', 'max:160'],
            'notes' => ['nullable', 'string', 'max:400'],
        ]);

        $service = Service::query()
            ->where('tenant_id', $tenantId)
            ->findOrFail($data['service_id']);

        $client = Client::query()
            ->where('tenant_id', $tenantId)
            ->where('phone', $data['client_phone'])
            ->first();

        if (!$client) {
            $client = Client::create([
                'tenant_id' => $tenantId,
                'name' => $data['client_name'],
                'phone' => $data['client_phone'],
                'email' => $data['client_email'] ?? null,
            ]);
        }

        $start = new \DateTime($data['starts_at']);
        $end = (clone $start)->modify('+' . ((int) ($service->duration_minutes ?: 30)) . ' minutes');

        $appt = Appointment::create([
            'tenant_id' => $tenantId,
            'client_id' => $client->id,
            'service_id' => $service->id,
            'starts_at' => $start->format('Y-m-d H:i:s'),
            'ends_at' => $end->format('Y-m-d H:i:s'),
            'price' => $service->price,
            'status' => 'scheduled',
            'notes' => $data['notes'] ?? null,
        ]);

        return response()->json([
            'message' => 'Agendamento confirmado com sucesso!',
            'data' => [
                'id' => $appt->id,
                'service' => $service->name,
                'starts_at' => $appt->starts_at,
                'price' => $service->price,
            ],
        ], 201);
    }
}