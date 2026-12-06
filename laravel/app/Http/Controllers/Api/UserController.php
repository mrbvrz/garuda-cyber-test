<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Mail\MailDispatcher;
use App\Mail\PasswordResetMail;
use App\Mail\RegistrationPendingMail;
use App\Mail\UserApprovedMail;
use App\Mail\UserInvitationMail;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class UserController extends Controller
{
    /**
     * List users with server-side pagination, search, role/status filtering, and summary counters.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->ensureAdmin($request);

        $perPage = $this->resolvePerPage($request);
        $activeThreshold = now()->subMinutes(5);

        $query = User::withCount('posts')
            ->withExists([
                'tokens as has_active_session' => function ($subQuery) use ($activeThreshold): void {
                    $subQuery->where(function ($tokenQuery) use ($activeThreshold): void {
                        $tokenQuery->where('last_used_at', '>=', $activeThreshold)
                            ->orWhere(function ($freshToken) use ($activeThreshold): void {
                                $freshToken->whereNull('last_used_at')
                                    ->where('created_at', '>=', $activeThreshold);
                            });
                    });
                },
            ]);

        $this->applyCaseInsensitiveSearch($query, $request, ['name', 'email']);

        $status = $request->query('status');
        if (in_array($status, [User::STATUS_ACTIVE, User::STATUS_PENDING_APPROVAL, User::STATUS_INVITED, User::STATUS_INACTIVE], true)) {
            $query->where('status', $status);
        }

        $role = $request->query('role');
        if (in_array($role, [User::ROLE_ADMIN, User::ROLE_AUTHOR], true)) {
            if ($role === User::ROLE_ADMIN) {
                $query->where(function ($subQuery): void {
                    $subQuery->where('role', User::ROLE_ADMIN)
                        ->orWhere('email', 'nadira@hsrtech.id');
                });
            } else {
                $query->where('role', User::ROLE_AUTHOR)
                    ->where('email', '!=', 'nadira@hsrtech.id');
            }
        }

        if ($request->query('sort') === 'latest') {
            $query->orderByDesc('created_at')
                ->orderByDesc('id');
        } elseif ($request->query('sort') === 'priority') {
            $query->orderByRaw("CASE status WHEN 'pending_approval' THEN 0 WHEN 'invited' THEN 1 ELSE 2 END")
                ->orderByDesc('id');
        } else {
            $query->orderByDesc('posts_count')
                ->orderBy('id');
        }

        $users = $query->paginate($perPage);

        $statusCounts = User::query()
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $adminCount = User::query()
            ->where(function ($subQuery): void {
                $subQuery->where('role', User::ROLE_ADMIN)
                    ->orWhere('email', 'nadira@hsrtech.id');
            })
            ->count();

        $totalUsers = (int) $statusCounts->sum();

        return UserResource::collection($users)->additional([
            'summary' => [
                'total_users' => $totalUsers,
                'active_users' => (int) ($statusCounts[User::STATUS_ACTIVE] ?? 0),
                'pending_approval_users' => (int) ($statusCounts[User::STATUS_PENDING_APPROVAL] ?? 0),
                'invited_users' => (int) ($statusCounts[User::STATUS_INVITED] ?? 0),
                'inactive_users' => (int) ($statusCounts[User::STATUS_INACTIVE] ?? 0),
                'admin_users' => $adminCount,
                'author_users' => max(0, $totalUsers - $adminCount),
            ],
        ]);
    }

    /**
     * Create a new invited user and send an activation invitation email.
     */
    public function store(Request $request): JsonResponse
    {
        $admin = $this->ensureAdmin($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'role' => ['required', 'string', Rule::in([User::ROLE_ADMIN, User::ROLE_AUTHOR])],
            'avatar' => ['nullable', 'string', 'max:2097152'],
        ], [
            'name.required' => 'Nama lengkap wajib diisi.',
            'name.min' => 'Nama lengkap minimal 3 karakter.',
            'name.max' => 'Nama lengkap maksimal 255 karakter.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
            'email.unique' => 'Alamat email sudah terdaftar di sistem.',
            'role.required' => 'Peran pengguna wajib dipilih.',
            'role.in' => 'Peran pengguna harus Administrator atau Penulis.',
            'avatar.string' => 'Format data avatar tidak valid.',
            'avatar.max' => 'Ukuran data avatar terlalu besar.',
        ]);

        $rawToken = Str::random(64);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'role' => $validated['role'],
            'avatar' => $validated['avatar'] ?? null,
            'status' => User::STATUS_INVITED,
            'password' => Str::random(32),
            'email_verified_at' => null,
            'approved_at' => null,
            'invitation_token' => hash('sha256', $rawToken),
            'invitation_sent_at' => now(),
            'invitation_expires_at' => now()->addHours(48),
        ]);

        $activationUrl = $this->buildActivationUrl($user->email, $rawToken);
        MailDispatcher::send($user->email, new UserInvitationMail($user, $admin->name, $activationUrl), 'users.invite');

        ActivityLog::record(
            actor: $admin,
            category: ActivityLog::CATEGORY_USER_MANAGEMENT,
            action: 'user_invited',
            description: "{$admin->name} mengundang {$user->name} ({$user->email}) sebagai ".($user->isAdmin() ? 'Administrator' : 'Penulis').'.',
            targetUser: $user,
            subjectType: 'user',
            subjectId: $user->id,
            metadata: ['email' => $user->email, 'role' => $user->roleLabel()],
            request: $request,
        );

        $extra = [
            'user' => new UserResource($user->loadCount('posts')),
        ];

        if (app()->environment(['local', 'testing'])) {
            $extra['activation_url'] = $activationUrl;
        }

        return $this->apiMessageResponse(
            'Undangan Terkirim',
            "Undangan bergabung telah dikirim ke {$user->email}. Akun akan aktif setelah tautan undangan diklik.",
            $extra,
            201,
        );
    }

    /**
     * Update a user's name, email, and role.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $admin = $this->ensureAdmin($request);
        $target = User::findOrFail($id);

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:255'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($target->id),
            ],
            'role' => ['required', 'string', Rule::in([User::ROLE_ADMIN, User::ROLE_AUTHOR])],
            'avatar' => ['nullable', 'string', 'max:2097152'],
        ], [
            'name.required' => 'Nama lengkap wajib diisi.',
            'name.min' => 'Nama lengkap minimal 3 karakter.',
            'name.max' => 'Nama lengkap maksimal 255 karakter.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
            'email.unique' => 'Alamat email sudah digunakan akun lain.',
            'role.required' => 'Peran pengguna wajib dipilih.',
            'role.in' => 'Peran pengguna harus Administrator atau Penulis.',
            'avatar.string' => 'Format data avatar tidak valid.',
            'avatar.max' => 'Ukuran data avatar terlalu besar.',
        ]);

        if ($target->id === $admin->id && $validated['role'] !== User::ROLE_ADMIN) {
            throw ValidationException::withMessages([
                'role' => ['Anda tidak dapat menurunkan peran administrator pada akun yang sedang digunakan.'],
            ]);
        }

        $target->update($validated);
        $freshTarget = $target->fresh();

        ActivityLog::record(
            actor: $admin,
            category: ActivityLog::CATEGORY_USER_MANAGEMENT,
            action: 'user_updated',
            description: "{$admin->name} memperbarui akun {$freshTarget->name} ({$freshTarget->email}).",
            targetUser: $freshTarget,
            subjectType: 'user',
            subjectId: $freshTarget->id,
            metadata: ['role' => $freshTarget->roleLabel()],
            request: $request,
        );

        return $this->apiMessageResponse(
            'Pengguna Diperbarui',
            "Informasi akun {$target->name} berhasil disimpan.",
            [
                'user' => new UserResource($target->fresh()->loadCount('posts')),
            ],
        );
    }

    /**
     * Approve a pending user registration, activate the account, and send confirmation email.
     */
    public function approve(Request $request, int $id): JsonResponse
    {
        $admin = $this->ensureAdmin($request);
        $target = User::findOrFail($id);

        if ($target->statusLabel() !== User::STATUS_PENDING_APPROVAL) {
            return $this->apiMessageResponse(
                'Status Tidak Memerlukan Persetujuan',
                'Akun pengguna ini tidak sedang berstatus menunggu persetujuan.',
                [],
                422,
            );
        }

        $target->update([
            'status' => User::STATUS_ACTIVE,
            'email_verified_at' => $target->email_verified_at ?? now(),
            'approved_at' => now(),
            'approved_by' => $admin->id,
        ]);

        $loginUrl = $this->frontendBaseUrl().'/login';
        MailDispatcher::send($target->email, new UserApprovedMail($target->fresh(), $admin->name, $loginUrl), 'users.approve');

        $approvedTarget = $target->fresh();
        ActivityLog::record(
            actor: $admin,
            category: ActivityLog::CATEGORY_USER_MANAGEMENT,
            action: 'user_approved',
            description: "{$admin->name} menyetujui pendaftaran akun {$approvedTarget->name} ({$approvedTarget->email}).",
            targetUser: $approvedTarget,
            subjectType: 'user',
            subjectId: $approvedTarget->id,
            metadata: ['email' => $approvedTarget->email],
            request: $request,
        );

        return $this->apiMessageResponse(
            'Pengguna Disetujui',
            "Akun {$target->name} kini telah aktif dan email pemberitahuan dikirim ke {$target->email}.",
            [
                'user' => new UserResource($target->fresh()->loadCount('posts')),
            ],
        );
    }

    /**
     * Deactivate an active user account, revoke active tokens, and prevent future login.
     */
    public function deactivate(Request $request, int $id): JsonResponse
    {
        $admin = $this->ensureAdmin($request);
        $target = User::findOrFail($id);

        if ($target->id === $admin->id) {
            return $this->apiMessageResponse(
                'Aksi Tidak Diizinkan',
                'Anda tidak dapat menonaktifkan akun administrator yang sedang Anda gunakan.',
                [],
                422,
            );
        }

        if ($target->statusLabel() !== User::STATUS_ACTIVE) {
            return $this->apiMessageResponse(
                'Status Tidak Dapat Dinonaktifkan',
                'Hanya akun pengguna dengan status aktif yang dapat dinonaktifkan.',
                [],
                422,
            );
        }

        $target->update([
            'status' => User::STATUS_INACTIVE,
        ]);
        $target->tokens()->delete();

        $freshTarget = $target->fresh()->loadCount('posts');
        ActivityLog::record(
            actor: $admin,
            category: ActivityLog::CATEGORY_USER_MANAGEMENT,
            action: 'user_deactivated',
            description: "{$admin->name} menonaktifkan akun {$freshTarget->name} ({$freshTarget->email}).",
            targetUser: $freshTarget,
            subjectType: 'user',
            subjectId: $freshTarget->id,
            metadata: ['email' => $freshTarget->email],
            request: $request,
        );

        return $this->apiMessageResponse(
            'Pengguna Dinonaktifkan',
            "Akun {$freshTarget->name} dinonaktifkan dan tidak dapat digunakan untuk masuk.",
            [
                'user' => new UserResource($freshTarget),
            ],
        );
    }

    /**
     * Reactivate a previously deactivated user account so they can sign in again.
     */
    public function reactivate(Request $request, int $id): JsonResponse
    {
        $admin = $this->ensureAdmin($request);
        $target = User::findOrFail($id);

        if ($target->statusLabel() !== User::STATUS_INACTIVE) {
            return $this->apiMessageResponse(
                'Akun Tidak Sedang Nonaktif',
                'Pengaktifan ulang hanya berlaku untuk akun yang berstatus nonaktif.',
                [],
                422,
            );
        }

        $target->update([
            'status' => User::STATUS_ACTIVE,
            'approved_at' => $target->approved_at ?? now(),
            'approved_by' => $target->approved_by ?? $admin->id,
        ]);

        $freshTarget = $target->fresh()->loadCount('posts');
        ActivityLog::record(
            actor: $admin,
            category: ActivityLog::CATEGORY_USER_MANAGEMENT,
            action: 'user_reactivated',
            description: "{$admin->name} mengaktifkan kembali akun {$freshTarget->name} ({$freshTarget->email}).",
            targetUser: $freshTarget,
            subjectType: 'user',
            subjectId: $freshTarget->id,
            metadata: ['email' => $freshTarget->email],
            request: $request,
        );

        return $this->apiMessageResponse(
            'Pengguna Diaktifkan Kembali',
            "Akun {$freshTarget->name} kini aktif kembali dan siap digunakan.",
            [
                'user' => new UserResource($freshTarget),
            ],
        );
    }

    /**
     * Regenerate token and resend an invitation email to an invited user.
     */
    public function resendInvitation(Request $request, int $id): JsonResponse
    {
        $admin = $this->ensureAdmin($request);
        $target = User::findOrFail($id);

        if ($target->statusLabel() !== User::STATUS_INVITED) {
            return $this->apiMessageResponse(
                'Undangan Tidak Diperlukan',
                'Pengiriman ulang undangan hanya berlaku untuk pengguna berstatus undangan.',
                [],
                422,
            );
        }

        $rawToken = Str::random(64);
        $target->update([
            'invitation_token' => hash('sha256', $rawToken),
            'invitation_sent_at' => now(),
            'invitation_expires_at' => now()->addHours(48),
        ]);

        $activationUrl = $this->buildActivationUrl($target->email, $rawToken);
        MailDispatcher::send($target->email, new UserInvitationMail($target->fresh(), $admin->name, $activationUrl), 'users.resend_invitation');

        ActivityLog::record(
            actor: $admin,
            category: ActivityLog::CATEGORY_USER_MANAGEMENT,
            action: 'user_invitation_resent',
            description: "{$admin->name} mengirim ulang undangan aktivasi ke {$target->email}.",
            targetUser: $target,
            subjectType: 'user',
            subjectId: $target->id,
            metadata: ['email' => $target->email],
            request: $request,
        );

        $extra = [
            'user' => new UserResource($target->fresh()->loadCount('posts')),
        ];

        if (app()->environment(['local', 'testing'])) {
            $extra['activation_url'] = $activationUrl;
        }

        return $this->apiMessageResponse(
            'Undangan Dikirim Ulang',
            "Tautan undangan baru telah dikirimkan ke {$target->email}.",
            $extra,
        );
    }

    /**
     * Permanently delete a user account (cannot delete currently active admin self).
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $admin = $this->ensureAdmin($request);
        $target = User::findOrFail($id);

        if ($target->id === $admin->id) {
            return $this->apiMessageResponse(
                'Aksi Tidak Diizinkan',
                'Anda tidak dapat menghapus akun administrator yang sedang Anda gunakan.',
                [],
                422,
            );
        }

        $postsCount = $target->posts()->count();
        if ($postsCount > 0) {
            return $this->apiMessageResponse(
                'Pengguna Tidak Dapat Dihapus',
                "Tidak dapat menghapus {$target->name} karena sudah memiliki {$postsCount} artikel. Hapus artikel miliknya terlebih dahulu sebelum menghapus pengguna.",
                ['posts_count' => $postsCount],
                422,
            );
        }

        $deletedId = $target->id;
        $deletedName = $target->name;
        $deletedEmail = $target->email;
        $deletedStatus = $target->statusLabel();
        $target->tokens()->delete();
        $target->delete();

        ActivityLog::record(
            actor: $admin,
            category: ActivityLog::CATEGORY_USER_MANAGEMENT,
            action: 'user_deleted',
            description: "{$admin->name} menghapus akun {$deletedName} ({$deletedEmail}).",
            subjectType: 'user',
            subjectId: $deletedId,
            metadata: [
                'deleted_name' => $deletedName,
                'deleted_email' => $deletedEmail,
                'previous_status' => $deletedStatus,
            ],
            request: $request,
        );

        return $this->apiMessageResponse(
            'Pengguna Dihapus',
            "Akun {$deletedName} berhasil dihapus dari sistem.",
        );
    }

    /**
     * Render any of the 4 branded backend email templates for admin inspection.
     */
    public function emailPreview(Request $request, string $template): JsonResponse
    {
        $admin = $this->ensureAdmin($request);

        $sampleInvited = new User([
            'name' => 'Raka Wijaya',
            'email' => 'raka@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_INVITED,
        ]);

        $samplePending = new User([
            'name' => 'Sinta Dewi',
            'email' => 'sinta@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_PENDING_APPROVAL,
        ]);

        $sampleActive = new User([
            'name' => 'Sinta Dewi',
            'email' => 'sinta@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_ACTIVE,
        ]);

        $baseUrl = $this->frontendBaseUrl();

        $mailable = match ($template) {
            'invitation' => new UserInvitationMail(
                $sampleInvited,
                $admin->name,
                $baseUrl.'/activate-account?token=contoh-token-undangan&email=raka%40hsrtech.id',
            ),
            'registration-pending' => new RegistrationPendingMail($samplePending),
            'approved' => new UserApprovedMail($sampleActive, $admin->name, $baseUrl.'/login'),
            'password-reset' => new PasswordResetMail(
                $sampleActive,
                $baseUrl.'/reset-password?token=contoh-token-reset&email=sinta%40hsrtech.id',
            ),
            default => null,
        };

        if (! $mailable) {
            return $this->apiMessageResponse(
                'Template Tidak Ditemukan',
                'Template email yang diminta tidak tersedia.',
                [],
                404,
            );
        }

        return response()->json([
            'template' => $template,
            'subject' => $mailable->envelope()->subject,
            'html' => $mailable->render(),
        ]);
    }

    private function ensureAdmin(Request $request): User
    {
        /** @var User|null $user */
        $user = $request->user();

        if (! $user || ! $user->isAdmin()) {
            abort(403, 'Layanan manajemen pengguna hanya tersedia untuk administrator.');
        }

        return $user;
    }

    private function frontendBaseUrl(): string
    {
        return rtrim((string) config('app.frontend_url', 'http://localhost:3000'), '/');
    }

    private function buildActivationUrl(string $email, string $rawToken): string
    {
        return $this->frontendBaseUrl()
            .'/activate-account?token='.urlencode($rawToken)
            .'&email='.urlencode($email);
    }
}
