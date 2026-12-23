<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Client;
use App\Models\CompanyProfile;
use App\Models\ScheduleException;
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
                'work_start' => $profile?->work_start ?: '09:00',
                'work_end' => $profile?->work_end ?: '21:00',
                'slot_interval' => (int) ($profile?->slot_interval ?: 30),
                'work_days' => $profile?->work_days ?: '1,2,3,4,5,6',
            ],
            'services' => $services,
        ]);
    }

    public function slots(Request $request, string $tenantId): JsonResponse
    {
        $dateStr = $request->query('date');
        if (!$dateStr || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateStr)) {
            return response()->json(['message' => 'Informe uma data válida (YYYY-MM-DD).'], 422);
        }

        $profile = CompanyProfile::query()->where('tenant_id', $tenantId)->first();
        $workStart = $profile?->work_start ?: '09:00';
        $workEnd = $profile?->work_end ?: '21:00';
        $interval = (int) ($profile?->slot_interval ?: 30);
        $workDays = array_filter(explode(',', $profile?->work_days ?? '1,2,3,4,5,6'), fn ($v) => $v !== '');

        $exception = ScheduleException::query()
            ->where('tenant_id', $tenantId)
            ->where('date', $dateStr)
            ->first();

        if ($exception) {
            if ($exception->is_closed) {
                return response()->json([
                    'slots' => [],
                    'closed' => true,
                    'reason' => $exception->reason ?: 'Fechado nesta data.',
                ]);
            }
            $workStart = $exception->start_time ?: $workStart;
            $workEnd = $exception->end_time ?: $workEnd;
        } else {
            $dayOfWeek = (string) (new \DateTime($dateStr))->format('w'); // 0=Dom..6=Sab
            if (!in_array($dayOfWeek, $workDays, true)) {
                return response()->json([
                    'slots' => [],
                    'closed' => true,
                    'reason' => 'Não há atendimento neste dia da semana.',
                ]);
            }
        }

        $booked = Appointment::query()
            ->where('tenant_id', $tenantId)
            ->whereDate('starts_at', $dateStr)
            ->where('status', '!=', 'cancelled')
            ->pluck('starts_at')
            ->map(fn ($dt) => (new \DateTime($dt))->format('H:i'))
            ->toArray();

        $now = new \DateTime();
        $cur = new \DateTime("{$dateStr} {$workStart}:00");
        $end = new \DateTime("{$dateStr} {$workEnd}:00");
        $slots = [];

        while ($cur < $end) {
            $hm = $cur->format('H:i');
            if ($cur > $now && !in_array($hm, $booked, true)) {
                $slots[] = $hm;
            }
            $cur->modify("+{$interval} minutes");
        }

        return response()->json([
            'slots' => $slots,
            'closed' => false,
            'interval' => $interval,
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

        $start = new \DateTime($data['starts_at']);
        if ($start <= new \DateTime()) {
            return response()->json(['message' => 'Não é possível agendar em data ou horário que já passou.'], 422);
        }

        $conflict = Appointment::query()
            ->where('tenant_id', $tenantId)
            ->where('starts_at', $start->format('Y-m-d H:i:s'))
            ->where('status', '!=', 'cancelled')
            ->exists();

        if ($conflict) {
            return response()->json(['message' => 'Este horário já está reservado. Escolha outro.'], 422);
        }

        $service = Service::query()->where('tenant_id', $tenantId)->findOrFail($data['service_id']);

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