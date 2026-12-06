<?php

namespace App\Http\Controllers;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

abstract class Controller
{
    /**
     * Build a standardized RFC 9457 JSON response.
     *
     * @param  array<string, mixed>  $extra
     */
    protected function apiMessageResponse(
        string $title,
        string $detail,
        array $extra = [],
        int $status = 200,
        string $type = 'about:blank',
    ): JsonResponse {
        $instance = '/'.ltrim(request()->path(), '/');

        return response()->json(
            array_merge([
                'type' => $type,
                'title' => $title,
                'status' => $status,
                'detail' => $detail,
                'instance' => $instance,
            ], $extra),
            $status,
            $status >= 400 ? ['Content-Type' => 'application/problem+json'] : [],
        );
    }

    /**
     * Resolve a validated pagination size (5, 9, or 10 when allowed, defaulting to 10).
     *
     * @param  list<int>  $allowed
     */
    protected function resolvePerPage(Request $request, array $allowed = [5, 10]): int
    {
        $perPage = (int) $request->integer('per_page', 10);

        return in_array($perPage, $allowed, true) ? $perPage : 10;
    }

    /**
     * Apply a case-insensitive LIKE search across the given columns when a term is present.
     *
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $query
     * @param  list<string>  $columns
     */
    protected function applyCaseInsensitiveSearch(Builder $query, Request $request, array $columns): void
    {
        $rawSearch = $request->query('search', '');
        $search = is_scalar($rawSearch) ? trim((string) $rawSearch) : '';

        if ($search === '' || $columns === []) {
            return;
        }

        $pattern = '%'.mb_strtolower($search).'%';

        $query->where(function (Builder $subQuery) use ($columns, $pattern): void {
            foreach ($columns as $index => $column) {
                $method = $index === 0 ? 'whereRaw' : 'orWhereRaw';
                $subQuery->{$method}("LOWER({$column}) LIKE ?", [$pattern]);
            }
        });
    }
}
