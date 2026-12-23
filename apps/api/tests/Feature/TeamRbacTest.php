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
        $this->withHeaders([
            'Authorization' => 'Bearer ' . $tokenOwnerA,
            'X-Tenant-Id' => $tenantAId,
        ])->postJson('/api/v1/team/users', [
            'name' => 'Barbeiro Staff',
            'email' => 'staff@rbac.local',
            'password' => 'SenhaForte123',
            'role' => 'staff',
        ])->assertStatus(201);

        $loginStaff = $this->postJson('/api/v1/auth/login', [
            'email' => 'staff@rbac.local',
            'password' => 'SenhaForte123',
        ])->assertStatus(200);

        $tokenStaff = $loginStaff->json('token');

        // Staff nao pode criar utilizadores nem alterar modulos
        $this->withHeaders([
            'Authorization' => 'Bearer ' . $tokenStaff,
            'X-Tenant-Id' => $tenantAId,
        ])->postJson('/api/v1/team/users', [
            'name' => 'Outro Staff',
            'email' => 'staff2@rbac.local',
            'password' => 'SenhaForte123',
            'role' => 'staff',
        ])->assertStatus(403);

        $this->withHeaders([
            'Authorization' => 'Bearer ' . $tokenStaff,
            'X-Tenant-Id' => $tenantAId,
        ])->patchJson('/api/v1/tenant/modules/pos', [
            'is_enabled' => false,
        ])->assertStatus(403);

        // Listagem da equipa do Tenant A nao inclui Owner B
        $teamA = $this->withHeaders([
            'Authorization' => 'Bearer ' . $tokenOwnerA,
            'X-Tenant-Id' => $tenantAId,
        ])->getJson('/api/v1/team/users')->assertStatus(200);

        $emails = collect($teamA->json('data'))->pluck('email');
        $this->assertContains('ownera@rbac.local', $emails);
        $this->assertContains('staff@rbac.local', $emails);
        $this->assertNotContains('ownerb@rbac.local', $emails);

        // Garante que o Tenant B nao foi afetado
        $this->assertNotEquals($tenantAId, $tenantBId);
    }
}