<?php

namespace Tests\Feature;

use App\Mail\PasswordResetMail;
use App\Mail\RegistrationPendingMail;
use App\Mail\UserApprovedMail;
use App\Mail\UserInvitationMail;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Tests\TestCase;

class ActivityLogTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_and_non_admin_users_cannot_access_activity_logs(): void
    {
        $this->getJson('/api/activity-logs')->assertStatus(401);

        $author = User::factory()->create([
            'email' => 'bagas@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
        ]);
        $authorToken = $author->createToken('author')->plainTextToken;

        $this->withToken($authorToken)
            ->getJson('/api/activity-logs')
            ->assertStatus(403);
    }

    public function test_all_user_auth_profile_avatar_post_draft_and_admin_actions_are_logged(): void
    {
        Mail::fake();

        $admin = User::factory()->admin()->create([
            'name' => 'Nadira Kusuma',
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ]);

        // 1. Register
        $registerResponse = $this->postJson('/api/register', [
            'name' => 'Raka Wijaya',
            'email' => 'raka@hsrtech.id',
            'password' => 'RakaTechId#2026',
            'password_confirmation' => 'RakaTechId#2026',
        ])->assertStatus(201);
        $rakaId = (int) $registerResponse->json('user.id');

        // 2. Admin login & approve registration
        $adminLogin = $this->postJson('/api/login', [
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ])->assertStatus(200);
        $adminToken = (string) $adminLogin->json('token');

        $this->withToken($adminToken)
            ->postJson("/api/users/{$rakaId}/approve")
            ->assertStatus(200);

        // 3. Admin invite & accept invitation
        $sentActivationUrl = '';
        $this->withToken($adminToken)
            ->postJson('/api/users', [
                'name' => 'Dina Undangan',
                'email' => 'dina@hsrtech.id',
                'role' => 'author',
            ])
            ->assertStatus(201);

        Mail::assertSent(UserInvitationMail::class, function (UserInvitationMail $mail) use (&$sentActivationUrl): bool {
            $sentActivationUrl = $mail->activationUrl;

            return $mail->hasTo('dina@hsrtech.id');
        });
        $inviteQuery = [];
        parse_str((string) parse_url($sentActivationUrl, PHP_URL_QUERY), $inviteQuery);

        $this->postJson('/api/invitations/accept', [
            'email' => 'dina@hsrtech.id',
            'token' => $inviteQuery['token'],
            'password' => 'DinaAktif#2026',
            'password_confirmation' => 'DinaAktif#2026',
        ])->assertStatus(200);

        // 4. Approved author login, name update, avatar update, password update, forgot & reset password
        $this->app['auth']->forgetGuards();

        $rakaLogin = $this->postJson('/api/login', [
            'email' => 'raka@hsrtech.id',
            'password' => 'RakaTechId#2026',
        ])->assertStatus(200);
        $rakaToken = (string) $rakaLogin->json('token');

        $this->app['auth']->forgetGuards();

        $this->withToken($rakaToken)
            ->putJson('/api/profile', [
                'name' => 'Raka Wijaya Baru',
                'email' => 'raka@hsrtech.id',
                'job_title' => 'Penulis Senior',
            ])
            ->assertStatus(200);

        $this->withToken($rakaToken)
            ->putJson('/api/profile/avatar', [
                'avatar' => 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4',
                'source' => 'upload',
            ])
            ->assertStatus(200);

        $this->withToken($rakaToken)
            ->putJson('/api/profile/password', [
                'current_password' => 'RakaTechId#2026',
                'password' => 'RakaBaru#2026',
                'password_confirmation' => 'RakaBaru#2026',
            ])
            ->assertStatus(200);

        // 5. Create post, update content, change status to draft, delete post
        $createPostResponse = $this->withToken($rakaToken)
            ->postJson('/api/posts', [
                'title' => 'Catatan Arsitektur Riwayat',
                'content' => '<p>Konten berita uji coba untuk audit trail admin.</p>',
                'status' => 'published',
            ])
            ->assertStatus(201);
        $postId = (string) $createPostResponse->json('data.id');
        $this->assertTrue(Str::isUuid($postId));

        $this->withToken($rakaToken)
            ->putJson("/api/posts/{$postId}", [
                'title' => 'Catatan Arsitektur Riwayat Revisi',
                'content' => '<p>Konten berita revisi untuk audit trail admin.</p>',
                'status' => 'published',
            ])
            ->assertStatus(200);

        $this->withToken($rakaToken)
            ->putJson("/api/posts/{$postId}", [
                'title' => 'Catatan Arsitektur Riwayat Revisi',
                'content' => '<p>Konten berita revisi untuk audit trail admin.</p>',
                'status' => 'draft',
            ])
            ->assertStatus(200);

        $this->withToken($rakaToken)
            ->deleteJson("/api/posts/{$postId}")
            ->assertStatus(200);

        // 6. Logout, forgot password, reset password
        $this->withToken($rakaToken)
            ->postJson('/api/logout')
            ->assertStatus(200);

        $sentResetUrl = '';
        $this->postJson('/api/forgot-password', [
            'email' => 'raka@hsrtech.id',
        ])->assertStatus(200);

        Mail::assertSent(PasswordResetMail::class, function (PasswordResetMail $mail) use (&$sentResetUrl): bool {
            $sentResetUrl = $mail->resetUrl;

            return $mail->hasTo('raka@hsrtech.id');
        });
        $resetQuery = [];
        parse_str((string) parse_url($sentResetUrl, PHP_URL_QUERY), $resetQuery);

        $this->postJson('/api/reset-password', [
            'email' => 'raka@hsrtech.id',
            'token' => $resetQuery['token'],
            'password' => 'RakaReset#2026',
            'password_confirmation' => 'RakaReset#2026',
        ])->assertStatus(200);

        // 7. Admin deletes Dina
        $this->app['auth']->forgetGuards();
        $dina = User::where('email', 'dina@hsrtech.id')->firstOrFail();
        $this->withToken($adminToken)
            ->deleteJson("/api/users/{$dina->id}")
            ->assertStatus(200);

        Mail::assertSent(RegistrationPendingMail::class);
        Mail::assertSent(UserApprovedMail::class);

        // Verify all expected actions exist in activity_logs
        $actions = ActivityLog::query()->pluck('action')->all();
        foreach ([
            'register',
            'login',
            'user_approved',
            'user_invited',
            'invitation_accepted',
            'name_updated',
            'avatar_updated',
            'password_updated',
            'post_created',
            'post_updated',
            'post_status_changed',
            'post_deleted',
            'logout',
            'forgot_password',
            'reset_password',
            'user_deleted',
        ] as $expectedAction) {
            $this->assertContains($expectedAction, $actions, "Missing activity log action: {$expectedAction}");
        }

        // Verify admin API endpoint with filters & search
        $allLogs = $this->withToken($adminToken)
            ->getJson('/api/activity-logs?per_page=20')
            ->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'actor_name', 'actor_email', 'category', 'action', 'description', 'created_at'],
                ],
                'meta' => ['current_page', 'last_page', 'per_page', 'total'],
                'summary' => ['total_logs', 'today_logs', 'auth_logs', 'profile_logs', 'post_logs', 'user_management_logs'],
                'actors',
            ]);

        $this->assertGreaterThanOrEqual(16, (int) $allLogs->json('summary.total_logs'));

        // Filter by category=post & action=post_status_changed
        $draftLogs = $this->withToken($adminToken)
            ->getJson('/api/activity-logs?category=post&action=post_status_changed')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.metadata.old_status', 'published')
            ->assertJsonPath('data.0.metadata.new_status', 'draft');
        $this->assertStringContainsString('Draf', (string) $draftLogs->json('data.0.description'));

        // Filter by user_id
        $this->withToken($adminToken)
            ->getJson("/api/activity-logs?user_id={$rakaId}&action=avatar_updated")
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        // Case-insensitive search
        $this->withToken($adminToken)
            ->getJson('/api/activity-logs?search=mengganti%20nama')
            ->assertStatus(200)
            ->assertJsonPath('data.0.action', 'name_updated');
    }
}
