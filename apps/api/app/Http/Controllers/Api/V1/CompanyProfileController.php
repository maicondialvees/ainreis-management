<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\CompanyProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CompanyProfileController extends Controller
{
    public function show(): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $profile = CompanyProfile::query()->where('tenant_id', $tenantId)->first();
        return response()->json(['data' => $profile]);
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
        ]);

        $profile = CompanyProfile::updateOrCreate(
            ['tenant_id' => $tenantId],
            $data
        );

        return response()->json([
            'message' => 'Perfil da empresa salvo com sucesso.',
            'data' => $profile,
        ]);
    }
}