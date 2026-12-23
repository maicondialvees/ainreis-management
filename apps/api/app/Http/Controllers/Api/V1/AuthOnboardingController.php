<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\Tenant;
use App\Models\TenantModule;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthOnboardingController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'company_name' => ['required', 'string', 'max:160'],
            'document' => ['nullable', 'string', 'max:20'],
            'segment_slug' => ['required', 'string', 'max:60'],
            'plan_slug' => ['nullable', 'string', 'exists:plans,slug'],
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        $plan = Plan::query()
            ->where('slug', $data['plan_slug'] ?? 'starter')
            ->where('is_active', true)
            ->firstOrFail();

        $result = DB::transaction(function () use ($data, $plan) {
            $tenant = Tenant::create([
                'name' => $data['company_name'],
                'document' => $data['document'] ?? null,
                'segment_slug' => $data['segment_slug'],
                'status' => 'trial',
                'trial_ends_at' => now()->addDays(14),
                'settings_json' => [
                    'timezone' => 'America/Sao_Paulo',
                    'currency' => 'BRL',
                ],
            ]);

            Subscription::create([
                'tenant_id' => $tenant->id,
                'plan_id' => $plan->id,
                'status' => 'trialing',
                'current_period_start' => now(),
                'current_period_end' => now()->addDays(14),
            ]);

            $defaultModules = ['core_admin', 'crm', 'finance', 'inventory', 'scheduling', 'pos'];
            if (in_array($data['segment_slug'], ['barbershop', 'beauty_salon', 'aesthetics'], true)) {
                $defaultModules[] = 'niche_' . $data['segment_slug'];
            }

            foreach (array_unique($defaultModules) as $moduleKey) {
                TenantModule::create([
                    'tenant_id' => $tenant->id,
                    'module_key' => $moduleKey,
                    'is_enabled' => true,
                ]);
            }

            $user = User::create([
                'tenant_id' => $tenant->id,
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => Hash::make($data['password']),
                'role' => 'owner',
            ]);

            return compact('tenant', 'plan', 'user');
        });

        $token = $result['user']->createToken('api-client')->plainTextToken;

        return response()->json([
            'message' => 'Empresa e conta criadas com sucesso.',
            'token' => $token,
            'tenant' => $result['tenant'],
            'plan' => $result['plan']->only(['id', 'name', 'slug', 'max_users', 'max_branches']),
            'user' => $result['user']->only(['id', 'tenant_id', 'name', 'email', 'role']),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::query()->where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['Credenciais invalidas.'],
            ]);
        }

        $tenant = $user->tenant_id ? Tenant::query()->find($user->tenant_id) : null;
        $token = $user->createToken('api-client')->plainTextToken;

        return response()->json([
            'message' => 'Autenticacao valida.',
            'token' => $token,
            'user' => $user->only(['id', 'tenant_id', 'name', 'email', 'role']),
            'tenant' => $tenant?->only(['id', 'name', 'segment_slug', 'status']),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        $tenant = $user->tenant_id ? Tenant::query()->find($user->tenant_id) : null;

        return response()->json([
            'user' => $user->only(['id', 'tenant_id', 'name', 'email', 'role']),
            'tenant' => $tenant?->only(['id', 'name', 'segment_slug', 'status']),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Sessao encerrada.',
        ]);
    }
}