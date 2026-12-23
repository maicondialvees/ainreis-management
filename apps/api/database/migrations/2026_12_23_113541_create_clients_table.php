<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clients', function (Blueprint $table) {$table->uuid('id')->primary();
            $table->uuid('tenant_id')->index();$table->string('name', 160);
            $table->string('email', 160)->nullable();$table->string('phone', 30)->nullable();
            $table->string('document', 20)->nullable();$table->text('notes')->nullable();
            $table->boolean('is_active')->default(true);$table->timestamps();

            $table->foreign('tenant_id')->references('id')->on('tenants')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clients');
    }
};