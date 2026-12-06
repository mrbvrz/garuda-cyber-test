<?php

namespace App\Http\Resources;

use App\Models\ActivityLog;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin ActivityLog */
class ActivityLogResource extends JsonResource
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
            'user_id' => $this->user_id,
            'target_user_id' => $this->target_user_id,
            'actor_name' => $this->actor_name,
            'actor_email' => $this->actor_email,
            'actor' => $this->whenLoaded('actor', fn () => $this->actor ? [
                'id' => $this->actor->id,
                'name' => $this->actor->name,
                'email' => $this->actor->email,
                'role' => $this->actor->roleLabel(),
                'avatar' => $this->actor->avatar,
            ] : null),
            'target_user' => $this->whenLoaded('targetUser', fn () => $this->targetUser ? [
                'id' => $this->targetUser->id,
                'name' => $this->targetUser->name,
                'email' => $this->targetUser->email,
            ] : null),
            'category' => $this->category,
            'action' => $this->action,
            'description' => $this->description,
            'subject_type' => $this->subject_type,
            'subject_id' => $this->subject_id,
            'metadata' => $this->metadata,
            'ip_address' => $this->ip_address,
            'created_at' => $this->created_at,
        ];
    }
}
