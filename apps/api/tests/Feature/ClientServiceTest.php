<?php

namespace Tests\Feature;

use Database\Seeders\PlanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClientServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_clients_and_services_are_isolated_per_tenant(): void
    {
        $this->seed(PlanSeeder::class);

        $tenantA = $this->postJson('/api/v1/auth/register', [
            'company_name' => 'Barbearia A',
            'segment_slug' => 'barbershop',
            'plan_slug' => 'starter',
            'name' => 'Owner A',
            'email' => 'ownera@crm.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(201);

        $tenantB = $this->postJson('/api/v1/auth/register', [
            'company_name' => 'Barbearia B',
            'segment_slug' => 'barbershop',
            'plan_slug' => 'starter',
            'name' => 'Owner B',
            'email' => 'ownerb@crm.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(201);

        $tokenA = $tenantA->json('token');
        $tenantAId = $tenantA->json('tenant.id');
        $tokenB = $tenantB->json('token');
        $tenantBId = $tenantB->json('tenant.id');

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $this->withToken($tokenA)->withHeader('X-Tenant-Id', $tenantAId)
            ->postJson('/api/v1/clients', ['name' => 'Cliente A', 'phone' => '61999990001'])
            ->assertStatus(201);

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $this->withToken($tokenA)->withHeader('X-Tenant-Id', $tenantAId)
            ->postJson('/api/v1/services', ['name' => 'Corte Masculino', 'duration_minutes' => 30, 'price' => 45.00])
            ->assertStatus(201);

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $clientsB = $this->withToken($tokenB)->withHeader('X-Tenant-Id', $tenantBId)
            ->getJson('/api/v1/clients')->assertStatus(200);
        $this->assertCount(0, $clientsB->json('data'));

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $servicesB = $this->withToken($tokenB)->withHeader('X-Tenant-Id', $tenantBId)
            ->getJson('/api/v1/services')->assertStatus(200);
        $this->assertCount(0, $servicesB->json('data'));
    }
}