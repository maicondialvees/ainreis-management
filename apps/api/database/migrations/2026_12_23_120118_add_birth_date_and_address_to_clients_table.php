<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            if (! Schema::hasColumn('clients', 'birth_date')) {
                $table->date('birth_date')->nullable()->after('document');
            }
            if (! Schema::hasColumn('clients', 'address')) {
                $table->string('address', 255)->nullable()->after('birth_date');
            }
        });
    }

    public function down(): void
    {
        Schema::table('clients', function (Blueprint $table) {
            $table->dropColumn(['birth_date', 'address']);
        });
    }
};