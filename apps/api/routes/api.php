<?php

use App\Http\Controllers\Api\V1\AppointmentController;
use App\Http\Controllers\Api\V1\AuthOnboardingController;
use App\Http\Controllers\Api\V1\ClientController;
use App\Http\Controllers\Api\V1\ProductController;
use App\Http\Controllers\Api\V1\ServiceController;
use App\Http\Controllers\Api\V1\TeamModuleController;
use App\Http\Controllers\Api\V1\TransactionController;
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
            Route::post('/services', [ServiceController::class, 'store']);
            Route::patch('/services/{id}', [ServiceController::class, 'update']);
            Route::delete('/services/{id}', [ServiceController::class, 'destroy']);
            Route::get('/transactions', [TransactionController::class, 'index']);
        });

        Route::middleware('role:owner,admin')->group(function () {
            Route::post('/team/users', [TeamModuleController::class, 'storeUser']);
            Route::patch('/tenant/modules/{moduleKey}', [TeamModuleController::class, 'toggleModule']);
        });

        Route::get('/clients', [ClientController::class, 'index']);
        Route::post('/clients', [ClientController::class, 'store']);
        Route::patch('/clients/{id}', [ClientController::class, 'update']);
        Route::delete('/clients/{id}', [ClientController::class, 'destroy']);

        Route::get('/services', [ServiceController::class, 'index']);

        Route::get('/products', [ProductController::class, 'index']);
        Route::post('/products', [ProductController::class, 'store']);
        Route::patch('/products/{id}', [ProductController::class, 'update']);
        Route::delete('/products/{id}', [ProductController::class, 'destroy']);

        Route::get('/appointments', [AppointmentController::class, 'index']);
        Route::post('/appointments', [AppointmentController::class, 'store']);
        Route::patch('/appointments/{id}/status', [AppointmentController::class, 'updateStatus']);

        Route::post('/transactions', [TransactionController::class, 'store']);
    });
});