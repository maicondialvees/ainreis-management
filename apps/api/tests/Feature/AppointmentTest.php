<?php

namespace Tests\Feature;

use Database\Seeders\PlanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AppointmentTest extends TestCase
{
    use RefreshDatabase;

    public function test_appointments_flow_and_tenant_isolation(): void
    {
        $this->seed(PlanSeeder::class);

        $tenantA = $this->postJson('/api/v1/auth/register', [
            'company_name' => 'Barbearia A',
            'segment_slug' => 'barbershop',
            'plan_slug' => 'starter',
            'name' => 'Owner A',
            'email' => 'ownera@agenda.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(201);

        $tenantB = $this->postJson('/api/v1/auth/register', [
            'company_name' => 'Barbearia B',
            'segment_slug' => 'barbershop',
            'plan_slug' => 'starter',
            'name' => 'Owner B',
            'email' => 'ownerb@agenda.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(201);

        $tokenA = $tenantA->json('token');
        $tenantAId = $tenantA->json('tenant.id');
        $tokenB = $tenantB->json('token');
        $tenantBId = $tenantB->json('tenant.id');

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $clientA = $this->withToken($tokenA)->withHeader('X-Tenant-Id', $tenantAId)
            ->postJson('/api/v1/clients', ['name' => 'Joao Silva', 'phone' => '61999990002'])
            ->assertStatus(201);

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $serviceA = $this->withToken($tokenA)->withHeader('X-Tenant-Id', $tenantAId)
            ->postJson('/api/v1/services', ['name' => 'Corte + Barba', 'duration_minutes' => 45, 'price' => 70.00])
            ->assertStatus(201);

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $appt = $this->withToken($tokenA)->withHeader('X-Tenant-Id', $tenantAId)
            ->postJson('/api/v1/appointments', [
                'client_id' => $clientA->json('data.id'),
                'service_id' => $serviceA->json('data.id'),
                'starts_at' => '2026-12-24 14:00:00',
            ])->assertStatus(201);

        $apptId = $appt->json('data.id');

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $this->withToken($tokenA)->withHeader('X-Tenant-Id', $tenantAId)
            ->patchJson("/api/v1/appointments/{$apptId}/status", ['status' => 'confirmed'])
            ->assertStatus(200);

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $listB = $this->withToken($tokenB)->withHeader('X-Tenant-Id', $tenantBId)
            ->getJson('/api/v1/appointments')->assertStatus(200);
        $this->assertCount(0, $listB->json('data'));
    }
}