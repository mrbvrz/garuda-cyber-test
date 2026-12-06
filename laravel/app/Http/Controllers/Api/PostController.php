<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePostRequest;
use App\Http\Requests\UpdatePostRequest;
use App\Http\Resources\PostResource;
use App\Models\ActivityLog;
use App\Models\Post;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PostController extends Controller
{
    /**
     * Display a paginated listing of posts with optional filtering and sorting.
     */
    public function index(Request $request): AnonymousResourceCollection|JsonResponse
    {
        Auth::shouldUse('sanctum');
        Post::promoteDueScheduledPosts();

        if (! $request->user() && ! $request->boolean('mine')) {
            $version = (int) Cache::get('posts:public_version', 1);
            $cacheKey = 'posts:public:index:v'.$version.':'.md5($request->fullUrl());

            /** @var string $payloadJson */
            $payloadJson = Cache::remember($cacheKey.':json', 30, function () use ($request): string {
                $perPage = $this->resolvePerPage($request, [5, 9, 10]);
                $query = Post::with('user')->where('status', 'published');

                $authorId = $request->query('author_id');
                if (is_numeric($authorId)) {
                    $query->where('user_id', (int) $authorId);
                }

                $this->applyCaseInsensitiveSearch($query, $request, ['title', 'content']);
                $this->applyPostSorting($query, $request);

                return (string) json_encode(
                    PostResource::collection($query->paginate($perPage))->response()->getData(true),
                    JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES,
                );
            });

            return JsonResponse::fromJsonString($payloadJson);
        }

        $perPage = $this->resolvePerPage($request, [5, 9, 10]);
        $query = Post::with('user');

        if ($request->boolean('mine')) {
            $userId = $request->user()?->id;

            if ($userId === null) {
                $query->whereRaw('1 = 0');
            } else {
                $query->where('user_id', $userId);
            }
        }

        $status = $request->query('status');
        if (! $request->user()) {
            $query->where('status', 'published');
        } elseif (is_string($status) && in_array($status, ['published', 'draft', 'scheduled'], true)) {
            $query->where('status', $status);
        }

        $authorId = $request->query('author_id');
        if (is_numeric($authorId)) {
            $query->where('user_id', (int) $authorId);
        }

        $this->applyCaseInsensitiveSearch($query, $request, ['title', 'content']);
        $this->applyPostSorting($query, $request);

        $posts = $query->paginate($perPage);

        return PostResource::collection($posts);
    }

    /**
     * Display the specified post and optionally record a daily view.
     */
    public function show(Request $request, string $key): PostResource|JsonResponse
    {
        Auth::shouldUse('sanctum');
        Post::promoteDueScheduledPosts();

        $post = $this->resolvePostByKey($key);

        if (! $post || (! $request->user() && $post->effectiveStatus() !== 'published')) {
            return $this->notFoundResponse();
        }

        if ($request->query('track_view', '1') !== '0') {
            $post->recordView();
            $post->refresh();
        }

        $startDate = now()->subDays(13)->toDateString();

        $post->load([
            'user',
            'dailyViews' => fn ($query) => $query
                ->whereDate('viewed_date', '>=', $startDate)
                ->orderBy('viewed_date'),
        ]);

        return new PostResource($post);
    }

    /**
     * Store a newly created post in storage.
     */
    public function store(StorePostRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $status = $validated['status'] ?? 'published';

        if (! empty($validated['published_at'])) {
            $publishedAt = Carbon::parse($validated['published_at']);
        } elseif ($status === 'published') {
            $publishedAt = now();
        } elseif ($status === 'scheduled') {
            $publishedAt = now()->addDay();
        } else {
            $publishedAt = null;
        }

        $post = $request->user()->posts()->make([
            'title' => $validated['title'],
            'subtitle' => $validated['subtitle'] ?? null,
            'content' => $validated['content'],
            'header_image' => $validated['header_image'] ?? null,
            'category' => $validated['category'] ?? null,
            'tags' => $validated['tags'] ?? null,
            'meta_title' => $validated['meta_title'] ?? null,
            'meta_description' => $validated['meta_description'] ?? null,
            'status' => $status,
            'published_at' => $publishedAt,
            'views_count' => 0,
        ]);

        if (! empty($validated['id'])) {
            $post->id = $validated['id'];
        }

        $post->save();

        $post->load('user');

        ActivityLog::record(
            actor: $request->user(),
            category: ActivityLog::CATEGORY_POST,
            action: 'post_created',
            description: "{$request->user()->name} menambahkan berita baru \"{$post->title}\" (".$this->formatPostStatusLabel($post->status).').',
            subjectType: 'post',
            subjectId: $post->id,
            metadata: [
                'title' => $post->title,
                'status' => $post->status,
            ],
            request: $request,
        );

        return $this->apiMessageResponse(
            'Artikel Tersimpan',
            "Artikel \"{$post->title}\" berhasil disimpan.",
            ['data' => new PostResource($post)],
            201,
        );
    }

    /**
     * Update the specified post in storage.
     */
    public function update(UpdatePostRequest $request, string $key): JsonResponse
    {
        $post = $this->findAuthorizedPost($request, $key, 'update');

        if ($post instanceof JsonResponse) {
            return $post;
        }

        $validated = $request->validated();
        $payload = [
            'title' => $validated['title'],
            'content' => $validated['content'],
        ];

        if (array_key_exists('header_image', $validated)) {
            $payload['header_image'] = $validated['header_image'];
        }

        foreach (['subtitle', 'category', 'tags', 'meta_title', 'meta_description'] as $field) {
            if (array_key_exists($field, $validated)) {
                $payload[$field] = $validated[$field];
            }
        }

        $oldStatus = $post->status ?? 'published';
        $oldTitle = $post->title;
        $nextStatus = $oldStatus;

        if (array_key_exists('status', $validated) && $validated['status'] !== null) {
            $nextStatus = $validated['status'];
            $payload['status'] = $nextStatus;
        }

        $nextPublishedAt = $post->published_at;

        if (array_key_exists('published_at', $validated)) {
            $nextPublishedAt = $validated['published_at'] !== null
                ? Carbon::parse($validated['published_at'])
                : null;
            $payload['published_at'] = $nextPublishedAt;
        }

        if ($nextStatus === 'published' && $nextPublishedAt === null) {
            $payload['published_at'] = now();
        }

        $post->update($payload);
        $post->load('user');

        if ($oldStatus !== $post->status) {
            ActivityLog::record(
                actor: $request->user(),
                category: ActivityLog::CATEGORY_POST,
                action: 'post_status_changed',
                description: "{$request->user()->name} mengubah status berita \"{$post->title}\" dari ".$this->formatPostStatusLabel($oldStatus).' menjadi '.$this->formatPostStatusLabel($post->status).'.',
                subjectType: 'post',
                subjectId: $post->id,
                metadata: [
                    'title' => $post->title,
                    'old_status' => $oldStatus,
                    'new_status' => $post->status,
                ],
                request: $request,
            );
        } else {
            ActivityLog::record(
                actor: $request->user(),
                category: ActivityLog::CATEGORY_POST,
                action: 'post_updated',
                description: "{$request->user()->name} memperbarui berita \"{$post->title}\".",
                subjectType: 'post',
                subjectId: $post->id,
                metadata: [
                    'title' => $post->title,
                    'old_title' => $oldTitle !== $post->title ? $oldTitle : null,
                    'status' => $post->status,
                ],
                request: $request,
            );
        }

        return $this->apiMessageResponse(
            'Artikel Diperbarui',
            "Perubahan pada artikel \"{$post->title}\" berhasil disimpan.",
            ['data' => new PostResource($post)],
        );
    }

    /**
     * Remove the specified post from storage.
     */
    public function destroy(Request $request, string $key): JsonResponse
    {
        $post = $this->findAuthorizedPost($request, $key, 'delete');

        if ($post instanceof JsonResponse) {
            return $post;
        }

        $deletedId = $post->id;
        $deletedTitle = $post->title;
        $deletedStatus = $post->status;

        $post->delete();
        Storage::disk('public')->deleteDirectory('uploads/artikel/'.$deletedId);

        ActivityLog::record(
            actor: $request->user(),
            category: ActivityLog::CATEGORY_POST,
            action: 'post_deleted',
            description: "{$request->user()->name} menghapus berita \"{$deletedTitle}\".",
            subjectType: 'post',
            subjectId: $deletedId,
            metadata: [
                'title' => $deletedTitle,
                'status' => $deletedStatus,
            ],
            request: $request,
        );

        return $this->apiMessageResponse(
            'Artikel Dihapus',
            'Artikel telah dihapus secara permanen.',
        );
    }

    /**
     * Resolve a post model by UUID or URL slug.
     */
    private function resolvePostByKey(string $key): ?Post
    {
        return Str::isUuid($key)
            ? Post::find($key)
            : Post::query()->where('slug', $key)->first();
    }

    /**
     * Apply consistent created_at / views_count ordering compatible with UUID primary keys.
     *
     * @param  Builder<Post>  $query
     */
    private function applyPostSorting($query, Request $request): void
    {
        match ($request->query('sort')) {
            'oldest' => $query->orderBy('created_at')->orderBy('id'),
            'popular' => $query->orderByDesc('views_count')->orderByDesc('created_at')->orderByDesc('id'),
            default => $query->orderByDesc('created_at')->orderByDesc('id'),
        };
    }

    /**
     * Find a post by ID or slug and verify the authenticated user is authorized for the ability.
     */
    private function findAuthorizedPost(Request $request, string $key, string $ability): Post|JsonResponse
    {
        $post = $this->resolvePostByKey($key);

        if (! $post || (! $request->user() && $post->effectiveStatus() !== 'published')) {
            return $this->notFoundResponse();
        }

        if ($request->user()->cannot($ability, $post)) {
            return $this->apiMessageResponse(
                'Akses Ditolak',
                'Anda tidak memiliki izin untuk mengubah atau menghapus artikel penulis lain.',
                [],
                403,
            );
        }

        return $post;
    }

    /**
     * Return a standardized 404 JSON response for missing posts.
     */
    private function notFoundResponse(): JsonResponse
    {
        return $this->apiMessageResponse(
            'Artikel Tidak Ditemukan',
            'Artikel yang Anda cari tidak tersedia atau telah dihapus.',
            [],
            404,
        );
    }

    private function formatPostStatusLabel(?string $status): string
    {
        return match ($status) {
            'draft' => 'Draf',
            'scheduled' => 'Terjadwal',
            default => 'Terbit',
        };
    }
}
