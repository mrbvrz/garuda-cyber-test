<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Database\Factories\PostFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\QueryException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

#[Fillable(['user_id', 'title', 'subtitle', 'content', 'header_image', 'category', 'tags', 'meta_title', 'meta_description', 'status', 'published_at', 'views_count'])]
class Post extends Model
{
    /** @use HasFactory<PostFactory> */
    use HasFactory;

    use HasUuids;

    protected static function booted(): void
    {
        static::creating(function (Post $post): void {
            if (blank($post->slug)) {
                $post->slug = static::uniqueSlug((string) $post->title);
            }
        });

        static::saved(function (): void {
            static::bumpPublicCache();
        });

        static::deleted(function (): void {
            static::bumpPublicCache();
        });
    }

    /**
     * Invalidate cached public post listings and scheduled promotion checks.
     */
    public static function bumpPublicCache(): void
    {
        Cache::forget('posts:next_scheduled_at');
        $version = (int) Cache::get('posts:public_version', 1);
        Cache::forever('posts:public_version', $version + 1);
    }

    /**
     * Build a unique, URL-safe slug for the given title.
     */
    public static function uniqueSlug(string $title, string|int|null $ignoreId = null): string
    {
        $base = Str::slug($title) ?: 'artikel';
        $slug = $base;
        $suffix = 2;

        while (static::query()
            ->where('slug', $slug)
            ->when($ignoreId !== null, fn ($query) => $query->whereKeyNot($ignoreId))
            ->exists()
        ) {
            $slug = $base.'-'.$suffix;
            $suffix++;
        }

        return $slug;
    }

    /**
     * Get the user that owns the post.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the daily view aggregates recorded for the post.
     *
     * @return HasMany<PostDailyView, $this>
     */
    public function dailyViews(): HasMany
    {
        return $this->hasMany(PostDailyView::class);
    }

    /**
     * Promote scheduled posts whose publication timestamp has passed to published.
     */
    public static function promoteDueScheduledPosts(): int
    {
        $nextDue = Cache::remember('posts:next_scheduled_at', 30, function (): string {
            $min = static::query()
                ->where('status', 'scheduled')
                ->whereNotNull('published_at')
                ->min('published_at');

            return $min !== null ? (string) $min : '__none__';
        });

        if ($nextDue === '__none__' || Carbon::parse($nextDue)->isFuture()) {
            return 0;
        }

        $duePosts = static::query()
            ->with('user')
            ->where('status', 'scheduled')
            ->whereNotNull('published_at')
            ->where('published_at', '<=', now())
            ->get();

        $promoted = 0;

        foreach ($duePosts as $post) {
            $updated = static::query()
                ->where('id', $post->id)
                ->where('status', 'scheduled')
                ->update(['status' => 'published']);

            if ($updated > 0) {
                $promoted++;

                ActivityLog::record(
                    actor: $post->user,
                    category: ActivityLog::CATEGORY_POST,
                    action: 'publish_scheduled_post',
                    description: "Artikel terjadwal \"{$post->title}\" diterbitkan otomatis sesuai jadwal.",
                    targetUser: $post->user,
                    subjectType: 'post',
                    subjectId: $post->id,
                    metadata: [
                        'title' => $post->title,
                        'slug' => $post->slug,
                        'status' => 'published',
                    ],
                );
            }
        }

        static::bumpPublicCache();

        return $promoted;
    }

    /**
     * Resolve the effective editorial status accounting for due scheduled timestamps.
     */
    public function effectiveStatus(): string
    {
        if ($this->status === 'scheduled' && $this->published_at !== null && $this->published_at->lte(now())) {
            return 'published';
        }

        return $this->status ?? 'published';
    }

    /**
     * Atomically record one view on the post and its daily view aggregate.
     */
    public function recordView(?CarbonInterface $date = null): void
    {
        $viewedDate = ($date ?? now())->toDateString();

        $this->increment('views_count');
        static::bumpPublicCache();

        $updated = PostDailyView::query()
            ->where('post_id', $this->id)
            ->whereDate('viewed_date', $viewedDate)
            ->increment('views_count');

        if ($updated === 0) {
            try {
                // Savepoint keeps an outer PostgreSQL test transaction intact if a concurrent insert wins the race.
                DB::transaction(function () use ($viewedDate): void {
                    PostDailyView::query()->create([
                        'post_id' => $this->id,
                        'viewed_date' => $viewedDate,
                        'views_count' => 1,
                    ]);
                });
            } catch (QueryException) {
                PostDailyView::query()
                    ->where('post_id', $this->id)
                    ->whereDate('viewed_date', $viewedDate)
                    ->increment('views_count');
            }
        }
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'published_at' => 'datetime',
            'views_count' => 'integer',
            'tags' => 'array',
        ];
    }
}
