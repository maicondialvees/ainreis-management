<?php

use App\Http\Controllers\Api\V1\AuthOnboardingController;
use App\Http\Controllers\Api\V1\TeamModuleController;
use App\Http\Middleware\ResolveTenantMiddleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', fn () => response()->json([
        'status' => 'ok',
        'service' => 'ainreis-management-api',
    ]));

    Route::prefix('auth')->group(function () {
        Route::post('/register', [AuthOnboardingController::class, 'register']);
        Route::post('/login', [AuthOnboardingController::class, 'login']);

        Route::middleware('auth:sanctum')->group(function () {
            Route::get('/me', [AuthOnboardingController::class, 'me']);
            Route::post('/logout', [AuthOnboardingController::class, 'logout']);
        });
    });

    Route::middleware(['auth:sanctum', ResolveTenantMiddleware::class])->group(function () {
        Route::get('/tenant/context', function (Request $request) {
            $tenant = app('current_tenant');
            return response()->json([
                'tenant' => $tenant,
                'modules' => $tenant->modules()->get(),
            ]);
        });

        Route::middleware('role:owner,admin,manager')->group(function () {
            Route::get('/team/users', [TeamModuleController::class, 'indexUsers']);
        });

        Route::middleware('role:owner,admin')->group(function () {
            Route::post('/team/users', [TeamModuleController::class, 'storeUser']);
            Route::patch('/tenant/modules/{moduleKey}', [TeamModuleController::class, 'toggleModule']);
        });
    });
});