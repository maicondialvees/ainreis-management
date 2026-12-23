<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class ServiceOrder extends Model
{
    use HasUuids;

    protected $fillable = [
        'tenant_id', 'order_number', 'title',
        'client_name', 'client_document', 'client_phone', 'client_address',
        'equipment_name', 'equipment_model', 'equipment_brand',
        'diagnosis', 'solution', 'parts_replaced',
        'service_date', 'technician', 'contacts', 'total_amount', 'status',
    ];

    protected function casts(): array
    {
        return [
            'order_number' => 'integer',
            'total_amount' => 'decimal:2',
            'service_date' => 'datetime',
        ];
    }
}