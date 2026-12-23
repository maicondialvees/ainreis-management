<?php

namespace Database\Seeders;

use App\Models\Plan;
use Illuminate\Database\Seeder;

class PlanSeeder extends Seeder
{
    public function run(): void
    {
        $plans = [
            [
                'slug' => 'starter',
                'name' => 'Starter',
                'price_monthly' => 79.90,
                'price_yearly' => 799.00,
                'max_users' => 3,
                'max_branches' => 1,
                'storage_limit_mb' => 1024,
                'features_json' => ['agenda', 'clientes', 'servicos', 'produtos', 'pdv'],
                'is_active' => true,
            ],
            [
                'slug' => 'pro',
                'name' => 'Profissional',
                'price_monthly' => 149.90,
                'price_yearly' => 1499.00,
                'max_users' => 10,
                'max_branches' => 3,
                'storage_limit_mb' => 5120,
                'features_json' => ['agenda', 'clientes', 'servicos', 'produtos', 'pdv', 'financeiro', 'estoque', 'os', 'notificacoes'],
                'is_active' => true,
            ],
            [
                'slug' => 'enterprise',
                'name' => 'Enterprise',
                'price_monthly' => 299.90,
                'price_yearly' => 2999.00,
                'max_users' => 50,
                'max_branches' => 10,
                'storage_limit_mb' => 20480,
                'features_json' => ['all'],
                'is_active' => true,
            ],
        ];

        foreach ($plans as $plan) {
            Plan::updateOrCreate(['slug' => $plan['slug']], $plan);
        }
    }
}