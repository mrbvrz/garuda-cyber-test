<?php

namespace Tests\Feature;

use App\Mail\UserApprovedMail;
use App\Mail\UserInvitationMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_non_admin_cannot_access_user_management_endpoints(): void
    {
        $author = User::factory()->create([
            'email' => 'penulis@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
        ]);

        $token = $author->createToken('test')->plainTextToken;

        $this->withToken($token)->getJson('/api/users')->assertStatus(403);
        $this->withToken($token)->postJson('/api/users', [
            'name' => 'Baru',
            'email' => 'baru@hsrtech.id',
            'role' => 'author',
        ])->assertStatus(403);
        $this->withToken($token)->putJson("/api/users/{$author->id}", [
            'name' => 'Ubah',
            'email' => 'penulis@hsrtech.id',
            'role' => 'admin',
        ])->assertStatus(403);
        $this->withToken($token)->postJson("/api/users/{$author->id}/approve")->assertStatus(403);
        $this->withToken($token)->postJson("/api/users/{$author->id}/deactivate")->assertStatus(403);
        $this->withToken($token)->postJson("/api/users/{$author->id}/reactivate")->assertStatus(403);
        $this->withToken($token)->postJson("/api/users/{$author->id}/resend-invitation")->assertStatus(403);
        $this->withToken($token)->deleteJson("/api/users/{$author->id}")->assertStatus(403);
        $this->withToken($token)->getJson('/api/users/email-previews/invitation')->assertStatus(403);
    }

    public function test_admin_can_invite_resend_edit_approve_and_delete_users(): void
    {
        Mail::fake();

        $admin = User::factory()->admin()->create([
            'name' => 'Nadira Kusuma',
            'email' => 'nadira@hsrtech.id',
        ]);
        $pending = User::factory()->pendingApproval()->create([
            'name' => 'Calon Penulis',
            'email' => 'calon@hsrtech.id',
            'password' => 'CalonPass#2026',
        ]);

        $token = $admin->createToken('admin_token')->plainTextToken;

        // 1. Admin invites a new user via POST /api/users
        $inviteResponse = $this->withToken($token)
            ->postJson('/api/users', [
                'name' => 'Raka Undangan',
                'email' => 'raka-invite@hsrtech.id',
                'role' => 'author',
            ])
            ->assertStatus(201)
            ->assertJsonPath('title', 'Undangan Terkirim')
            ->assertJsonPath('user.status', User::STATUS_INVITED)
            ->assertJsonPath('user.role', User::ROLE_AUTHOR);

        $invitedId = $inviteResponse->json('user.id');
        Mail::assertSent(UserInvitationMail::class, fn (UserInvitationMail $mail): bool => $mail->hasTo('raka-invite@hsrtech.id'));

        // 2. Admin resends invitation
        Mail::fake();
        $this->withToken($token)
            ->postJson("/api/users/{$invitedId}/resend-invitation")
            ->assertStatus(200)
            ->assertJsonPath('title', 'Undangan Dikirim Ulang');
        Mail::assertSent(UserInvitationMail::class, fn (UserInvitationMail $mail): bool => $mail->hasTo('raka-invite@hsrtech.id'));

        // 3. Admin approves pending registration & triggers UserApprovedMail
        Mail::fake();
        $this->withToken($token)
            ->postJson("/api/users/{$pending->id}/approve")
            ->assertStatus(200)
            ->assertJsonPath('title', 'Pengguna Disetujui')
            ->assertJsonPath('user.status', User::STATUS_ACTIVE);

        Mail::assertSent(UserApprovedMail::class, fn (UserApprovedMail $mail): bool => $mail->hasTo('calon@hsrtech.id'));

        // Approved user can now log in
        $this->postJson('/api/login', [
            'email' => 'calon@hsrtech.id',
            'password' => 'CalonPass#2026',
        ])->assertStatus(200)->assertJsonStructure(['token']);

        // 4. Admin updates user role/name
        $this->withToken($token)
            ->putJson("/api/users/{$pending->id}", [
                'name' => 'Calon Penulis Senior',
                'email' => 'calon@hsrtech.id',
                'role' => 'admin',
            ])
            ->assertStatus(200)
            ->assertJsonPath('user.name', 'Calon Penulis Senior')
            ->assertJsonPath('user.role', User::ROLE_ADMIN);

        // Cannot demote self
        $this->withToken($token)
            ->putJson("/api/users/{$admin->id}", [
                'name' => 'Nadira Kusuma',
                'email' => 'nadira@hsrtech.id',
                'role' => 'author',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['role']);

        // 5. Filter users by status & summary counters
        $this->withToken($token)
            ->getJson('/api/users?status=invited')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('summary.total_users', 3)
            ->assertJsonPath('summary.active_users', 2)
            ->assertJsonPath('summary.invited_users', 1)
            ->assertJsonPath('summary.pending_approval_users', 0);

        // 6. Cannot delete self, can delete invited user
        $this->withToken($token)
            ->deleteJson("/api/users/{$admin->id}")
            ->assertStatus(422);

        $this->withToken($token)
            ->deleteJson("/api/users/{$invitedId}")
            ->assertStatus(200)
            ->assertJsonPath('title', 'Pengguna Dihapus');

        $this->assertDatabaseMissing('users', ['id' => $invitedId]);
    }

    public function test_admin_can_render_all_four_hsr_styled_email_templates(): void
    {
        $admin = User::factory()->admin()->create([
            'name' => 'Nadira Kusuma',
            'email' => 'nadira@hsrtech.id',
        ]);
        $token = $admin->createToken('admin_token')->plainTextToken;

        $expectedPhrases = [
            'invitation' => 'Aktifkan Akun Sekarang',
            'registration-pending' => 'Menunggu Persetujuan Administrator',
            'approved' => 'Masuk ke Dasbor',
            'password-reset' => 'Atur Ulang Kata Sandi',
        ];

        foreach ($expectedPhrases as $template => $phrase) {
            $response = $this->withToken($token)
                ->getJson("/api/users/email-previews/{$template}")
                ->assertStatus(200)
                ->assertJsonStructure(['template', 'subject', 'html']);

            $html = (string) $response->json('html');
            $this->assertStringContainsString('alt="HSRTECH"', $html);
            $this->assertStringContainsString('data:image/png;base64,', $html);
            $this->assertStringContainsString('Uncut Sans', $html);
            $this->assertStringContainsString('#FBECE1', $html);
            $this->assertStringNotContainsString('Meja Redaksi', $html);
            $this->assertStringContainsString($phrase, $html);
        }

        $this->withToken($token)
            ->getJson('/api/users/email-previews/unknown-template')
            ->assertStatus(404);
    }

    public function test_users_endpoint_reports_currently_active_online_status(): void
    {
        $admin = User::factory()->admin()->create([
            'name' => 'Nadira Kusuma',
            'email' => 'nadira@hsrtech.id',
        ]);
        $activeAuthor = User::factory()->create([
            'name' => 'Bagas Aktif',
            'email' => 'bagas@hsrtech.id',
        ]);
        $offlineAuthor = User::factory()->create([
            'name' => 'Sinta Offline',
            'email' => 'sinta@hsrtech.id',
        ]);

        $adminToken = $admin->createToken('admin_token')->plainTextToken;
        $authorToken = $activeAuthor->createToken('author_token')->plainTextToken;

        $res = $this->withToken($adminToken)
            ->getJson('/api/users?per_page=10')
            ->assertStatus(200);

        $rows = collect($res->json('data'))->keyBy('id');
        $this->assertTrue((bool) $rows[$admin->id]['is_online']);
        $this->assertTrue((bool) $rows[$activeAuthor->id]['is_online']);
        $this->assertFalse((bool) $rows[$offlineAuthor->id]['is_online']);

        // Author logs out -> immediately no longer marked online
        $this->app['auth']->forgetGuards();
        $this->withToken($authorToken)->postJson('/api/logout')->assertStatus(200);

        $this->app['auth']->forgetGuards();
        $afterLogout = $this->withToken($adminToken)
            ->getJson('/api/users?per_page=10')
            ->assertStatus(200);

        $rowsAfter = collect($afterLogout->json('data'))->keyBy('id');
        $this->assertTrue((bool) $rowsAfter[$admin->id]['is_online']);
        $this->assertFalse((bool) $rowsAfter[$activeAuthor->id]['is_online']);
    }

    public function test_admin_can_deactivate_and_reactivate_user_and_block_login(): void
    {
        $admin = User::factory()->admin()->create([
            'name' => 'Nadira Kusuma',
            'email' => 'nadira@hsrtech.id',
        ]);
        $author = User::factory()->create([
            'name' => 'Bagas Penulis',
            'email' => 'bagas@hsrtech.id',
            'password' => 'BagasPass#2026',
        ]);

        $adminToken = $admin->createToken('admin_token')->plainTextToken;
        $author->createToken('author_active_session');

        // Cannot deactivate self
        $this->withToken($adminToken)
            ->postJson("/api/users/{$admin->id}/deactivate")
            ->assertStatus(422);

        // Admin deactivates active user -> revokes tokens & sets inactive status
        $this->withToken($adminToken)
            ->postJson("/api/users/{$author->id}/deactivate")
            ->assertStatus(200)
            ->assertJsonPath('title', 'Pengguna Dinonaktifkan')
            ->assertJsonPath('user.status', User::STATUS_INACTIVE)
            ->assertJsonPath('user.is_online', false);

        $this->assertDatabaseHas('users', [
            'id' => $author->id,
            'status' => User::STATUS_INACTIVE,
        ]);
        $this->assertDatabaseCount('personal_access_tokens', 1);

        // Deactivated user cannot log in
        $this->postJson('/api/login', [
            'email' => 'bagas@hsrtech.id',
            'password' => 'BagasPass#2026',
        ])
            ->assertStatus(403)
            ->assertJsonPath('title', 'Akun Dinonaktifkan');

        // Status filter returns inactive user and summary reflects inactive_users
        $this->withToken($adminToken)
            ->getJson('/api/users?status=inactive')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $author->id)
            ->assertJsonPath('summary.inactive_users', 1);

        // Admin reactivates user -> can log in again
        $this->withToken($adminToken)
            ->postJson("/api/users/{$author->id}/reactivate")
            ->assertStatus(200)
            ->assertJsonPath('title', 'Pengguna Diaktifkan Kembali')
            ->assertJsonPath('user.status', User::STATUS_ACTIVE);

        $this->postJson('/api/login', [
            'email' => 'bagas@hsrtech.id',
            'password' => 'BagasPass#2026',
        ])->assertStatus(200)->assertJsonStructure(['token']);
    }
}
