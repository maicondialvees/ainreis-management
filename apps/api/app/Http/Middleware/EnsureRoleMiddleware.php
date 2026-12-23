<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRoleMiddleware
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json(['message' => 'Nao autenticado.'], 401);
        }

        $role = strtolower(trim((string) $user->role));

        if ($role === 'super_admin') {
            return $next($request);
        }

        $allowed = array_map(static fn (string $r): string => strtolower(trim($r)), $roles);

        if (! in_array($role, $allowed, true)) {
            return response()->json([
                'message' => 'Permissao insuficiente para esta acao.',
            ], 403);
        }

        return $next($request);
    }
}