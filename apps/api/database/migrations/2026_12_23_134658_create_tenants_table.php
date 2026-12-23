<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('tenants', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name', 160);
            $table->string('document', 20)->nullable()->index(); // CPF ou CNPJ
            $table->string('segment_slug', 60)->default('general_services');
            $table->string('status', 30)->default('trial')->index(); // trial, active, suspended, canceled
            $table->timestamp('trial_ends_at')->nullable();
            $table->jsonb('settings_json')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tenants');
    }
};