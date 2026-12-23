<?php

namespace Tests\Feature;

use Database\Seeders\PlanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TransactionTest extends TestCase
{
    use RefreshDatabase;

    public function test_transactions_summary_and_tenant_isolation(): void
    {
        $this->seed(PlanSeeder::class);

        $tenantA = $this->postJson('/api/v1/auth/register', [
            'company_name' => 'Barbearia A',
            'segment_slug' => 'barbershop',
            'plan_slug' => 'starter',
            'name' => 'Owner A',
            'email' => 'ownera@caixa.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(201);

        $tenantB = $this->postJson('/api/v1/auth/register', [
            'company_name' => 'Barbearia B',
            'segment_slug' => 'barbershop',
            'plan_slug' => 'starter',
            'name' => 'Owner B',
            'email' => 'ownerb@caixa.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(201);

        $tokenA = $tenantA->json('token');
        $tenantAId = $tenantA->json('tenant.id');
        $tokenB = $tenantB->json('token');
        $tenantBId = $tenantB->json('tenant.id');

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $this->withToken($tokenA)->withHeader('X-Tenant-Id', $tenantAId)
            ->postJson('/api/v1/transactions', [
                'type' => 'in',
                'description' => 'Corte + Barba',
                'amount' => 100.00,
                'payment_method' => 'pix',
            ])->assertStatus(201);

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $this->withToken($tokenA)->withHeader('X-Tenant-Id', $tenantAId)
            ->postJson('/api/v1/transactions', [
                'type' => 'out',
                'category' => 'supplies',
                'description' => 'Laminas e toalhas',
                'amount' => 30.00,
                'payment_method' => 'cash',
            ])->assertStatus(201);

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $listA = $this->withToken($tokenA)->withHeader('X-Tenant-Id', $tenantAId)
            ->getJson('/api/v1/transactions')->assertStatus(200);
        $this->assertEquals(70.0, $listA->json('summary.balance'));

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $listB = $this->withToken($tokenB)->withHeader('X-Tenant-Id', $tenantBId)
            ->getJson('/api/v1/transactions')->assertStatus(200);
        $this->assertCount(0, $listB->json('data'));
        $this->assertEquals(0.0, $listB->json('summary.balance'));
    }
}