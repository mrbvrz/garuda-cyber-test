<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ActivityLogResource;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ActivityLogController extends Controller
{
    /**
     * Return a paginated, filterable activity audit trail for administrators.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        /** @var User|null $currentUser */
        $currentUser = $request->user();

        if (! $currentUser || ! $currentUser->isAdmin()) {
            abort(403, 'Riwayat aktivitas hanya tersedia untuk administrator.');
        }

        $rawPerPage = (int) $request->integer('per_page', 10);
        $perPage = in_array($rawPerPage, [5, 10, 20], true) ? $rawPerPage : 10;

        $query = ActivityLog::with(['actor', 'targetUser']);

        $category = $request->query('category');
        if (is_string($category) && in_array($category, [
            ActivityLog::CATEGORY_AUTH,
            ActivityLog::CATEGORY_PROFILE,
            ActivityLog::CATEGORY_POST,
            ActivityLog::CATEGORY_USER_MANAGEMENT,
        ], true)) {
            $query->where('category', $category);
        }

        $action = $request->query('action');
        if (is_string($action) && trim($action) !== '' && $action !== 'all') {
            $query->where('action', trim($action));
        }

        $filterUserId = $request->integer('user_id');
        if ($filterUserId > 0) {
            $query->where(function ($subQuery) use ($filterUserId): void {
                $subQuery->where('user_id', $filterUserId)
                    ->orWhere('target_user_id', $filterUserId);
            });
        }

        $this->applyCaseInsensitiveSearch($query, $request, [
            'actor_name',
            'actor_email',
            'action',
            'description',
        ]);

        $logs = $query->latest('id')->paginate($perPage);

        $categoryCounts = ActivityLog::query()
            ->selectRaw('category, COUNT(*) as aggregate')
            ->groupBy('category')
            ->pluck('aggregate', 'category');

        $todayLogs = ActivityLog::query()
            ->whereDate('created_at', now()->toDateString())
            ->count();

        $actors = User::query()
            ->select(['id', 'name', 'email', 'role'])
            ->orderBy('name')
            ->get()
            ->map(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->roleLabel(),
            ]);

        return ActivityLogResource::collection($logs)->additional([
            'summary' => [
                'total_logs' => (int) $categoryCounts->sum(),
                'today_logs' => $todayLogs,
                'auth_logs' => (int) ($categoryCounts[ActivityLog::CATEGORY_AUTH] ?? 0),
                'profile_logs' => (int) ($categoryCounts[ActivityLog::CATEGORY_PROFILE] ?? 0),
                'post_logs' => (int) ($categoryCounts[ActivityLog::CATEGORY_POST] ?? 0),
                'user_management_logs' => (int) ($categoryCounts[ActivityLog::CATEGORY_USER_MANAGEMENT] ?? 0),
            ],
            'actors' => $actors,
        ]);
    }
}
