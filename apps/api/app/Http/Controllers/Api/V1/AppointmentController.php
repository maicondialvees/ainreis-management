<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Client;
use App\Models\Service;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AppointmentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $date = $request->query('date');
        $status = $request->query('status');

        $appointments = Appointment::query()
            ->with(['client:id,name,phone', 'service:id,name,duration_minutes,price', 'user:id,name'])
            ->where('tenant_id', $tenantId)
            ->when($date, fn ($q) => $q->whereDate('starts_at', $date))
            ->when($status, fn ($q) => $q->where('status', $status))
            ->orderBy('starts_at')
            ->get();

        return response()->json(['data' => $appointments]);
    }

    public function store(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $data = $request->validate([
            'client_id' => ['required', 'uuid'],
            'service_id' => ['required', 'uuid'],
            'user_id' => ['nullable', 'integer'],
            'starts_at' => ['required', 'date'],
            'notes' => ['nullable', 'string'],
        ]);

        // Garante isolamento: cliente e servico precisam pertencer ao tenant atual
        $client = Client::query()->where('tenant_id', $tenantId)->findOrFail($data['client_id']);
        $service = Service::query()->where('tenant_id', $tenantId)->findOrFail($data['service_id']);

        $startsAt = Carbon::parse($data['starts_at']);
        $endsAt = $startsAt->copy()->addMinutes((int) $service->duration_minutes);

        $appointment = Appointment::create([
            'tenant_id' => $tenantId,
            'client_id' => $client->id,
            'service_id' => $service->id,
            'user_id' => $data['user_id'] ?? $request->user()?->id,
            'starts_at' => $startsAt,
            'ends_at' => $endsAt,
            'price' => $service->price,
            'status' => 'scheduled',
            'notes' => $data['notes'] ?? null,
        ]);

        return response()->json([
            'message' => 'Agendamento criado com sucesso.',
            'data' => $appointment->load(['client:id,name,phone', 'service:id,name,duration_minutes,price', 'user:id,name']),
        ], 201);
    }

    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $appointment = Appointment::query()
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $data = $request->validate([
            'status' => ['required', 'in:scheduled,confirmed,completed,done,cancelled,canceled'],
            'notes' => ['nullable', 'string'],
        ]);

        $appointment->update($data);

        return response()->json([
            'message' => 'Status do agendamento atualizado.',
            'data' => $appointment,
        ]);
    }
}