<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TenantModule extends TenantModel
{
    protected $fillable = [
        'tenant_id', 'module_key', 'is_enabled', 'settings_json',
    ];

    protected $casts = [
        'is_enabled' => 'boolean',
        'settings_json' => 'array',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}