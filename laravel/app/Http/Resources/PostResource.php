<?php

namespace App\Http\Resources;

use App\Models\Post;
use App\Models\PostDailyView;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;

/** @mixin Post */
class PostResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $effectiveStatus = $this->effectiveStatus();

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'title' => $this->title,
            'slug' => $this->slug,
            'subtitle' => $this->subtitle,
            'content' => $this->content,
            'header_image' => $this->header_image,
            'category' => $this->category,
            'tags' => $this->tags ?? [],
            'meta_title' => $this->meta_title,
            'meta_description' => $this->meta_description,
            'status' => $effectiveStatus,
            'raw_status' => $this->status ?? 'published',
            'is_scheduled' => $effectiveStatus === 'scheduled',
            'published_at' => ($this->published_at ?? $this->created_at)?->toISOString(),
            'views_count' => (int) ($this->views_count ?? 0),
            'reading_time_minutes' => max(1, (int) ceil(str_word_count(strip_tags((string) $this->content)) / 180)),
            'is_owner' => $request->user()?->id === $this->user_id,
            'user' => new UserResource($this->whenLoaded('user')),
            'daily_views' => $this->whenLoaded('dailyViews', function (): array {
                $viewsByDate = [];

                foreach ($this->dailyViews as $row) {
                    $dateKey = Carbon::parse($row->viewed_date)->toDateString();
                    $viewsByDate[$dateKey] = ($viewsByDate[$dateKey] ?? 0) + (int) $row->views_count;
                }

                return array_map(
                    static function (Carbon $day) use ($viewsByDate): array {
                        $dateKey = $day->toDateString();

                        return [
                            'date' => $dateKey,
                            'label' => PostDailyView::formatIndonesianLabel($day),
                            'views' => $viewsByDate[$dateKey] ?? 0,
                        ];
                    },
                    PostDailyView::trailingDays(14),
                );
            }),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
