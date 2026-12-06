<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Mail\MailDispatcher;
use App\Mail\PasswordResetMail;
use App\Mail\RegistrationPendingMail;
use App\Models\ActivityLog;
use App\Models\User;
use App\Support\AuthRateLimiter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    public function __construct(private readonly AuthRateLimiter $rateLimiter) {}

    /**
     * Return the authenticated user so route caching can stay enabled in production.
     */
    public function me(Request $request): UserResource
    {
        return new UserResource($request->user());
    }

    /**
     * Register a new author account in pending_approval status and send confirmation email.
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $this->rateLimiter->hitRegistration($request, $validated['email']);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => $validated['password'],
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_PENDING_APPROVAL,
            'email_verified_at' => null,
            'approved_at' => null,
        ]);

        MailDispatcher::send($user->email, new RegistrationPendingMail($user), 'auth.register');

        ActivityLog::record(
            actor: $user,
            category: ActivityLog::CATEGORY_AUTH,
            action: 'register',
            description: "{$user->name} ({$user->email}) mendaftar akun penulis baru (menunggu persetujuan admin).",
            subjectType: 'user',
            subjectId: $user->id,
            metadata: ['email' => $user->email, 'status' => $user->statusLabel()],
            request: $request,
        );

        return $this->apiMessageResponse(
            'Pendaftaran Berhasil',
            "Akun penulis {$user->name} berhasil didaftarkan dan menunggu persetujuan administrator. Notifikasi telah dikirim ke {$user->email}.",
            [
                'user' => new UserResource($user),
                'requires_approval' => true,
            ],
            201,
        );
    }

    /**
     * Authenticate an active user and issue a Sanctum personal access token.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $this->rateLimiter->assertLoginAllowed($request, $validated['email']);

        $user = User::where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            $this->rateLimiter->recordLoginFailure($request, $validated['email']);

            return $this->apiMessageResponse(
                'Gagal Masuk',
                'Email atau kata sandi yang Anda masukkan tidak sesuai.',
                [],
                401,
            );
        }

        $this->rateLimiter->clearLoginFailures($request, $validated['email']);

        if ($user->statusLabel() === User::STATUS_PENDING_APPROVAL) {
            return $this->apiMessageResponse(
                'Akun Menunggu Persetujuan',
                'Akun Anda sedang menunggu persetujuan admin. Kami akan mengirim email setelah akun diaktifkan.',
                [],
                403,
            );
        }

        if ($user->statusLabel() === User::STATUS_INVITED) {
            return $this->apiMessageResponse(
                'Undangan Belum Diaktifkan',
                'Silakan klik tautan aktivasi pada email undangan Anda untuk mengaktifkan akun sebelum masuk.',
                [],
                403,
            );
        }

        if ($user->statusLabel() === User::STATUS_INACTIVE) {
            return $this->apiMessageResponse(
                'Akun Dinonaktifkan',
                'Akun Anda sedang dinonaktifkan dan tidak dapat digunakan untuk masuk.',
                [],
                403,
            );
        }

        $updates = [
            'last_login_at' => now(),
        ];
        if (Hash::needsRehash($user->password)) {
            $updates['password'] = $validated['password'];
        }
        $user->forceFill($updates)->save();

        $token = $user->createToken('auth_token')->plainTextToken;

        ActivityLog::record(
            actor: $user,
            category: ActivityLog::CATEGORY_AUTH,
            action: 'login',
            description: "{$user->name} masuk ke meja redaksi.",
            subjectType: 'user',
            subjectId: $user->id,
            metadata: ['role' => $user->roleLabel()],
            request: $request,
        );

        return $this->apiMessageResponse(
            'Berhasil Masuk',
            "Selamat datang kembali, {$user->name}. Anda berhasil masuk ke akun Anda.",
            [
                'user' => new UserResource($user),
                'token' => $token,
            ],
        );
    }

    /**
     * Revoke the currently authenticated user's access token.
     */
    public function logout(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = $request->user();
        $token = $user?->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        } elseif ($request->hasSession()) {
            auth('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        if ($user) {
            ActivityLog::record(
                actor: $user,
                category: ActivityLog::CATEGORY_AUTH,
                action: 'logout',
                description: "{$user->name} keluar dari sesi meja redaksi.",
                subjectType: 'user',
                subjectId: $user->id,
                request: $request,
            );
        }

        return $this->apiMessageResponse(
            'Berhasil Keluar',
            'Anda telah keluar dari akun.',
        );
    }

    /**
     * Verify whether an invitation token and email pair are valid for activation.
     */
    public function verifyInvitation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email'],
            'token' => ['required', 'string'],
        ], [
            'email.required' => 'Alamat email undangan wajib diisi.',
            'email.email' => 'Format alamat email undangan tidak valid.',
            'token.required' => 'Token undangan wajib disertakan.',
        ]);

        $user = $this->resolveInvitedUser($validated['email'], $validated['token']);

        if (! $user) {
            return $this->apiMessageResponse(
                'Undangan Tidak Valid',
                'Tautan undangan tidak ditemukan, sudah digunakan, atau telah kedaluwarsa. Hubungi administrator untuk mengirim ulang undangan.',
                [],
                422,
            );
        }

        return $this->apiMessageResponse(
            'Undangan Terverifikasi',
            "Undangan untuk {$user->name} siap diaktifkan.",
            [
                'user' => new UserResource($user),
            ],
        );
    }

    /**
     * Activate an invited user account via email token and set their personal password.
     */
    public function acceptInvitation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email'],
            'token' => ['required', 'string'],
            'password' => $this->strongPasswordRules(),
        ], array_merge([
            'email.required' => 'Alamat email undangan wajib diisi.',
            'email.email' => 'Format alamat email undangan tidak valid.',
            'token.required' => 'Token undangan wajib disertakan.',
        ], $this->strongPasswordMessages()));

        $user = $this->resolveInvitedUser($validated['email'], $validated['token']);

        if (! $user) {
            return $this->apiMessageResponse(
                'Undangan Tidak Valid',
                'Tautan undangan tidak ditemukan, sudah digunakan, atau telah kedaluwarsa. Hubungi administrator untuk mengirim ulang undangan.',
                [],
                422,
            );
        }

        $user->update([
            'password' => $validated['password'],
            'status' => User::STATUS_ACTIVE,
            'email_verified_at' => now(),
            'approved_at' => now(),
            'last_login_at' => now(),
            'invitation_token' => null,
            'invitation_expires_at' => null,
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;

        ActivityLog::record(
            actor: $user,
            category: ActivityLog::CATEGORY_AUTH,
            action: 'invitation_accepted',
            description: "{$user->name} mengaktifkan akun melalui tautan undangan email.",
            subjectType: 'user',
            subjectId: $user->id,
            metadata: ['role' => $user->roleLabel()],
            request: $request,
        );

        return $this->apiMessageResponse(
            'Akun Berhasil Diaktifkan',
            "Selamat datang di HSRTECH, {$user->name}. Akun Anda kini sudah aktif.",
            [
                'user' => new UserResource($user->fresh()),
                'token' => $token,
            ],
        );
    }

    /**
     * Send a password reset link email to an active user.
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
        ], [
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
        ]);

        $this->rateLimiter->hitPasswordReset($request, $validated['email']);

        $user = User::where('email', $validated['email'])
            ->where('status', User::STATUS_ACTIVE)
            ->first();

        if ($user) {
            $rawToken = Str::random(64);

            DB::table('password_reset_tokens')->updateOrInsert(
                ['email' => $user->email],
                [
                    'token' => Hash::make($rawToken),
                    'created_at' => now(),
                ],
            );

            $frontendUrl = rtrim((string) config('app.frontend_url', 'http://localhost:3000'), '/');
            $resetUrl = $frontendUrl.'/reset-password?token='.urlencode($rawToken).'&email='.urlencode($user->email);

            MailDispatcher::send($user->email, new PasswordResetMail($user, $resetUrl), 'auth.forgot_password');

            ActivityLog::record(
                actor: $user,
                category: ActivityLog::CATEGORY_AUTH,
                action: 'forgot_password',
                description: "{$user->name} mengajukan permintaan lupa kata sandi.",
                subjectType: 'user',
                subjectId: $user->id,
                metadata: ['email' => $user->email],
                request: $request,
            );
        }

        return $this->apiMessageResponse(
            'Permintaan Reset Dikirim',
            'Jika alamat email Anda terdaftar dan aktif, tautan pengaturan ulang kata sandi telah dikirimkan ke kotak masuk email Anda.',
        );
    }

    /**
     * Reset a user's password using a valid token from the password reset email.
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'token' => ['required', 'string'],
            'password' => $this->strongPasswordRules(),
        ], array_merge([
            'email.required' => 'Alamat email wajib diisi.',
            'email.email' => 'Format alamat email tidak valid.',
            'token.required' => 'Token reset kata sandi wajib disertakan.',
        ], $this->strongPasswordMessages()));

        $record = DB::table('password_reset_tokens')
            ->where('email', $validated['email'])
            ->first();

        $isTokenValid = $record
            && $record->created_at
            && Carbon::parse($record->created_at)->addMinutes(60)->isFuture()
            && Hash::check($validated['token'], $record->token);

        $user = User::where('email', $validated['email'])
            ->where('status', User::STATUS_ACTIVE)
            ->first();

        if (! $isTokenValid || ! $user) {
            throw ValidationException::withMessages([
                'token' => ['Tautan pengaturan ulang kata sandi tidak valid atau telah kedaluwarsa.'],
            ]);
        }

        $user->update([
            'password' => $validated['password'],
        ]);

        $user->tokens()->delete();
        DB::table('password_reset_tokens')->where('email', $validated['email'])->delete();

        ActivityLog::record(
            actor: $user,
            category: ActivityLog::CATEGORY_AUTH,
            action: 'reset_password',
            description: "{$user->name} mengatur ulang kata sandi melalui tautan email.",
            subjectType: 'user',
            subjectId: $user->id,
            request: $request,
        );

        return $this->apiMessageResponse(
            'Kata Sandi Diatur Ulang',
            'Kata sandi akun Anda berhasil diperbarui. Silakan masuk menggunakan kata sandi baru Anda.',
        );
    }

    /**
     * Update the authenticated user's profile name and email.
     */
    public function updateProfile(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'min:3', 'max:255'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'job_title' => ['nullable', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:1000'],
        ], [
            'name.required' => 'Nama lengkap wajib diisi.',
            'name.string' => 'Nama lengkap harus berupa teks yang valid.',
            'name.min' => 'Nama lengkap minimal 3 karakter.',
            'name.max' => 'Nama lengkap maksimal 255 karakter.',
            'email.required' => 'Alamat email wajib diisi.',
            'email.string' => 'Alamat email harus berupa teks yang valid.',
            'email.email' => 'Format alamat email tidak valid.',
            'email.max' => 'Alamat email maksimal 255 karakter.',
            'email.unique' => 'Alamat email sudah digunakan akun lain.',
            'job_title.max' => 'Jabatan maksimal 120 karakter.',
            'bio.max' => 'Bio singkat maksimal 1000 karakter.',
        ]);

        $oldName = $user->name;
        $oldEmail = $user->email;

        $user->update($validated);
        $freshUser = $user->fresh();

        if ($oldName !== $validated['name']) {
            ActivityLog::record(
                actor: $freshUser,
                category: ActivityLog::CATEGORY_PROFILE,
                action: 'name_updated',
                description: "{$freshUser->name} mengganti nama dari \"{$oldName}\" menjadi \"{$freshUser->name}\".",
                subjectType: 'user',
                subjectId: $freshUser->id,
                metadata: [
                    'old_name' => $oldName,
                    'new_name' => $freshUser->name,
                ],
                request: $request,
            );
        } else {
            ActivityLog::record(
                actor: $freshUser,
                category: ActivityLog::CATEGORY_PROFILE,
                action: 'profile_updated',
                description: $oldEmail !== $validated['email']
                    ? "{$freshUser->name} memperbarui email akun ke {$freshUser->email}."
                    : "{$freshUser->name} memperbarui informasi profil akun.",
                subjectType: 'user',
                subjectId: $freshUser->id,
                metadata: array_filter([
                    'old_email' => $oldEmail !== $validated['email'] ? $oldEmail : null,
                    'new_email' => $oldEmail !== $validated['email'] ? $freshUser->email : null,
                ]),
                request: $request,
            );
        }

        return $this->apiMessageResponse(
            'Profil Diperbarui',
            'Informasi profil akun Anda berhasil disimpan.',
            [
                'user' => new UserResource($freshUser),
            ],
        );
    }

    /**
     * Update or reset the authenticated user's profile avatar and record the activity.
     */
    public function updateAvatar(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'avatar' => ['nullable', 'string', 'max:2097152'],
            'source' => ['nullable', 'string', Rule::in(['upload', 'preset', 'reset'])],
        ], [
            'avatar.string' => 'Format data avatar tidak valid.',
            'avatar.max' => 'Ukuran data avatar terlalu besar.',
            'source.in' => 'Sumber perubahan avatar tidak valid.',
        ]);

        $avatar = $validated['avatar'] ?? null;
        $source = $validated['source'] ?? ($avatar ? 'upload' : 'reset');

        $user->update(['avatar' => $avatar]);
        $freshUser = $user->fresh();

        ActivityLog::record(
            actor: $freshUser,
            category: ActivityLog::CATEGORY_PROFILE,
            action: 'avatar_updated',
            description: $avatar === null
                ? "{$freshUser->name} mengatur ulang avatar ke inisial default."
                : ($source === 'preset'
                    ? "{$freshUser->name} mengganti avatar menggunakan preset tema."
                    : "{$freshUser->name} mengunggah foto avatar baru."),
            subjectType: 'user',
            subjectId: $freshUser->id,
            metadata: ['source' => $source],
            request: $request,
        );

        return $this->apiMessageResponse(
            $avatar === null ? 'Avatar Direset' : 'Avatar Diperbarui',
            $avatar === null
                ? 'Avatar dikembalikan ke inisial nama default.'
                : 'Foto avatar akun Anda berhasil diperbarui.',
            [
                'user' => new UserResource($freshUser),
            ],
        );
    }

    /**
     * Update the authenticated user's password after verifying the current password.
     */
    public function updatePassword(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => $this->strongPasswordRules(),
        ], array_merge([
            'current_password.required' => 'Kata sandi saat ini wajib diisi.',
            'current_password.string' => 'Kata sandi saat ini harus berupa teks yang valid.',
        ], $this->strongPasswordMessages()));

        if (! Hash::check($validated['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Kata sandi saat ini tidak sesuai.'],
            ]);
        }

        $user->update([
            'password' => $validated['password'],
        ]);

        ActivityLog::record(
            actor: $user,
            category: ActivityLog::CATEGORY_PROFILE,
            action: 'password_updated',
            description: "{$user->name} mengganti kata sandi akun dari halaman profil.",
            subjectType: 'user',
            subjectId: $user->id,
            request: $request,
        );

        return $this->apiMessageResponse(
            'Kata Sandi Diperbarui',
            'Kata sandi akun Anda berhasil diperbarui.',
        );
    }

    /**
     * Return the authenticated user's 5 most recent login records.
     */
    public function loginHistory(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $logins = ActivityLog::query()
            ->where('user_id', $user->id)
            ->where('action', 'login')
            ->latest('id')
            ->limit(5)
            ->get()
            ->map(fn (ActivityLog $log): array => [
                'id' => $log->id,
                'action' => $log->action,
                'ip_address' => $log->ip_address,
                'user_agent' => $log->user_agent,
                'created_at' => $log->created_at?->toIso8601String(),
            ]);

        return response()->json([
            'data' => $logins,
        ]);
    }

    /**
     * Resolve an invited user whose hashed token matches and has not expired.
     */
    private function resolveInvitedUser(string $email, string $rawToken): ?User
    {
        $user = User::where('email', $email)
            ->where('status', User::STATUS_INVITED)
            ->first();

        if (! $user || ! $user->invitation_token) {
            return null;
        }

        if ($user->invitation_expires_at && $user->invitation_expires_at->isPast()) {
            return null;
        }

        $hashedInput = hash('sha256', $rawToken);

        return hash_equals($user->invitation_token, $hashedInput) ? $user : null;
    }

    /**
     * @return list<string>
     */
    private function strongPasswordRules(): array
    {
        return [
            'required',
            'string',
            'min:12',
            'regex:/[A-Z]/',
            'regex:/[a-z]/',
            'regex:/[0-9]/',
            'regex:/[^A-Za-z0-9]/',
            'confirmed',
        ];
    }

    /**
     * @return array<string, string>
     */
    private function strongPasswordMessages(): array
    {
        return [
            'password.required' => 'Kata sandi baru wajib diisi.',
            'password.string' => 'Kata sandi baru harus berupa teks yang valid.',
            'password.min' => 'Kata sandi minimal 12 karakter.',
            'password.regex' => 'Kata sandi wajib mengandung huruf besar, huruf kecil, angka, dan simbol.',
            'password.confirmed' => 'Konfirmasi kata sandi tidak cocok.',
        ];
    }
}
