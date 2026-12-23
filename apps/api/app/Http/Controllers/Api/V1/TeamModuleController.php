<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\TenantModule;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class TeamModuleController extends Controller
{
    public function indexUsers(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $users = User::query()
            ->where('tenant_id', $tenantId)
            ->orderBy('name')
            ->get(['id', 'tenant_id', 'name', 'email', 'role', 'created_at']);

        return response()->json([
            'data' => $users,
        ]);
    }

    public function storeUser(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in(['admin', 'manager', 'staff', 'viewer'])],
        ]);

        $user = User::create([
            'tenant_id' => $tenantId,
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => Hash::make($data['password']),
            'role' => $data['role'],
        ]);

        return response()->json([
            'message' => 'Membro adicionado com sucesso.',
            'user' => $user->only(['id', 'tenant_id', 'name', 'email', 'role']),
        ], 201);
    }

    public function toggleModule(Request $request, string $moduleKey): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $data = $request->validate([
            'is_enabled' => ['required', 'boolean'],
        ]);

        $module = TenantModule::query()
            ->withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('module_key', $moduleKey)
            ->first();

        if (! $module) {
            $module = TenantModule::query()
                ->withoutGlobalScopes()
                ->create([
                    'tenant_id' => $tenantId,
                    'module_key' => $moduleKey,
                    'is_enabled' => $data['is_enabled'],
                ]);
        } else {
            $module->update([
                'is_enabled' => $data['is_enabled'],
            ]);
        }

        return response()->json([
            'message' => 'Estado do modulo atualizado.',
            'module' => $module,
        ]);
    }
}