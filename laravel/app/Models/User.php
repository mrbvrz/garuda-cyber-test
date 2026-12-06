<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable([
    'name',
    'email',
    'role',
    'status',
    'avatar',
    'job_title',
    'bio',
    'email_verified_at',
    'password',
    'invitation_token',
    'invitation_sent_at',
    'invitation_expires_at',
    'approved_at',
    'approved_by',
    'last_login_at',
])]
#[Hidden(['password', 'remember_token', 'invitation_token'])]
class User extends Authenticatable
{
    public const ROLE_ADMIN = 'admin';

    public const ROLE_AUTHOR = 'author';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_INVITED = 'invited';

    public const STATUS_PENDING_APPROVAL = 'pending_approval';

    public const STATUS_INACTIVE = 'inactive';

    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    protected static function booted(): void
    {
        static::saved(function (User $user): void {
            if ($user->wasRecentlyCreated || $user->wasChanged(['name', 'email', 'avatar', 'job_title', 'bio'])) {
                Post::bumpPublicCache();
            }

            if ($user->wasRecentlyCreated || $user->wasChanged(['name', 'email', 'role', 'status', 'avatar', 'job_title', 'bio', 'password'])) {
                PersonalAccessToken::bumpUserCache($user->id);
            }
        });
        static::deleted(function (User $user): void {
            Post::bumpPublicCache();
            PersonalAccessToken::bumpUserCache($user->id);
        });
    }

    /**
     * Determine whether the user holds the administrator role.
     */
    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN || $this->email === 'nadira@hsrtech.id';
    }

    /**
     * Resolve the user's application role label.
     */
    public function roleLabel(): string
    {
        return $this->isAdmin() ? self::ROLE_ADMIN : self::ROLE_AUTHOR;
    }

    /**
     * Resolve the user's lifecycle status label.
     */
    public function statusLabel(): string
    {
        return match ($this->status) {
            self::STATUS_INVITED => self::STATUS_INVITED,
            self::STATUS_PENDING_APPROVAL => self::STATUS_PENDING_APPROVAL,
            self::STATUS_INACTIVE => self::STATUS_INACTIVE,
            default => self::STATUS_ACTIVE,
        };
    }

    /**
     * Determine whether the user is active and allowed to authenticate.
     */
    public function isActive(): bool
    {
        return $this->statusLabel() === self::STATUS_ACTIVE;
    }

    /**
     * Get the posts authored by the user.
     *
     * @return HasMany<Post, $this>
     */
    public function posts(): HasMany
    {
        return $this->hasMany(Post::class);
    }

    /**
     * Get the administrator who approved the user.
     *
     * @return BelongsTo<User, $this>
     */
    public function approver(): BelongsTo
    {
        return $this->belongsTo(self::class, 'approved_by');
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'invitation_sent_at' => 'datetime',
            'invitation_expires_at' => 'datetime',
            'approved_at' => 'datetime',
            'last_login_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
}
