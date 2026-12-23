<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Appointment;
use App\Models\Client;
use App\Models\Transaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TransactionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $type = $request->query('type');
        $date = $request->query('date');

        $query = Transaction::query()
            ->with(['client:id,name', 'appointment:id,starts_at,status'])
            ->where('tenant_id', $tenantId)
            ->when($type, fn ($q) => $q->where('type', $type))
            ->when($date, fn ($q) => $q->whereDate('created_at', $date));

        $transactions = (clone $query)->latest()->get();

        $totalIn = (float) (clone $query)->where('type', 'in')->where('status', 'paid')->sum('amount');
        $totalOut = (float) (clone $query)->where('type', 'out')->where('status', 'paid')->sum('amount');

        return response()->json([
            'summary' => [
                'total_in' => round($totalIn, 2),
                'total_out' => round($totalOut, 2),
                'balance' => round($totalIn - $totalOut, 2),
            ],
            'data' => $transactions,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $data = $request->validate([
            'client_id' => ['nullable', 'uuid'],
            'appointment_id' => ['nullable', 'uuid'],
            'type' => ['required', 'in:in,out'],
            'category' => ['sometimes', 'string', 'max:60'],
            'description' => ['required', 'string', 'max:200'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'payment_method' => ['sometimes', 'in:pix,cash,card,transfer'],
            'status' => ['sometimes', 'in:paid,pending,canceled'],
        ]);

        if (! empty($data['client_id'])) {
            Client::query()->where('tenant_id', $tenantId)->findOrFail($data['client_id']);
        }

        if (! empty($data['appointment_id'])) {
            Appointment::query()->where('tenant_id', $tenantId)->findOrFail($data['appointment_id']);
        }

        $status = $data['status'] ?? 'paid';

        $transaction = Transaction::create([
            'tenant_id' => $tenantId,
            'client_id' => $data['client_id'] ?? null,
            'appointment_id' => $data['appointment_id'] ?? null,
            'user_id' => $request->user()?->id,
            'type' => $data['type'],
            'category' => $data['category'] ?? 'service',
            'description' => $data['description'],
            'amount' => $data['amount'],
            'payment_method' => $data['payment_method'] ?? 'pix',
            'status' => $status,
            'paid_at' => $status === 'paid' ? now() : null,
        ]);

        return response()->json([
            'message' => 'Lancamento registado com sucesso.',
            'data' => $transaction,
        ], 201);
    }
}