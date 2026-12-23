<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\CashRegister;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CashRegisterController extends Controller
{
    public function current(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $userId = $request->user()?->id;

        // Busca o caixa aberto do profissional logado
        $register = CashRegister::query()
            ->where('tenant_id', $tenantId)
            ->where('status', 'open')
            ->where('opened_by', $userId)
            ->latest('opened_at')
            ->first();

        $summary = [
            'opening_balance' => 0.0,
            'total_in' => 0.0,
            'total_out' => 0.0,
            'expected_balance' => 0.0,
            'by_method' => [],
        ];

        $currentTransactions = [];

        if ($register) {
            $txs = Transaction::query()
                ->with('product:id,name,sku')
                ->where('tenant_id', $tenantId)
                ->where('cash_register_id', $register->id)
                ->orderByDesc('created_at')
                ->get();

            $currentTransactions = $txs;
            $totalIn = (float) $txs->where('type', 'in')->sum('amount');
            $totalOut = (float) $txs->where('type', 'out')->sum('amount');

            $byMethod = [];
            foreach (['cash', 'pix', 'card', 'transfer'] as $m) {
                $mIn = (float) $txs->where('payment_method', $m)->where('type', 'in')->sum('amount');
                $mOut = (float) $txs->where('payment_method', $m)->where('type', 'out')->sum('amount');
                $byMethod[] = [
                    'method' => $m,
                    'total_in' => $mIn,
                    'total_out' => $mOut,
                    'net' => $mIn - $mOut,
                ];
            }

            $summary = [
                'opening_balance' => (float) $register->opening_balance,
                'total_in' => $totalIn,
                'total_out' => $totalOut,
                'expected_balance' => (float) $register->opening_balance + $totalIn - $totalOut,
                'by_method' => $byMethod,
            ];
        }

        $userMap = User::query()
            ->pluck('name', 'id')
            ->toArray();

        $history = CashRegister::query()
            ->where('tenant_id', $tenantId)
            ->where('status', 'closed')
            ->latest('closed_at')
            ->limit(30)
            ->get()
            ->map(function ($h) use ($userMap) {
                $h->opened_by_name = $userMap[$h->opened_by] ?? 'Profissional';
                $h->closed_by_name = $userMap[$h->closed_by] ?? '-';
                return $h;
            });

        if ($register) {
            $register->opened_by_name = $userMap[$register->opened_by] ?? ($request->user()?->name ?? 'Profissional');
        }

        return response()->json([
            'current' => $register,
            'current_user' => [
                'id' => $request->user()?->id,
                'name' => $request->user()?->name ?? 'Profissional',
            ],
            'summary' => $summary,
            'transactions' => $currentTransactions,
            'history' => $history,
        ]);
    }

    public function open(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $userId = $request->user()?->id;

        $alreadyOpen = CashRegister::query()
            ->where('tenant_id', $tenantId)
            ->where('status', 'open')
            ->where('opened_by', $userId)
            ->exists();

        if ($alreadyOpen) {
            return response()->json(['message' => 'Você já possui um caixa aberto.'], 422);
        }

        $data = $request->validate([
            'opening_balance' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $register = CashRegister::create([
            'tenant_id' => $tenantId,
            'opened_by' => $userId,
            'opening_balance' => $data['opening_balance'],
            'status' => 'open',
            'notes' => $data['notes'] ?? null,
            'opened_at' => now(),
        ]);

        return response()->json([
            'message' => 'Caixa aberto com sucesso.',
            'data' => $register,
        ], 201);
    }

    public function move(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $userId = $request->user()?->id;

        $register = CashRegister::query()
            ->where('tenant_id', $tenantId)
            ->where('status', 'open')
            ->where('opened_by', $userId)
            ->latest('opened_at')
            ->first();

        if (!$register) {
            return response()->json(['message' => 'Abra o seu caixa antes de movimentar valores.'], 422);
        }

        $data = $request->validate([
            'kind' => ['required', 'in:supply,bleed'], // supply = Adicionar Dinheiro | bleed = Retirar Valores
            'amount' => ['required', 'numeric', 'min:0.01'],
            'description' => ['nullable', 'string', 'max:200'],
        ]);

        $isSupply = $data['kind'] === 'supply';
        $tx = Transaction::create([
            'tenant_id' => $tenantId,
            'cash_register_id' => $register->id,
            'user_id' => $userId,
            'type' => $isSupply ? 'in' : 'out',
            'category' => $isSupply ? 'supply' : 'bleed',
            'description' => $data['description'] ?: ($isSupply ? 'Suprimento (Adição de dinheiro)' : 'Sangria (Retirada de valores)'),
            'amount' => $data['amount'],
            'payment_method' => 'cash',
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        return response()->json([
            'message' => $isSupply ? 'Dinheiro adicionado ao caixa.' : 'Valor retirado do caixa.',
            'data' => $tx,
        ], 201);
    }

    public function close(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $userId = $request->user()?->id;

        $register = CashRegister::query()
            ->where('tenant_id', $tenantId)
            ->where('status', 'open')
            ->where('opened_by', $userId)
            ->latest('opened_at')
            ->first();

        if (!$register) {
            return response()->json(['message' => 'Você não possui caixa aberto para fechar.'], 422);
        }

        $data = $request->validate([
            'closing_balance' => ['required', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $totalIn = (float) Transaction::query()
            ->where('tenant_id', $tenantId)
            ->where('cash_register_id', $register->id)
            ->where('type', 'in')
            ->sum('amount');

        $totalOut = (float) Transaction::query()
            ->where('tenant_id', $tenantId)
            ->where('cash_register_id', $register->id)
            ->where('type', 'out')
            ->sum('amount');

        $expected = (float) $register->opening_balance + $totalIn - $totalOut;
        $closing = (float) $data['closing_balance'];
        $diff = $closing - $expected;

        $register->update([
            'closed_by' => $userId,
            'expected_balance' => $expected,
            'closing_balance' => $closing,
            'difference' => $diff,
            'status' => 'closed',
            'notes' => $data['notes'] ?? $register->notes,
            'closed_at' => now(),
        ]);

        return response()->json([
            'message' => 'Caixa fechado com sucesso.',
            'data' => $register,
        ]);
    }
}