<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\CompanyProfile;
use App\Models\ScheduleException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CompanyProfileController extends Controller
{
    public function show(): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $profile = CompanyProfile::query()->where('tenant_id', $tenantId)->first();
        $exceptions = ScheduleException::query()
            ->where('tenant_id', $tenantId)
            ->orderBy('date')
            ->get();

        return response()->json([
            'data' => $profile,
            'exceptions' => $exceptions,
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $data = $request->validate([
            'name' => ['required', 'string', 'max:160'],
            'document' => ['nullable', 'string', 'max:30'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:160'],
            'address' => ['nullable', 'string', 'max:255'],
            'logo_data' => ['nullable', 'string'],
            'work_start' => ['nullable', 'regex:/^\d{2}:\d{2}$/'],
            'work_end' => ['nullable', 'regex:/^\d{2}:\d{2}$/'],
            'slot_interval' => ['nullable', 'integer', 'in:15,20,30,45,60'],
            'work_days' => ['nullable', 'string', 'max:30'],
        ]);

        $profile = CompanyProfile::updateOrCreate(
            ['tenant_id' => $tenantId],
            array_merge([
                'work_start' => '09:00',
                'work_end' => '21:00',
                'slot_interval' => 30,
                'work_days' => '1,2,3,4,5,6',
            ], array_filter($data, fn ($v) => $v !== null))
        );

        return response()->json([
            'message' => 'Perfil e rotina de trabalho salvos com sucesso.',
            'data' => $profile,
        ]);
    }

    public function storeException(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $data = $request->validate([
            'date' => ['required', 'date'],
            'is_closed' => ['required', 'boolean'],
            'start_time' => ['nullable', 'regex:/^\d{2}:\d{2}$/'],
            'end_time' => ['nullable', 'regex:/^\d{2}:\d{2}$/'],
            'reason' => ['nullable', 'string', 'max:120'],
        ]);

        $exception = ScheduleException::updateOrCreate(
            ['tenant_id' => $tenantId, 'date' => $data['date']],
            [
                'is_closed' => $data['is_closed'],
                'start_time' => $data['is_closed'] ? null : ($data['start_time'] ?? '09:00'),
                'end_time' => $data['is_closed'] ? null : ($data['end_time'] ?? '18:00'),
                'reason' => $data['reason'] ?? null,
            ]
        );

        return response()->json([
            'message' => 'Exceção de agenda salva.',
            'data' => $exception,
        ], 201);
    }

    public function destroyException(string $id): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        ScheduleException::query()->where('tenant_id', $tenantId)->findOrFail($id)->delete();
        return response()->json(['message' => 'Exceção removida.']);
    }
}