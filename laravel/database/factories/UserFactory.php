<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_ACTIVE,
            'email_verified_at' => now(),
            'approved_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
        ];
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    /**
     * Indicate that the user is an administrator.
     */
    public function admin(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => User::ROLE_ADMIN,
            'status' => User::STATUS_ACTIVE,
        ]);
    }

    /**
     * Indicate that the user is waiting for administrator approval.
     */
    public function pendingApproval(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => User::STATUS_PENDING_APPROVAL,
            'approved_at' => null,
        ]);
    }

    /**
     * Indicate that the user was invited and has not yet activated their account.
     */
    public function invited(?string $rawToken = null): static
    {
        $token = $rawToken ?? Str::random(64);

        return $this->state(fn (array $attributes) => [
            'status' => User::STATUS_INVITED,
            'email_verified_at' => null,
            'approved_at' => null,
            'invitation_token' => hash('sha256', $token),
            'invitation_sent_at' => now(),
            'invitation_expires_at' => now()->addHours(48),
        ]);
    }

    /**
     * Indicate that the user account has been deactivated by an administrator.
     */
    public function inactive(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => User::STATUS_INACTIVE,
        ]);
    }
}
