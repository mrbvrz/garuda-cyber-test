<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Http\Request;

#[Fillable([
    'user_id',
    'target_user_id',
    'actor_name',
    'actor_email',
    'category',
    'action',
    'description',
    'subject_type',
    'subject_id',
    'metadata',
    'ip_address',
    'user_agent',
    'created_at',
])]
class ActivityLog extends Model
{
    public const UPDATED_AT = null;

    public const CATEGORY_AUTH = 'auth';

    public const CATEGORY_PROFILE = 'profile';

    public const CATEGORY_POST = 'post';

    public const CATEGORY_USER_MANAGEMENT = 'user_management';

    /**
     * Record a user/admin activity event into the immutable audit trail.
     *
     * @param  array<string, mixed>  $metadata
     */
    public static function record(
        ?User $actor,
        string $category,
        string $action,
        string $description,
        ?User $targetUser = null,
        ?string $subjectType = null,
        int|string|null $subjectId = null,
        array $metadata = [],
        ?Request $request = null,
        ?string $fallbackActorName = null,
        ?string $fallbackActorEmail = null,
    ): self {
        $req = $request ?? request();

        return self::create([
            'user_id' => $actor?->id,
            'target_user_id' => $targetUser?->id,
            'actor_name' => $actor?->name ?? $fallbackActorName ?? 'Sistem',
            'actor_email' => $actor?->email ?? $fallbackActorEmail,
            'category' => $category,
            'action' => $action,
            'description' => $description,
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'metadata' => $metadata !== [] ? $metadata : null,
            'ip_address' => $req?->ip(),
            'user_agent' => $req?->userAgent(),
        ]);
    }

    /**
     * Get the user who performed the action.
     *
     * @return BelongsTo<User, $this>
     */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * Get the target user affected by the action, if applicable.
     *
     * @return BelongsTo<User, $this>
     */
    public function targetUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'target_user_id');
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'created_at' => 'datetime',
        ];
    }
}
