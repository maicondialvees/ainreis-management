<?php

namespace Tests\Feature;

use Database\Seeders\PlanSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TeamRbacTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_cannot_create_team_user_or_toggle_modules_and_team_is_isolated(): void
    {
        $this->seed(PlanSeeder::class);

        $tenantA = $this->postJson('/api/v1/auth/register', [
            'company_name' => 'Barbearia A',
            'segment_slug' => 'barbershop',
            'plan_slug' => 'starter',
            'name' => 'Owner A',
            'email' => 'ownera@rbac.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(201);

        $tenantB = $this->postJson('/api/v1/auth/register', [
            'company_name' => 'Barbearia B',
            'segment_slug' => 'barbershop',
            'plan_slug' => 'starter',
            'name' => 'Owner B',
            'email' => 'ownerb@rbac.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(201);

        $tokenOwnerA = $tenantA->json('token');
        $tenantAId = $tenantA->json('tenant.id');
        $tenantBId = $tenantB->json('tenant.id');

        // Owner A cria um staff dentro do Tenant A
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $this->withToken($tokenOwnerA)
            ->withHeader('X-Tenant-Id', $tenantAId)
            ->postJson('/api/v1/team/users', [
                'name' => 'Barbeiro Staff',
                'email' => 'staff@rbac.local',
                'password' => 'SenhaForte123',
                'role' => 'staff',
            ])->assertStatus(201);

        // Login como Staff
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $loginStaff = $this->postJson('/api/v1/auth/login', [
            'email' => 'staff@rbac.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(200);

        $tokenStaff = $loginStaff->json('token');

        // Staff NAO pode criar utilizadores nem alterar modulos (403)
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $this->withToken($tokenStaff)
            ->withHeader('X-Tenant-Id', $tenantAId)
            ->postJson('/api/v1/team/users', [
                'name' => 'Outro Staff',
                'email' => 'staff2@rbac.local',
                'password' => 'SenhaForte123',
                'role' => 'staff',
            ])->assertStatus(403);

        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $this->withToken($tokenStaff)
            ->withHeader('X-Tenant-Id', $tenantAId)
            ->patchJson('/api/v1/tenant/modules/pos', [
                'is_enabled' => false,
            ])->assertStatus(403);

        // Owner A lista equipa e confirma isolamento
        $this->app['auth']->forgetGuards();
        $this->flushHeaders();
        $teamA = $this->withToken($tokenOwnerA)
            ->withHeader('X-Tenant-Id', $tenantAId)
            ->getJson('/api/v1/team/users')
            ->assertStatus(200);

        $emails = collect($teamA->json('data'))->pluck('email');
        $this->assertContains('ownera@rbac.local', $emails);
        $this->assertContains('staff@rbac.local', $emails);
        $this->assertNotContains('ownerb@rbac.local', $emails);
        $this->assertNotEquals($tenantAId, $tenantBId);
    }
}