<?php

namespace Tests\Feature;

use Database\Seeders\PlanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TenantIsolationTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_cannot_access_another_tenant_context(): void
    {
        $this->seed(PlanSeeder::class);

        $tenantA = $this->postJson('/api/v1/auth/register', [
            'company_name' => 'Tenant A',
            'segment_slug' => 'barbershop',
            'plan_slug' => 'starter',
            'name' => 'Owner A',
            'email' => 'ownera@test.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(201);

        $tenantB = $this->postJson('/api/v1/auth/register', [
            'company_name' => 'Tenant B',
            'segment_slug' => 'beauty_salon',
            'plan_slug' => 'starter',
            'name' => 'Owner B',
            'email' => 'ownerb@test.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(201);

        $tokenA = $tenantA->json('token');
        $tenantBId = $tenantB->json('tenant.id');

        $this->withHeaders([
            'Authorization' => 'Bearer ' . $tokenA,
            'X-Tenant-Id' => $tenantBId,
        ])->getJson('/api/v1/tenant/context')
            ->assertStatus(403);
    }
}