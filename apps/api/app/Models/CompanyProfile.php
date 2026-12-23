<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class CompanyProfile extends Model
{
    use HasUuids;

    protected $fillable = [
        'tenant_id', 'name', 'document', 'phone', 'email', 'address', 'logo_data',
        'work_start', 'work_end', 'slot_interval', 'work_days',
    ];

    protected function casts(): array
    {
        return [
            'slot_interval' => 'integer',
        ];
    }
}