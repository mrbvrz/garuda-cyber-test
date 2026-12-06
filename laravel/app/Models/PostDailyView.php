<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

#[Fillable(['post_id', 'viewed_date', 'views_count'])]
class PostDailyView extends Model
{
    /**
     * Indonesian short month abbreviations indexed by month number (1..12).
     *
     * @var array<int, string>
     */
    private const INDONESIAN_MONTHS = [
        1 => 'Jan',
        2 => 'Feb',
        3 => 'Mar',
        4 => 'Apr',
        5 => 'Mei',
        6 => 'Jun',
        7 => 'Jul',
        8 => 'Agu',
        9 => 'Sep',
        10 => 'Okt',
        11 => 'Nov',
        12 => 'Des',
    ];

    /**
     * Get the post that owns this daily view aggregate.
     *
     * @return BelongsTo<Post, $this>
     */
    public function post(): BelongsTo
    {
        return $this->belongsTo(Post::class);
    }

    /**
     * Format a date as an Indonesian short label like "02 Des".
     */
    public static function formatIndonesianLabel(CarbonInterface $date): string
    {
        return $date->format('d').' '.self::INDONESIAN_MONTHS[$date->month];
    }

    /**
     * Return a contiguous list of Carbon days ending today (default 14 days).
     *
     * @return list<Carbon>
     */
    public static function trailingDays(int $days = 14): array
    {
        $end = now()->startOfDay();
        $series = [];

        for ($offset = $days - 1; $offset >= 0; $offset--) {
            $series[] = $end->copy()->subDays($offset);
        }

        return $series;
    }

    /**
     * Normalize stored date strings to YYYY-MM-DD consistently across SQLite and PostgreSQL.
     */
    protected function setViewedDateAttribute(mixed $value): void
    {
        if ($value === null || $value === '') {
            $this->attributes['viewed_date'] = null;

            return;
        }

        $this->attributes['viewed_date'] = $value instanceof CarbonInterface
            ? $value->toDateString()
            : Carbon::parse((string) $value)->toDateString();
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'viewed_date' => 'date:Y-m-d',
            'views_count' => 'integer',
        ];
    }
}
