<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveTenantMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $tenantId = $request->header('X-Tenant-Id') ?? $user?->tenant_id;

        if (! $tenantId) {
            return response()->json([
                'message' => 'Tenant nao informado. Envie o cabecalho X-Tenant-Id.',
            ], 422);
        }

        if ($user && $user->role !== 'super_admin' && $user->tenant_id && $user->tenant_id !== $tenantId) {
            return response()->json([
                'message' => 'Acesso negado para este tenant.',
            ], 403);
        }

        $tenant = Tenant::query()->find($tenantId);

        if (! $tenant) {
            return response()->json([
                'message' => 'Tenant nao encontrado.',
            ], 404);
        }

        if (in_array($tenant->status, ['suspended', 'canceled'], true)) {
            return response()->json([
                'message' => 'Assinatura do tenant inativa ou suspensa.',
            ], 403);
        }

        app()->instance('current_tenant_id', $tenant->id);
        app()->instance('current_tenant', $tenant);

        return $next($request);
    }
}