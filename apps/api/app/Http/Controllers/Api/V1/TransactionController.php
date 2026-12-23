<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\CashRegister;
use App\Models\Product;
use App\Models\Transaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TransactionController extends Controller
{
    public function index(): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $transactions = Transaction::query()
            ->with('product:id,name,sku')
            ->where('tenant_id', $tenantId)
            ->orderByDesc('created_at')
            ->get();

        $totalIn = (float) $transactions->where('type', 'in')->sum('amount');
        $totalOut = (float) $transactions->where('type', 'out')->sum('amount');

        return response()->json([
            'data' => $transactions,
            'summary' => [
                'total_in' => $totalIn,
                'total_out' => $totalOut,
                'balance' => $totalIn - $totalOut,
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $data = $request->validate([
            'type' => ['required', 'in:in,out'],
            'description' => ['required', 'string', 'max:200'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'payment_method' => ['required', 'string', 'max:30'],
            'category' => ['nullable', 'string', 'max:60'],
            'product_id' => ['nullable', 'uuid'],
            'quantity' => ['nullable', 'integer', 'min:1'],
        ]);

        $openRegister = CashRegister::query()
            ->where('tenant_id', $tenantId)
            ->where('status', 'open')
            ->latest('opened_at')
            ->first();

        if (!$openRegister) {
            return response()->json([
                'message' => 'Abra o caixa antes de registrar lançamentos.',
            ], 422);
        }

        $tx = DB::transaction(function () use ($data, $tenantId, $openRegister, $request) {
            $productId = $data['product_id'] ?? null;
            $qty = (int) ($data['quantity'] ?? 1);

            if ($productId) {
                $product = Product::query()
                    ->where('tenant_id', $tenantId)
                    ->lockForUpdate()
                    ->findOrFail($productId);

                if ($data['type'] === 'in') {
                    if ($product->stock < $qty) {
                        abort(response()->json([
                            'message' => "Estoque insuficiente para {$product->name}. Disponível: {$product->stock}.",
                        ], 422));
                    }
                    $product->decrement('stock', $qty);
                }
            }

            return Transaction::create([
                'tenant_id' => $tenantId,
                'cash_register_id' => $openRegister->id,
                'product_id' => $productId,
                'quantity' => $productId ? $qty : null,
                'user_id' => $request->user()?->id,
                'type' => $data['type'],
                'category' => $data['category'] ?? ($productId ? 'product' : 'service'),
                'description' => $data['description'],
                'amount' => $data['amount'],
                'payment_method' => $data['payment_method'],
                'status' => 'paid',
                'paid_at' => now(),
            ]);
        });

        return response()->json([
            'message' => 'Lançamento registrado com sucesso.',
            'data' => $tx->load('product:id,name,sku'),
        ], 201);
    }
}