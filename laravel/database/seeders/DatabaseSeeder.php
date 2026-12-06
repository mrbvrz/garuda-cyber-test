<?php

namespace Database\Seeders;

use App\Models\ActivityLog;
use App\Models\Post;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed 7 editorial users (matching monochrome avatars, uniform password, varied statuses,
     * and randomized active last_login_at), 20 real-cover articles, and cohesive audit logs.
     */
    public function run(): void
    {
        if (User::query()->exists() || Post::query()->exists()) {
            return;
        }

        $now = now();

        $suryamanLastLogin = $now->copy()->subMinutes(random_int(15, 75));
        $alyaLastLogin = $now->copy()->subHours(random_int(2, 7))->subMinutes(random_int(5, 50));
        $bagasLastLogin = $now->copy()->subHours(random_int(9, 22))->subMinutes(random_int(5, 50));
        $nadiaLastLogin = $now->copy()->subDays(1)->subHours(random_int(1, 9));
        $rafiLastLogin = $now->copy()->subDays(random_int(2, 4))->setTime(random_int(9, 19), random_int(0, 59));
        $sintaLastLogin = $now->copy()->subDays(random_int(12, 18))->setTime(random_int(10, 17), random_int(0, 59));

        $suryaman = $this->createSeedUser([
            'name' => 'Hasan Suryaman',
            'email' => 'suryaman@hsrtech.id',
            'role' => User::ROLE_ADMIN,
            'status' => User::STATUS_ACTIVE,
            'job_title' => 'Lead Systems Architect',
            'bio' => 'Memimpin arsitektur REST API Laravel, keandalan database PostgreSQL, dan orkestrasi layanan produksi HSR Tech.',
            'email_verified_at' => $now->copy()->subDays(24),
            'approved_at' => $now->copy()->subDays(24),
            'approved_by' => null,
            'last_login_at' => $suryamanLastLogin,
            'created_at' => $now->copy()->subDays(24),
        ], 'suryaman.webp');

        $alya = $this->createSeedUser([
            'name' => 'Alya Kartika',
            'email' => 'alya@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_ACTIVE,
            'job_title' => 'Senior Platform Writer',
            'bio' => 'Mengawal esai arsitektur perangkat lunak, tata kelola redaksi, dan dokumentasi alur produk teknis.',
            'email_verified_at' => $now->copy()->subDays(20),
            'approved_at' => $now->copy()->subDays(20),
            'approved_by' => $suryaman->id,
            'last_login_at' => $alyaLastLogin,
            'created_at' => $now->copy()->subDays(20),
        ], 'alya.webp');

        $bagas = $this->createSeedUser([
            'name' => 'Bagas Pratama',
            'email' => 'bagas@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_ACTIVE,
            'job_title' => 'Backend Infrastructure Engineer',
            'bio' => 'Berfokus pada desain kueri PostgreSQL, konkurensi sistem transaksi, dan ketahanan API produksi.',
            'email_verified_at' => $now->copy()->subDays(17),
            'approved_at' => $now->copy()->subDays(17),
            'approved_by' => $suryaman->id,
            'last_login_at' => $bagasLastLogin,
            'created_at' => $now->copy()->subDays(17),
        ], 'bagas.webp');

        $nadia = $this->createSeedUser([
            'name' => 'Nadia Larasati',
            'email' => 'nadia@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_ACTIVE,
            'job_title' => 'Product & UX Researcher',
            'bio' => 'Meneliti ergonomi ruang baca panjang, aksesibilitas antarmuka, dan struktur navigasi editorial.',
            'email_verified_at' => $now->copy()->subDays(14),
            'approved_at' => $now->copy()->subDays(14),
            'approved_by' => $suryaman->id,
            'last_login_at' => $nadiaLastLogin,
            'created_at' => $now->copy()->subDays(14),
        ], 'nadia.webp');

        $rafi = $this->createSeedUser([
            'name' => 'Rafi Mahendra',
            'email' => 'rafi@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_ACTIVE,
            'job_title' => 'Frontend Systems Architect',
            'bio' => 'Membangun sistem komponen Next.js App Router, editor teks Tiptap, dan optimasi interaksi klien.',
            'email_verified_at' => $now->copy()->subDays(11),
            'approved_at' => $now->copy()->subDays(11),
            'approved_by' => $suryaman->id,
            'last_login_at' => $rafiLastLogin,
            'created_at' => $now->copy()->subDays(11),
        ], 'rafi.webp');

        $sinta = $this->createSeedUser([
            'name' => 'Sinta Maharani',
            'email' => 'sinta@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_INACTIVE,
            'job_title' => 'Cloud Reliability Writer',
            'bio' => 'Kontributor topik container orchestration dan keandalan infrastruktur cloud redaksi.',
            'email_verified_at' => $now->copy()->subDays(19),
            'approved_at' => $now->copy()->subDays(19),
            'approved_by' => $suryaman->id,
            'last_login_at' => $sintaLastLogin,
            'created_at' => $now->copy()->subDays(8),
        ], 'sinta.webp');

        $dimas = $this->createSeedUser([
            'name' => 'Dimas Nugroho',
            'email' => 'dimas@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_PENDING_APPROVAL,
            'job_title' => 'QA Automation Engineer',
            'bio' => 'Calon kontributor pembahasan pengujian integrasi, kontrak OpenAPI, dan keandalan rilis otomatis.',
            'email_verified_at' => null,
            'approved_at' => null,
            'approved_by' => null,
            'last_login_at' => null,
            'created_at' => $now->copy()->subHours(18),
        ], 'dimas.webp');

        $this->call(PostSeeder::class);

        $this->seedActivityLogs(
            $suryaman,
            $alya,
            $bagas,
            $nadia,
            $rafi,
            $sinta,
            $dimas,
            [
                'suryaman' => $suryamanLastLogin,
                'alya' => $alyaLastLogin,
                'bagas' => $bagasLastLogin,
                'nadia' => $nadiaLastLogin,
                'rafi' => $rafiLastLogin,
            ],
        );

        Post::bumpPublicCache();
    }

    /**
     * Create a user with uniform seed credentials and publish their monochrome line-art avatar onto the public disk.
     *
     * @param  array<string, mixed>  $attributes
     */
    private function createSeedUser(array $attributes, string $avatarFilename): User
    {
        $user = User::updateOrCreate(
            ['email' => $attributes['email']],
            array_merge($attributes, [
                'password' => 'Pekanbaru@123',
            ]),
        );

        $sourcePath = database_path('seeders/assets/avatars/'.$avatarFilename);
        if (is_file($sourcePath)) {
            $binary = file_get_contents($sourcePath);
            if (is_string($binary) && $binary !== '') {
                $disk = Storage::disk('public');
                $targetPath = sprintf(
                    'uploads/avatar/avatar-%s-%s.webp',
                    $user->id,
                    substr(hash('sha256', $binary), 0, 12),
                );
                $disk->put($targetPath, $binary);
                $user->forceFill(['avatar' => $disk->url($targetPath)])->saveQuietly();
            }
        }

        return $user->fresh() ?? $user;
    }

    /**
     * Seed cohesive authentication, profile, editorial post, and user-lifecycle audit logs.
     *
     * @param  array<string, Carbon>  $logins
     */
    private function seedActivityLogs(
        User $suryaman,
        User $alya,
        User $bagas,
        User $nadia,
        User $rafi,
        User $sinta,
        User $dimas,
        array $logins,
    ): void {
        $now = now();
        $userAgents = [
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Edg/131.0.0.0',
            'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0',
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
        ];

        $posts = Post::query()
            ->with('user')
            ->orderByDesc('created_at')
            ->get();

        $events = [];

        // Latest logins for active users + 5 additional historical logins for admin Suryaman ("5 Login Terakhir")
        $events[] = [$suryaman, ActivityLog::CATEGORY_AUTH, 'login', 'Hasan Suryaman masuk ke meja redaksi.', $suryaman, null, null, ['role' => 'admin'], '103.147.22.14', $userAgents[0], $logins['suryaman']];
        $events[] = [$suryaman, ActivityLog::CATEGORY_AUTH, 'login', 'Hasan Suryaman masuk ke meja redaksi.', $suryaman, null, null, ['role' => 'admin'], '103.147.22.18', $userAgents[0], $now->copy()->subDays(1)->setTime(9, 12)];
        $events[] = [$suryaman, ActivityLog::CATEGORY_AUTH, 'login', 'Hasan Suryaman masuk ke meja redaksi.', $suryaman, null, null, ['role' => 'admin'], '182.253.88.19', $userAgents[3], $now->copy()->subDays(2)->setTime(21, 5)];
        $events[] = [$suryaman, ActivityLog::CATEGORY_AUTH, 'login', 'Hasan Suryaman masuk ke meja redaksi.', $suryaman, null, null, ['role' => 'admin'], '103.147.22.14', $userAgents[0], $now->copy()->subDays(4)->setTime(8, 42)];
        $events[] = [$suryaman, ActivityLog::CATEGORY_AUTH, 'login', 'Hasan Suryaman masuk ke meja redaksi.', $suryaman, null, null, ['role' => 'admin'], '114.122.41.90', $userAgents[2], $now->copy()->subDays(6)->setTime(19, 30)];

        $events[] = [$alya, ActivityLog::CATEGORY_AUTH, 'login', 'Alya Kartika masuk ke meja redaksi.', $alya, null, null, ['role' => 'author'], '182.253.88.45', $userAgents[0], $logins['alya']];
        $events[] = [$bagas, ActivityLog::CATEGORY_AUTH, 'login', 'Bagas Pratama masuk ke meja redaksi.', $bagas, null, null, ['role' => 'author'], '114.122.41.90', $userAgents[2], $logins['bagas']];
        $events[] = [$nadia, ActivityLog::CATEGORY_AUTH, 'login', 'Nadia Larasati masuk ke meja redaksi.', $nadia, null, null, ['role' => 'author'], '36.85.19.104', $userAgents[1], $logins['nadia']];
        $events[] = [$rafi, ActivityLog::CATEGORY_AUTH, 'login', 'Rafi Mahendra masuk ke meja redaksi.', $rafi, null, null, ['role' => 'author'], '118.96.14.211', $userAgents[0], $logins['rafi']];

        // Profile & avatar updates
        $events[] = [$suryaman, ActivityLog::CATEGORY_PROFILE, 'update_profile', 'Hasan Suryaman memperbarui profil dan bio penulis.', $suryaman, 'user', (string) $suryaman->id, ['fields' => ['job_title', 'bio']], '103.147.22.14', $userAgents[0], $now->copy()->subHours(7)];
        $events[] = [$alya, ActivityLog::CATEGORY_PROFILE, 'upload_avatar', 'Alya Kartika mengunggah foto avatar baru.', $alya, 'user', (string) $alya->id, [], '182.253.88.45', $userAgents[0], $now->copy()->subDays(2)->setTime(16, 10)];
        $events[] = [$rafi, ActivityLog::CATEGORY_PROFILE, 'update_profile', 'Rafi Mahendra memperbarui jabatan redaksi.', $rafi, 'user', (string) $rafi->id, ['fields' => ['job_title']], '118.96.14.211', $userAgents[0], $now->copy()->subDays(3)->setTime(14, 20)];

        // User registration, approval & deactivation lifecycle logs
        $events[] = [$dimas, ActivityLog::CATEGORY_AUTH, 'register', 'Dimas Nugroho mendaftar dan menunggu persetujuan admin.', $dimas, 'user', (string) $dimas->id, ['status' => User::STATUS_PENDING_APPROVAL], '125.164.72.8', $userAgents[1], $now->copy()->subHours(18)];
        $events[] = [$suryaman, ActivityLog::CATEGORY_USER_MANAGEMENT, 'deactivate_user', 'Hasan Suryaman menonaktifkan akun Sinta Maharani.', $sinta, 'user', (string) $sinta->id, ['status' => User::STATUS_INACTIVE], '103.147.22.14', $userAgents[0], $now->copy()->subDays(5)->setTime(17, 15)];
        $events[] = [$suryaman, ActivityLog::CATEGORY_USER_MANAGEMENT, 'approve_user', 'Hasan Suryaman menyetujui akun Rafi Mahendra menjadi penulis aktif.', $rafi, 'user', (string) $rafi->id, ['role' => User::ROLE_AUTHOR], '103.147.22.14', $userAgents[0], $now->copy()->subDays(11)->setTime(9, 0)];
        $events[] = [$suryaman, ActivityLog::CATEGORY_USER_MANAGEMENT, 'approve_user', 'Hasan Suryaman menyetujui akun Nadia Larasati menjadi penulis aktif.', $nadia, 'user', (string) $nadia->id, ['role' => User::ROLE_AUTHOR], '103.147.22.14', $userAgents[0], $now->copy()->subDays(14)->setTime(8, 30)];

        // Editorial article creation / publish / schedule events linked to actual UUID posts
        foreach ($posts as $idx => $post) {
            $author = $post->user;
            if (! $author instanceof User) {
                continue;
            }

            $ip = ['103.147.22.14', '182.253.88.45', '114.122.41.90', '36.85.19.104', '118.96.14.211'][$idx % 5];
            $ua = $userAgents[$idx % count($userAgents)];

            if ($post->status === 'draft') {
                $action = 'create_post';
                $desc = sprintf('%s menyimpan draf artikel baru "%s".', $author->name, $post->title);
            } elseif ($post->status === 'scheduled') {
                $action = 'schedule_post';
                $desc = sprintf('%s menjadwalkan artikel "%s" untuk terbit otomatis.', $author->name, $post->title);
            } else {
                $action = $idx % 3 === 0 ? 'update_post' : 'publish_post';
                $desc = $action === 'update_post'
                    ? sprintf('%s menyunting artikel "%s".', $author->name, $post->title)
                    : sprintf('%s menerbitkan artikel baru "%s".', $author->name, $post->title);
            }

            $events[] = [
                $author,
                ActivityLog::CATEGORY_POST,
                $action,
                $desc,
                $author,
                'post',
                (string) $post->id,
                [
                    'title' => $post->title,
                    'slug' => $post->slug,
                    'status' => $post->status,
                ],
                $ip,
                $ua,
                ($post->published_at ?? $post->created_at ?? $now)->copy(),
            ];
        }

        foreach ($events as [$actor, $category, $action, $desc, $target, $subjectType, $subjectId, $meta, $ip, $ua, $createdAt]) {
            ActivityLog::query()->create([
                'user_id' => $actor->id,
                'target_user_id' => $target?->id,
                'actor_name' => $actor->name,
                'actor_email' => $actor->email,
                'category' => $category,
                'action' => $action,
                'description' => $desc,
                'subject_type' => $subjectType,
                'subject_id' => $subjectId,
                'metadata' => $meta !== [] ? $meta : null,
                'ip_address' => $ip,
                'user_agent' => $ua,
                'created_at' => $createdAt,
            ]);
        }
    }
}
