<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class UserResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->roleLabel(),
            'status' => $this->statusLabel(),
            'avatar' => $this->avatar,
            'job_title' => $this->job_title,
            'bio' => $this->bio,
            'posts_count' => $this->whenCounted('posts'),
            'is_current_user' => $this->when(
                (bool) $request->user(),
                fn (): bool => $request->user()?->id === $this->id,
            ),
            'is_online' => $this->when(
                (bool) $request->user(),
                fn (): bool => $this->isActive()
                    && ($request->user()?->id === $this->id
                        || (bool) ($this->getAttribute('has_active_session') ?? false)),
            ),
            'email_verified_at' => $this->email_verified_at,
            'invitation_sent_at' => $this->invitation_sent_at,
            'invitation_expires_at' => $this->invitation_expires_at,
            'approved_at' => $this->approved_at,
            'last_login_at' => $this->last_login_at,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
