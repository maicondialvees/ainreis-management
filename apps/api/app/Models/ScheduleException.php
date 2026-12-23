<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class ScheduleException extends Model
{
    use HasUuids;

    protected $fillable = [
        'tenant_id', 'date', 'is_closed', 'start_time', 'end_time', 'reason',
    ];

    protected function casts(): array
    {
        return [
            'is_closed' => 'boolean',
        ];
    }
}