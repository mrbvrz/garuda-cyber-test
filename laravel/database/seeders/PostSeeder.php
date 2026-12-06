<?php

namespace Database\Seeders;

use App\Models\Post;
use App\Models\PostDailyView;
use App\Models\User;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class PostSeeder extends Seeder
{
    /**
     * Seed 20 rich editorial articles with real photography covers, 20 paragraphs,
     * headings, inline photographs on selected posts, and realistic 14-day view analytics.
     */
    public function run(): void
    {
        $authors = User::query()
            ->where('status', User::STATUS_ACTIVE)
            ->orderBy('id')
            ->get()
            ->keyBy(fn (User $user): string => strtok($user->email, '@') ?: (string) $user->id);

        if ($authors->isEmpty()) {
            return;
        }

        $trailingDays = PostDailyView::trailingDays(14);
        $disk = Storage::disk('public');

        foreach ($this->seedCatalog() as $index => $spec) {
            $author = $authors->get($spec['author']) ?? $authors->first();
            if (! $author instanceof User) {
                continue;
            }

            $postModel = new Post;
            $postUuid = $postModel->newUniqueId();

            $coverUrl = $this->publishAssetToPostDir(
                $disk,
                sprintf('posts/cover-%02d.jpg', $index + 1),
                $postUuid,
                'cover',
            );

            $inlineUrl = null;
            if ($spec['inline_asset'] !== null) {
                $inlineUrl = $this->publishAssetToPostDir(
                    $disk,
                    'posts/'.$spec['inline_asset'],
                    $postUuid,
                    'inline',
                );
            }

            $publishedAt = $spec['published_at'];
            $dailyCounts = $spec['status'] === 'published' && $publishedAt !== null
                ? $this->generateRealisticDailyViews(
                    $publishedAt,
                    $trailingDays,
                    $spec['baseline_views'],
                    $spec['volatility'],
                )
                : [];
            $totalViews = array_sum($dailyCounts);

            $postModel->forceFill([
                'id' => $postUuid,
                'user_id' => $author->id,
                'title' => $spec['title'],
                'slug' => Post::uniqueSlug($spec['title']),
                'subtitle' => $spec['subtitle'],
                'content' => $this->composeTwentyParagraphArticle($spec, $inlineUrl),
                'header_image' => $coverUrl,
                'category' => $spec['category'],
                'tags' => $spec['tags'],
                'meta_title' => $spec['title'].' | HSR Blog',
                'meta_description' => $spec['subtitle'],
                'status' => $spec['status'],
                'published_at' => $publishedAt,
                'views_count' => $totalViews,
                'created_at' => $spec['created_at'],
                'updated_at' => $spec['created_at'],
            ])->save();

            if ($dailyCounts !== []) {
                $now = now();
                $rows = [];

                foreach ($trailingDays as $dayIndex => $day) {
                    $views = $dailyCounts[$dayIndex] ?? 0;
                    if ($views <= 0) {
                        continue;
                    }

                    $rows[] = [
                        'post_id' => $postModel->id,
                        'viewed_date' => $day->toDateString(),
                        'views_count' => $views,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }

                if ($rows !== []) {
                    PostDailyView::query()->insert($rows);
                }
            }
        }
    }

    private function publishAssetToPostDir(
        Filesystem $disk,
        string $assetRelativePath,
        string $postUuid,
        string $prefix,
    ): ?string {
        $sourcePath = database_path('seeders/assets/'.$assetRelativePath);
        if (! is_file($sourcePath)) {
            return null;
        }

        $binary = file_get_contents($sourcePath);
        if (! is_string($binary) || $binary === '') {
            return null;
        }

        $extension = pathinfo($sourcePath, PATHINFO_EXTENSION) ?: 'jpg';
        $targetPath = sprintf(
            'uploads/artikel/%s/%s-%s.%s',
            $postUuid,
            $prefix,
            substr(hash('sha256', $binary), 0, 12),
            $extension,
        );

        $disk->put($targetPath, $binary);

        return $disk->url($targetPath);
    }

    /**
     * Generate non-monotonic random daily view distributions over trailing 14 days.
     *
     * @param  list<Carbon>  $trailingDays
     * @return list<int>
     */
    private function generateRealisticDailyViews(
        Carbon $publishedAt,
        array $trailingDays,
        int $baseline,
        int $volatility,
    ): array {
        $publishedDate = $publishedAt->copy()->startOfDay();
        $lastIndex = count($trailingDays) - 1;
        $series = [];

        foreach ($trailingDays as $index => $day) {
            if ($day->lt($publishedDate)) {
                $series[] = 0;

                continue;
            }

            $daysSincePublish = (int) $publishedDate->diffInDays($day);

            $lifecycleFactor = match (true) {
                $daysSincePublish === 0 => random_int(14, 22) / 10,
                $daysSincePublish === 1 => random_int(12, 18) / 10,
                $daysSincePublish <= 4 => random_int(9, 14) / 10,
                $daysSincePublish <= 9 => random_int(7, 12) / 10,
                default => random_int(5, 11) / 10,
            };

            $dayOfWeek = (int) $day->dayOfWeek;
            $calendarFactor = match (true) {
                $dayOfWeek === Carbon::SATURDAY || $dayOfWeek === Carbon::SUNDAY => random_int(48, 76) / 100,
                in_array($dayOfWeek, [Carbon::TUESDAY, Carbon::WEDNESDAY, Carbon::THURSDAY], true) => random_int(96, 132) / 100,
                default => random_int(78, 114) / 100,
            };

            $jitter = random_int(-$volatility, $volatility);
            $estimate = (int) round(($baseline * $lifecycleFactor * $calendarFactor) + $jitter);

            if (random_int(1, 100) <= 22) {
                $estimate += (int) round($baseline * (random_int(5, 15) / 10));
            }

            if ($index === $lastIndex) {
                $estimate = (int) round($estimate * (random_int(40, 88) / 100));
            }

            $series[] = max(1, $estimate);
        }

        return $series;
    }

    /**
     * Compose a structured 20-paragraph Indonesian long-form article with headings,
     * blockquote highlights, and an optional real inline photograph.
     *
     * @param  array<string, mixed>  $spec
     */
    private function composeTwentyParagraphArticle(array $spec, ?string $inlineUrl): string
    {
        $topic = (string) $spec['topic'];
        $focus = (string) $spec['focus'];
        $metric = (string) $spec['metric'];
        $quote = (string) $spec['quote'];
        $caption = (string) ($spec['inline_caption'] ?? '');
        $h1 = (string) $spec['headings'][0];
        $h2 = (string) $spec['headings'][1];
        $h3 = (string) $spec['headings'][2];
        $h4 = (string) $spec['headings'][3];

        $parts = [
            "<h2>{$h1}</h2>",
            "<p>{$spec['lead']}</p>",
            "<p>Dalam praktik pengembangan perangkat lunak modern, pembahasan mengenai {$topic} kerap dimulai dari kesadaran bahwa kompleksitas sistem jarang muncul secara tiba-tiba. Ia tumbuh bertahap seiring bertambahnya fitur, perubahan kebutuhan bisnis, serta integrasi lintas layanan yang harus tetap andal di bawah beban produksi nyata.</p>",
            "<p>Banyak tim teknis awalnya menunda standarisasi {$focus} karena merasa skala pengguna masih kecil dan mudah dikendalikan secara manual. Namun ketika frekuensi rilis meningkat dari mingguan menjadi harian, keputusan kecil yang dulunya tampak sepele justru berubah menjadi titik hambat yang memakan waktu debugging berjam-jam.</p>",
            "<p>Pengalaman di meja rekayasa menunjukkan bahwa kejelasan desain sejak fase awal selalu lebih murah daripada migrasi darurat saat trafik melonjak. Oleh sebab itu, memetakan batasan tanggung jawab modul dan kontrak data pada topik {$topic} menjadi langkah awal yang tidak bisa ditawar.</p>",
            "<h2>{$h2}</h2>",
            "<p>Ketika membahas arsitektur di balik {$topic}, langkah pertama yang perlu disepakati tim adalah ukuran keberhasilan yang dapat diamati secara objektif. Di sinilah tolok ukur {$metric} berperan sebagai kompas agar diskusi teknis tidak berhenti pada preferensi pribadi semata.</p>",
            "<p>Setiap lapisan aplikasi perlu memiliki kontrak perilaku yang eksplisit terhadap komponen di atas dan di bawahnya. Pemisahan yang bersih membuat rekayasawan dapat mengganti implementasi internal {$focus} tanpa memaksa seluruh antarmuka pengguna atau pipeline rilis ikut berubah.</p>",
            '<p>Di samping desain kode, struktur data di PostgreSQL dan skema indeks juga menentukan apakah rancangan teoretis mampu bertahan menghadapi permintaan beruntun. Penyesuaian indeks komposit dan strategi caching in-memory sering kali memangkas latensi respons jauh lebih efektif dibanding sekadar menambah kapasitas server.</p>',
            '<p>Keseimbangan antara keterbacaan kode dan efisiensi eksekusi harus selalu dijaga agar anggota tim baru dapat memahami alur sistem dalam hitungan hari. Dokumentasi ringkas di sekitar keputusan krusial membantu menjaga konteks tetap hidup meskipun komposisi tim berubah.</p>',
            "<blockquote><p>{$quote}</p></blockquote>",
            "<h3>Strategi Implementasi {$focus} di Lingkungan Tim</h3>",
            "<p>Penerapan bertahap selalu mengungguli penulisan ulang besar-besaran yang menghentikan pengiriman nilai kepada pengguna. Dengan membagi pekerjaan terkait {$topic} ke dalam iterasi kecil yang dapat diverifikasi, risiko regresi dapat ditekan hingga mendekati nol.</p>",
            "<p>Pada tahap awal implementasi, tim sebaiknya memulai dari jalur kritis yang paling sering diakses pengguna maupun sistem eksternal. Mengukur baseline {$metric} sebelum perubahan diterapkan memberikan pembanding nyata untuk menilai dampak setiap baris kode yang ditambahkan.</p>",
            '<p>Keseragaman penamaan, validasi skema masukan, serta penanganan galat yang ramah pengguna menjadikan fitur terasa konsisten di seluruh permukaan aplikasi. Ketika terjadi kegagalan jaringan atau batas kuota tercapai, pesan error yang informatif membantu pengguna pulih tanpa kebingungan.</p>',
            "<p>Ulasan kode lintas disiplin antara penulis backend, frontend, dan penanggung jawab operasi memastikan tidak ada asumsi terselubung yang terlewat. Setiap pull request yang menyentuh {$focus} idealnya disertai catatan singkat mengenai skenario kegagalan yang telah diuji.</p>",
        ];

        if ($inlineUrl !== null) {
            $safeCaption = htmlspecialchars($caption, ENT_QUOTES, 'UTF-8');
            $safeAlt = htmlspecialchars($spec['title'], ENT_QUOTES, 'UTF-8');
            $parts[] = "<figure><img src=\"{$inlineUrl}\" alt=\"{$safeAlt}\" /><figcaption>{$safeCaption}</figcaption></figure>";
        }

        $parts = array_merge($parts, [
            "<h2>{$h3}</h2>",
            "<p>Sistem yang dirancang dengan baik tetap membutuhkan pembuktian melalui skenario uji otomatis yang mencerminkan kondisi dunia nyata. Kasus uji integrasi yang menyentuh alur {$topic} harus memverifikasi bukan hanya jalur sukses, melainkan juga kondisi batas, hak akses, dan keutuhan transaksi.</p>",
            "<p>Selain pengujian fungsional, pemantauan terhadap {$metric} di lingkungan staging dan produksi membuka visibilitas terhadap tren penurunan performa sejak dini. Metrik yang dikumpulkan secara teratur memungkinkan tim mengambil tindakan preventif sebelum pengguna akhir merasakan keterlambatan.</p>",
            '<p>Jejak audit terstruktur menjadi komponen pelengkap yang sangat berharga saat menginvestigasi insiden atau meninjau perubahan sensitif. Dengan mencatat aktor, waktu kejadian, serta konteks objek secara konsisten, proses penelusuran akar masalah berlangsung jauh lebih cepat dan tenang.</p>',
            '<p>Pengelolaan aset media, token autentikasi, serta konfigurasi lingkungan juga harus diperlakukan sebagai bagian tak terpisahkan dari kualitas rilis. Memastikan tidak ada ketergantungan rapuh pada data statis lokal menjadikan aplikasi siap dijalankan kembali secara bersih kapan pun dibutuhkan.</p>',
            "<h2>{$h4}</h2>",
            "<p>Keberlanjutan {$topic} pada akhirnya tidak hanya ditentukan oleh teknologi yang dipilih hari ini, melainkan oleh kebiasaan rekayasa yang dirawat bersama oleh seluruh tim. Audit berkala terhadap kode lawas, indeks basis data, dan beban antarmuka menjaga sistem tetap gesit seiring pertumbuhan produk.</p>",
            "<p>Setiap pembelajaran dari proses produksi maupun masukan pembaca sebaiknya dituangkan kembali ke dalam pedoman teknis internal. Dengan demikian, praktik terbaik seputar {$focus} tidak hanya menjadi pengetahuan implisit satu orang, melainkan aset kolektif organisasi.</p>",
            '<p>Ke depan, evolusi kebutuhan redaksi dan analitik akan terus menuntut ketajaman dalam memilih prioritas perbaikan. Fokus pada hal yang berdampak langsung pada keterbacaan, keamanan, dan keandalan memastikan setiap jam rekayasa menghasilkan nilai yang nyata.</p>',
            "<p>Sebagai penutup, jadikan metrik {$metric} serta umpan balik pengguna sebagai pijakan evaluasi rutin di akhir setiap siklus rilis. Dari fondasi teknis yang rapi inilah produk digital mampu tumbuh matang, tangguh, dan tetap menyenangkan untuk dikembangkan maupun digunakan setiap hari.</p>",
        ]);

        return implode("\n", $parts);
    }

    /**
     * 20 curated Indonesian engineering & editorial articles across the 5 active authors.
     *
     * @return list<array<string, mixed>>
     */
    private function seedCatalog(): array
    {
        $now = now();

        return [
            [
                'author' => 'suryaman',
                'title' => 'Arsitektur Decoupled Laravel API dan Next.js App Router di Produksi',
                'subtitle' => 'Strategi menjaga kontrak REST API, autentikasi Sanctum, dan performa SSR Next.js tetap selaras dalam skala produksi.',
                'category' => 'Arsitektur Sistem',
                'tags' => ['Laravel', 'Next.js', 'REST API', 'Sanctum'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(13)->setTime(8, 30),
                'published_at' => $now->copy()->subDays(13)->setTime(9, 15),
                'baseline_views' => 78,
                'volatility' => 22,
                'inline_asset' => 'inline-01.jpg',
                'inline_caption' => 'Kolaborasi antara lapisan REST API terpisah dan antarmuka modern mempercepat siklus rilis tim rekayasa.',
                'topic' => 'arsitektur decoupled antara REST API dan antarmuka Next.js',
                'focus' => 'batas kontrak JSON, header otorisasi, dan strategi caching lintas layanan',
                'metric' => 'latensi p95 respons API dan kecepatan Time to First Byte halaman publik',
                'quote' => 'Kontrak API yang disiplin adalah fondasi utama agar tim frontend dan backend dapat bergerak paralel tanpa saling menghambat.',
                'headings' => ['Pemisahan Lapisan Layanan Modern', 'Menjaga Konsistensi Kontrak & Status HTTP', 'Pengujian Lintas Batas & Telemetri', 'Peta Evolusi Arsitektur Redaksi'],
                'lead' => 'Memisahkan backend Laravel dari frontend Next.js memberi ruang gerak luas bagi masing-masing ekosistem untuk tumbuh optimal sesuai keunggulannya.',
            ],
            [
                'author' => 'alya',
                'title' => 'Merancang Sistem Editorial Redaksi yang Cepat untuk Penulis Harian',
                'subtitle' => 'Bagaimana alur draf, pratinjau langsung, dan penjadwalan terbit meningkatkan produktivitas tim konten.',
                'category' => 'Budaya Redaksi',
                'tags' => ['Editorial', 'Workflow', 'CMS', 'Produktivitas'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(12)->setTime(10, 10),
                'published_at' => $now->copy()->subDays(12)->setTime(11, 0),
                'baseline_views' => 54,
                'volatility' => 16,
                'inline_asset' => null,
                'topic' => 'perancangan sistem editorial bagi penulis dan editor harian',
                'focus' => 'transisi status draft, scheduled, dan published yang bebas friksi',
                'metric' => 'durasi penyuntingan naskah dari draf hingga siap tayang',
                'quote' => 'Alat menulis yang baik seharusnya terasa menghilang di belakang layar agar penulis dapat berfokus sepenuhnya pada gagasan.',
                'headings' => ['Menghilangkan Friksi Saat Menulis', 'Siklus Status Naskah yang Jelas', 'Pratinjau Realistis Sebelum Tayang', 'Merawat Standar Mutu Redaksi'],
                'lead' => 'Produktivitas meja redaksi sangat ditentukan oleh seberapa cepat seorang penulis dapat beralih dari ide mentah menjadi artikel terstruktur.',
            ],
            [
                'author' => 'bagas',
                'title' => 'Optimasi Query PostgreSQL dan Indexing untuk Daftar Artikel Berpaginasi',
                'subtitle' => 'Membedah rencana eksekusi query, indeks komposit, dan penghindaran beban N+1 pada endpoint bertrafik tinggi.',
                'category' => 'Basis Data',
                'tags' => ['PostgreSQL', 'Indexing', 'Eloquent', 'Performa'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(11)->setTime(9, 0),
                'published_at' => $now->copy()->subDays(11)->setTime(9, 45),
                'baseline_views' => 86,
                'volatility' => 24,
                'inline_asset' => 'inline-02.jpg',
                'inline_caption' => 'Analisis rencana eksekusi PostgreSQL membantu memastikan setiap filter status dan pengurutan tetap menyentuh indeks.',
                'topic' => 'optimasi query PostgreSQL dan desain indeks tabel artikel',
                'focus' => 'indeks B-Tree, eager loading relasi penulis, serta paginasi sisi server',
                'metric' => 'waktu eksekusi query daftar artikel serta rasio cache hit blok database',
                'quote' => 'Menambahkan indeks yang tepat jauh lebih berdampak daripada mencoba menyembunyikan query lambat di balik spesifikasi hardware mahal.',
                'headings' => ['Membaca Gejala Query Melambat', 'Anatomi Indeks pada Tabel Artikel', 'Mengawal Eager Loading & Paginasi', 'Kebiasaan Audit Skema Berkelanjutan'],
                'lead' => 'Pertumbuhan arsip tulisan dari ratusan menjadi puluhan ribu baris menuntut desain query dan indeks database yang sejak awal bebas dari pemborosan I/O.',
            ],
            [
                'author' => 'nadia',
                'title' => 'Tipografi Layar Panjang: Menjaga Kenyamanan Membaca Artikel Teknis',
                'subtitle' => 'Mengatur panjang baris ideal, ritme vertikal paragraf, serta kontras warna untuk sesi baca di atas lima menit.',
                'category' => 'Frontend & UI',
                'tags' => ['Tipografi', 'UI Design', 'Readability', 'CSS'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(10)->setTime(13, 20),
                'published_at' => $now->copy()->subDays(10)->setTime(14, 0),
                'baseline_views' => 63,
                'volatility' => 18,
                'inline_asset' => null,
                'topic' => 'tipografi editorial untuk artikel teknis berdurasi baca panjang',
                'focus' => 'measure karakter 65ch, jarak antar paragraf, dan hierarki subjudul',
                'metric' => 'rasio keterbacaan tuntas hingga akhir artikel serta kenyamanan mata pembaca',
                'quote' => 'Tipografi yang matang tidak memamerkan hiasan, melainkan memberi ruang bernapas yang tepat di sekitar setiap kalimat.',
                'headings' => ['Psikologi Mata Saat Membaca di Layar', 'Menakar Lebar Kolom & Tinggi Baris', 'Memanfaatkan Subjudul Sebagai Jangkar Visual', 'Konsistensi Lintas Tema Terang & Gelap'],
                'lead' => 'Sebagian besar pembaca meninggalkan tulisan panjang bukan karena topiknya membosankan, melainkan karena kepadatan teks membuat mata cepat lelah.',
            ],
            [
                'author' => 'rafi',
                'title' => 'Membangun Rich Text Editor Berbasis Tiptap dengan Sanitasi HTML Ketat',
                'subtitle' => 'Menyeimbangkan kebebasan pemformatan penulis dengan perlindungan XSS berlapis di frontend dan backend.',
                'category' => 'Frontend & UI',
                'tags' => ['Tiptap', 'XSS', 'Rich Text', 'Next.js'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(10)->setTime(15, 45),
                'published_at' => $now->copy()->subDays(10)->setTime(16, 15),
                'baseline_views' => 71,
                'volatility' => 19,
                'inline_asset' => 'inline-03.jpg',
                'inline_caption' => 'Editor WYSIWYG modern perlu memvalidasi struktur node sebelum HTML dikirim ke API maupun dirender ke pembaca publik.',
                'topic' => 'pengembangan rich text editor dengan sanitasi HTML dua arah',
                'focus' => 'allowlist tag Tiptap, sanitasi DOMPurify, dan validasi MIME unggahan gambar',
                'metric' => 'stabilitas state editor dan skor audit keamanan konten HTML',
                'quote' => 'Keamanan konten yang ditulis pengguna tidak pernah boleh hanya bergantung pada penyaringan di sisi browser semata.',
                'headings' => ['Mengapa Plain Text Tidak Cukup', 'Menjaga Kebersihan Output HTML', 'Integrasi Upload Gambar Inline Aman', 'Merawat Pengalaman Mengetik Bebas Jeda'],
                'lead' => 'Menghadirkan editor visual yang ekspresif tanpa membuka celah injeksi skrip menuntut disiplin pada skema node dan sanitasi server-side.',
            ],
            [
                'author' => 'suryaman',
                'title' => 'Keamanan Autentikasi SPA Menggunakan Sanctum dan Multi-Key Rate Limiting',
                'subtitle' => 'Melindungi titik masuk login, registrasi, dan pemulihan sandi dari brute-force tanpa menghukum jaringan kantor.',
                'category' => 'Keamanan & Audit',
                'tags' => ['Keamanan', 'Rate Limiting', 'Sanctum', 'Auth'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(9)->setTime(8, 15),
                'published_at' => $now->copy()->subDays(9)->setTime(9, 0),
                'baseline_views' => 94,
                'volatility' => 25,
                'inline_asset' => null,
                'topic' => 'penguatan endpoint autentikasi dengan multi-key rate limiting',
                'focus' => 'pembatasan per email ternormalisasi, IP subnet, serta header perangkat',
                'metric' => 'rasio pemblokiran percobaan brute-force dan akurasi reset counter saat login sukses',
                'quote' => 'Pembatasan laju yang cerdas mampu menahan serangan terdistribusi tanpa memutus akses penulis sah di balik jaringan NAT yang sama.',
                'headings' => ['Kelemahan Rate Limit Berbasis IP Tunggal', 'Merancang Bucket Identitas & Sumber', 'Normalisasi Alias Email & IPv6 Subnet', 'Respon RFC 9457 yang Informatif'],
                'lead' => 'Proteksi autentikasi tidak berhenti pada hashing password; ia memerlukan lapisan kontrol laju permintaan yang adil sekaligus sulit diakali.',
            ],
            [
                'author' => 'bagas',
                'title' => 'Caching Token Sanctum dengan APCu untuk Endpoint API Berkecepatan Tinggi',
                'subtitle' => 'Mengurangi kueri autentikasi berulang ke database sambil mempertahankan invalidasi instan saat logout atau perubahan akun.',
                'category' => 'Rekayasa Backend',
                'tags' => ['APCu', 'Sanctum', 'Caching', 'Laravel'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(8)->setTime(10, 40),
                'published_at' => $now->copy()->subDays(8)->setTime(11, 20),
                'baseline_views' => 68,
                'volatility' => 17,
                'inline_asset' => null,
                'topic' => 'caching verifikasi personal access token di memori proses PHP',
                'focus' => 'versi cache per pengguna dan penghapusan kunci instan saat mutasi',
                'metric' => 'penurunan jumlah kueri tabel personal_access_tokens per detik',
                'quote' => 'Cache tercepat adalah data validasi yang tidak pernah salah mengizinkan token yang sudah dicabut.',
                'headings' => ['Biaya Verifikasi Token di Setiap Request', 'Strategi Key Versioning Per Pengguna', 'Menjaga Konsistensi Saat Logout & Edit Peran', 'Evaluasi Beban Database Setelah Caching'],
                'lead' => 'Setiap endpoint terautentikasi pada REST API memvalidasi token di awal siklus request, menjadikannya kandidat utama optimasi in-memory.',
            ],
            [
                'author' => 'alya',
                'title' => 'Merancang Halaman Arsip Publik dengan Pencarian Instan dan Filter Relevan',
                'subtitle' => 'Membantu pembaca menemukan tulisan lama melalui filter penulis, pengurutan populer, dan modal pencarian keyboard.',
                'category' => 'Budaya Redaksi',
                'tags' => ['Pencarian', 'UX', 'Arsip', 'Navigasi'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(8)->setTime(14, 15),
                'published_at' => $now->copy()->subDays(8)->setTime(15, 0),
                'baseline_views' => 59,
                'volatility' => 15,
                'inline_asset' => 'inline-04.jpg',
                'inline_caption' => 'Arsip redaksi yang tertata memudahkan pembaca menjelajah topik lintas edisi tanpa tersesat.',
                'topic' => 'arsitektur navigasi arsip dan pencarian global meja redaksi',
                'focus' => 'kombinasi shortcut keyboard Cmd+K, debounce query, dan filter lintas halaman',
                'metric' => 'kedalaman eksplorasi halaman arsip dan waktu pencarian artikel',
                'quote' => 'Sebuah jurnal daring hanya sebaik kemampuannya mempertemukan pembaca dengan arsip paling relevan dalam tiga detik.',
                'headings' => ['Mengapa Konten Lama Terlupakan', 'Menyatukan Pencarian & Filter di Server', 'Pengalaman Pintasan Keyboard untuk Pembaca Cepat', 'Mengukur Efektivitas Penemuan Konten'],
                'lead' => 'Tanpa mekanisme pencarian dan penyaringan yang tangkas, artikel bermutu sekalipun akan tenggelam di balik daftar kronologis biasa.',
            ],
            [
                'author' => 'suryaman',
                'title' => 'Menggunakan UUID sebagai Primary Key Artikel Tanpa Mengorbankan Kemudahan Routing',
                'subtitle' => 'Menghilangkan eksposur ID berurutan pada API publik sekaligus menata direktori aset gambar per artikel secara terisolasi.',
                'category' => 'Basis Data',
                'tags' => ['UUID', 'PostgreSQL', 'Security', 'Storage'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(7)->setTime(9, 10),
                'published_at' => $now->copy()->subDays(7)->setTime(9, 50),
                'baseline_views' => 74,
                'volatility' => 20,
                'inline_asset' => null,
                'topic' => 'penerapan UUID primary key pada model artikel dan tata kelola storage',
                'focus' => 'kombinasi UUID internal dengan slug unik untuk tautan publik ramah SEO',
                'metric' => 'isolasi folder aset uploads/artikel dan ketahanan terhadap enumerasi ID',
                'quote' => 'UUID mengamankan identitas entitas di API, sementara slug tetap memberi tautan yang nyaman dibaca manusia.',
                'headings' => ['Risiko Enumerasi ID Sekuensial', 'Mengawinkan UUID dengan Slug Unik', 'Relokasi & Isolasi Aset Gambar Per Artikel', 'Dampak terhadap Ukuran Indeks & Relasi'],
                'lead' => 'Mengubah kunci utama artikel menjadi UUID menyederhanakan isolasi berkas media sekaligus menutup celah tebak jumlah konten via URL.',
            ],
            [
                'author' => 'rafi',
                'title' => 'Komponen DataTable Responsif dengan Filter Popover Terpadu di Next.js',
                'subtitle' => 'Menyeragamkan pengalaman pengelolaan Artikel, Pengguna, dan Riwayat melalui satu pola tabel dan kontrol filter yang konsisten.',
                'category' => 'Frontend & UI',
                'tags' => ['React', 'DataTable', 'DaisyUI', 'Komponen'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(6)->setTime(11, 20),
                'published_at' => $now->copy()->subDays(6)->setTime(12, 0),
                'baseline_views' => 66,
                'volatility' => 17,
                'inline_asset' => 'inline-05.jpg',
                'inline_caption' => 'Penyatuan toolbar pencarian, filter popover, dan menu aksi baris menciptakan keseragaman antarhalaman dashboard.',
                'topic' => 'desain komponen tabel data seragam dengan portal dropdown anti-clipping',
                'focus' => 'pemisahan kontrol filterPopover, sorting kolom, serta portal overlay',
                'metric' => 'pengurangan duplikasi kode UI dan kemudahan adaptasi di layar sempit',
                'quote' => 'Konsistensi antarmuka bukan berarti kaku, melainkan memastikan pengguna hanya perlu belajar satu kali untuk seluruh aplikasi.',
                'headings' => ['Masalah Tabel yang Dibangun Terpisah', 'Memecah Toolbar, Filter Popover & Header Sort', 'Mengatasi Clipping Dropdown Menggunakan Portal', 'Menjaga Kinerja Render Saat Data Bertambah'],
                'lead' => 'Ketika tiga halaman admin memiliki tabel dengan perilaku berbeda, merancang satu abstraksi DataTable bersih langsung memotong separuh biaya perawatan UI.',
            ],
            [
                'author' => 'bagas',
                'title' => 'Agregasi Statistik Kunjungan Harian dengan Proteksi Konkurensi PostgreSQL',
                'subtitle' => 'Mengelola counter views_count dan tabel deret waktu post_daily_views secara atomik saat ratusan pembaca datang bersamaan.',
                'category' => 'Basis Data',
                'tags' => ['Analytics', 'PostgreSQL', 'Concurrency', 'Laravel'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(6)->setTime(15, 0),
                'published_at' => $now->copy()->subDays(6)->setTime(15, 45),
                'baseline_views' => 81,
                'volatility' => 23,
                'inline_asset' => null,
                'topic' => 'pencatatan view harian artikel yang aman terhadap race condition',
                'focus' => 'inkremen atomik, unique constraint harian, dan savepoint transaksi PostgreSQL',
                'metric' => 'akurasi hitungan grafik 14 hari tanpa error duplicate key saat puncak trafik',
                'quote' => 'Analitik yang dapat dipercaya lahir dari operasi pembaruan data yang tahan terhadap permintaan paralel di detik yang sama.',
                'headings' => ['Jebakan Check-Then-Insert pada Counter Harian', 'Pola Update Pertama dengan Savepoint Fallback', 'Menyajikan Grafik 14 Hari yang Halus & Akurat', 'Menjaga Kinerja Penulisan di Jam Sibuk'],
                'lead' => 'Menghitung berapa kali sebuah artikel dibaca tampak sederhana sampai dua permintaan bersamaan mencoba membuat baris tanggal yang sama.',
            ],
            [
                'author' => 'nadia',
                'title' => 'Mengelola Siklus Hidup Akun Penulis: Undangan, Persetujuan, dan Guard Hapus',
                'subtitle' => 'Menjaga kontinuitas arsip saat anggota tim bergabung, dinonaktifkan, atau batal masuk meja redaksi.',
                'category' => 'Keamanan & Audit',
                'tags' => ['RBAC', 'Manajemen User', 'Audit', 'Governance'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(5)->setTime(10, 5),
                'published_at' => $now->copy()->subDays(5)->setTime(10, 40),
                'baseline_views' => 52,
                'volatility' => 14,
                'inline_asset' => null,
                'topic' => 'tata kelola siklus hidup akun penulis dan perlindungan integritas arsip',
                'focus' => 'status invited, pending_approval, inactive, dan pencegahan hapus pemilik artikel',
                'metric' => 'nol kasus kehilangan artikel yatim akibat penghapusan akun tergesa-gesa',
                'quote' => 'Menonaktifkan akses tidak boleh berarti menghapus jejak karya seorang penulis dari sejarah publikasi organisasi.',
                'headings' => ['Empat Fase Akun di Meja Redaksi', 'Persetujuan Admin sebagai Gerbang Kualitas', 'Mengapa Guard Hapus Diperlukan di API dan UI', 'Jejak Audit di Setiap Transisi Status'],
                'lead' => 'Pengelolaan anggota tim redaksi memerlukan alur persetujuan yang jelas sekaligus pagar pengaman agar arsip artikel tidak terhapus tanpa sengaja.',
            ],
            [
                'author' => 'suryaman',
                'title' => 'Menjalankan Laravel FrankenPHP Octane dan Next.js dalam Docker Compose',
                'subtitle' => 'Panduan konfigurasi container, healthcheck berurutan, volume penyimpanan aset, dan worker Octane yang stabil.',
                'category' => 'Infrastruktur & Cloud',
                'tags' => ['Docker', 'FrankenPHP', 'Octane', 'Deployment'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(4)->setTime(9, 25),
                'published_at' => $now->copy()->subDays(4)->setTime(10, 0),
                'baseline_views' => 91,
                'volatility' => 26,
                'inline_asset' => 'inline-06.jpg',
                'inline_caption' => 'Orkestrasi kontainer dengan healthcheck eksplisit menjamin migrasi database tuntas sebelum layanan web melayani trafik.',
                'topic' => 'orkestrasi full-stack Laravel FrankenPHP dan Next.js di Docker Compose',
                'focus' => 'entrypoint migrasi otomatis, storage symlink, dan persistent database pooling',
                'metric' => 'waktu startup cold container dan throughput permintaan per detik',
                'quote' => 'Lingkungan lokal dan produksi yang berdiri di atas Dockerfile identik memutus alasan klasiknya bug hanya muncul di server.',
                'headings' => ['Mengapa Memilih FrankenPHP & Octane', 'Urutan Healthcheck Database ke Aplikasi', 'Menjaga Aset Upload Tetap Persisten di Volume', 'Penyetelan Cache Konfigurasi saat Boot'],
                'lead' => 'Menyatukan PostgreSQL, worker FrankenPHP, dan Next.js dalam satu berkas Docker Compose menyederhanakan onboarding pengembang maupun penilai teknis.',
            ],
            [
                'author' => 'alya',
                'title' => 'Membangun Aliran Notifikasi Redaksi yang Relevan dan Bebas Kebisingan',
                'subtitle' => 'Mengubah tumpukan log teknis menjadi ringkasan kejadian artikel yang dapat langsung ditindaklanjuti seluruh tim.',
                'category' => 'Budaya Redaksi',
                'tags' => ['Notifikasi', 'Activity Log', 'UX', 'Kolaborasi'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(4)->setTime(14, 30),
                'published_at' => $now->copy()->subDays(4)->setTime(15, 10),
                'baseline_views' => 48,
                'volatility' => 13,
                'inline_asset' => null,
                'topic' => 'kurasi notifikasi aktivitas artikel untuk kolaborasi tim penulis',
                'focus' => 'penyaringan kejadian bermakna dan tautan langsung menuju manajemen artikel',
                'metric' => 'tingkat keterlibatan tim terhadap pembaruan artikel rekan sejawat',
                'quote' => 'Notifikasi yang membanjiri layar dengan angka tidak relevan hanya melatih pengguna untuk mengabaikan semuanya.',
                'headings' => ['Bahaya Notification Fatigue di Dashboard', 'Memilih Sinyal Artikel Dibanding Log Rutin', 'Menghubungkan Notifikasi ke Aksi Nyata', 'Menjaga Hak Akses Tetap Inklusif'],
                'lead' => 'Lonceng notifikasi seharusnya merangkum cerita kolaborasi redaksi secara ringkas, bukan sekadar membuang catatan log mentah.',
            ],
            [
                'author' => 'rafi',
                'title' => 'Pemangkasan Gambar Sampul dan Avatar Rasio Presisi di Sisi Klien',
                'subtitle' => 'Mengimplementasikan cropping kanvas interaktif sebelum upload WebP agar tata letak kartu selalu konsisten dan ringan.',
                'category' => 'Frontend & UI',
                'tags' => ['Canvas API', 'WebP', 'Image Crop', 'Performa'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(3)->setTime(10, 45),
                'published_at' => $now->copy()->subDays(3)->setTime(11, 30),
                'baseline_views' => 61,
                'volatility' => 16,
                'inline_asset' => null,
                'topic' => 'pemangkasan gambar kanvas sisi klien dengan ekspor WebP terkompresi',
                'focus' => 'rasio tetap 1:1 avatar dan 16:9 sampul beserta pelepasan Object URL memori',
                'metric' => 'pengurangan ukuran payload unggahan hingga di bawah 150 KB per gambar',
                'quote' => 'Memproses rasio dan ukuran gambar sebelum menyentuh jaringan menyelamatkan kuota bandwidth maupun ruang disk server.',
                'headings' => ['Masalah Rasio Acak pada Kartu Artikel', 'Merancang Crop Modal dengan Zoom & Drag Halus', 'Konversi ke WebP dan Manajemen Blob URL', 'Validasi Ulang Ukuran & MIME di Server'],
                'lead' => 'Memberikan kendali pangkas visual sebelum upload memastikan wajah pada avatar dan fokus foto sampul tidak pernah terpotong canggung.',
            ],
            [
                'author' => 'nadia',
                'title' => 'Merancang Halaman Profil & Keamanan Akun yang Ringkas dan Terfokus',
                'subtitle' => 'Menata form biodata, kontrol avatar kompak, ganti kata sandi, dan riwayat 5 login terakhir tanpa ruang kosong berlebih.',
                'category' => 'Frontend & UI',
                'tags' => ['UX', 'Profil', 'Keamanan', 'Layout'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(2)->setTime(13, 15),
                'published_at' => $now->copy()->subDays(2)->setTime(14, 0),
                'baseline_views' => 57,
                'volatility' => 15,
                'inline_asset' => 'inline-07.jpg',
                'inline_caption' => 'Proporsi lebar kontainer yang terukur menjaga panjang input tetap nyaman dipindai di layar desktop lebar.',
                'topic' => 'penataan ergonomis halaman pengaturan profil dan riwayat sesi akun',
                'focus' => 'pembatasan lebar maksimum form dan penempatan 5 login terakhir di bawah sandi',
                'metric' => 'kecepatan penyelesaian pembaruan profil dan keterbacaan audit sesi pribadi',
                'quote' => 'Ruang kerja pengaturan yang baik memadukan kepadatan informasi yang tepat tanpa memaksa mata berlari melintasi layar.',
                'headings' => ['Mengapa Input Terlalu Lebar Sulit Dipindai', 'Menyatukan Konteks Keamanan dalam Satu Alur', 'Kontrol Avatar Ringkas Berukuran Proporsional', 'Transparansi Sesi untuk Pengguna Akhir'],
                'lead' => 'Halaman pengaturan profil sering terjebak melebar memenuhi viewport, padahal form justru paling enak diisi dalam kolom terpusat yang terukur.',
            ],
            [
                'author' => 'bagas',
                'title' => 'Audit Trail Immutable untuk Memenuhi Standar Akuntabilitas Operasional',
                'subtitle' => 'Mendesain tabel activity_logs berdenormalisasi snapshot aktor agar sejarah kejadian tetap terbaca sepanjang waktu.',
                'category' => 'Observabilitas',
                'tags' => ['Activity Log', 'Audit Trail', 'PostgreSQL', 'Observabilitas'],
                'status' => 'published',
                'created_at' => $now->copy()->subDays(1)->setTime(9, 40),
                'published_at' => $now->copy()->subDays(1)->setTime(10, 15),
                'baseline_views' => 69,
                'volatility' => 19,
                'inline_asset' => null,
                'topic' => 'desain tabel log audit immutable berbasis snapshot aktor dan metadata JSON',
                'focus' => 'kebijakan append-only tanpa updated_at dan foreign key SET NULL',
                'metric' => 'kelengkapan konteks investigasi insiden dan performa penyaringan kategori',
                'quote' => 'Catatan sejarah sistem harus tetap menceritakan siapa melakukan apa meskipun akun aslinya kelak telah dinonaktifkan.',
                'headings' => ['Mengapa Log Tidak Boleh Mengandalkan Join Semata', 'Keseimbangan Kolom Terindeks & JSON Metadata', 'Mencatat IP serta User-Agent Secara Etis', 'Menyajikan Riwayat yang Mudah Difilter Admin'],
                'lead' => 'Tabel audit yang andal menggabungkan integritas referensial longgar dengan snapshot nama dan email saat kejadian berlangsung.',
            ],
            [
                'author' => 'suryaman',
                'title' => 'Menjadwalkan Terbit Artikel Otomatis Tanpa Cron Terpisah Lewat Lazy Promotion',
                'subtitle' => 'Memanfaatkan cache penanda jadwal berikutnya untuk mempromosikan naskah scheduled ke published tepat waktu dengan nol overhead.',
                'category' => 'Rekayasa Backend',
                'tags' => ['Scheduling', 'Cache', 'Laravel', 'Arsitektur'],
                'status' => 'published',
                'created_at' => $now->copy()->subHours(16),
                'published_at' => $now->copy()->subHours(14),
                'baseline_views' => 64,
                'volatility' => 21,
                'inline_asset' => null,
                'topic' => 'promosi jadwal publikasi artikel otomatis berbantuan cache berdurasi pendek',
                'focus' => 'penghindaran pemindaian tabel berulang dengan kunci cache posts:next_scheduled_at',
                'metric' => 'ketepatan waktu terbit naskah terjadwal tanpa membebani setiap request pembaca',
                'quote' => 'Tidak semua mekanisme penjadwalan membutuhkan worker antrean berat jika pemeriksaan batas waktu dapat di-cache dalam mikrodetik.',
                'headings' => ['Tantangan Infrastruktur Tanpa Daemon Cron', 'Pola Lazy Promotion saat Traffic Masuk', 'Melindungi Jalur Baca dengan Cache Penanda', 'Invalidasi Instan Saat Jadwal Baru Disimpan'],
                'lead' => 'Mempromosikan naskah terjadwal tepat ketika waktunya tiba dapat diselesaikan secara ringan asalkan pemeriksaan tidak menembak database di setiap kunjungan.',
            ],
            [
                'author' => 'nadia',
                'title' => 'Menjaga Aksesibilitas Dialog Native HTML dan Kontras Lintas Tema Editorial',
                'subtitle' => 'Pelajaran praktis memadukan elemen dialog native, portal dropdown, serta focus ring keyboard di antarmuka modern.',
                'category' => 'Frontend & UI',
                'tags' => ['Accessibility', 'Dialog', 'Theme', 'WCAG'],
                'status' => 'scheduled',
                'created_at' => $now->copy()->subHours(6),
                'published_at' => $now->copy()->addDays(2)->setTime(9, 0),
                'baseline_views' => 0,
                'volatility' => 0,
                'inline_asset' => 'inline-08.jpg',
                'inline_caption' => 'Uji navigasi keyboard penuh memastikan setiap modal, dropdown, dan tautan dapat dijangkau tanpa mouse.',
                'topic' => 'aksesibilitas elemen dialog native dan keharmonisan tema terang-gelap',
                'focus' => 'penanganan tombol Escape bertingkat, top-layer compositing, dan backdrop blur',
                'metric' => 'kepatuhan rasio kontras WCAG AA serta kelancaran fokus keyboard pada modal',
                'quote' => 'Antarmuka yang ramah keyboard dan pembaca layar hampir selalu lebih cepat dan nyaman bagi semua pengguna tanpa kecuali.',
                'headings' => ['Keunggulan Top-Layer pada Elemen Dialog Native', 'Menjinakkan Flicker & Stacking Context di Modal', 'Kontras Token Semantik untuk Dua Tema', 'Daftar Periksa Aksesibilitas Sebelum Rilis'],
                'lead' => 'Mengandalkan elemen dialog standar peramban memberikan banyak keuntungan aksesibilitas bawaan asal ditopang perilaku CSS dan state yang bersih.',
            ],
            [
                'author' => 'rafi',
                'title' => 'Peta Pengembangan Pipeline Observabilitas & Metrik Performa Meja Redaksi',
                'subtitle' => 'Catatan awal rancangan metrik pembacaan, pelacakan Core Web Vitals, dan pengetesan beban terukur.',
                'category' => 'Observabilitas',
                'tags' => ['Web Vitals', 'Observabilitas', 'Draft', 'Performa'],
                'status' => 'draft',
                'created_at' => $now->copy()->subHours(3),
                'published_at' => null,
                'baseline_views' => 0,
                'volatility' => 0,
                'inline_asset' => null,
                'topic' => 'observabilitas ujung-ke-ujung dari waktu render browser hingga kueri database',
                'focus' => 'korelasi antara LCP halaman artikel publik dan waktu respon API Laravel',
                'metric' => 'skor Largest Contentful Paint dan Cumulative Layout Shift di halaman publik',
                'quote' => 'Apa yang diukur secara konsisten dari sudut pandang pengguna akhir akan selalu memandu prioritas optimasi ke arah yang tepat.',
                'headings' => ['Menghubungkan Telemetri Frontend & Backend', 'Memantau Stabilitas Visual Gambar Sampul', 'Strategi Pengujian Beban Terjadwal', 'Target Kuartal Berikutnya'],
                'lead' => 'Draf peta jalan ini merangkum instrumen metrik yang disiapkan untuk menjaga kelincahan portal redaksi ketika volume pembaca berlipat ganda.',
            ],
        ];
    }
}
