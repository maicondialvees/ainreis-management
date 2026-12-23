<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class CompanyProfile extends Model
{
    use HasUuids;

    protected $fillable = [
        'tenant_id', 'name', 'document', 'phone', 'email', 'address', 'logo_data',
    ];
}