<?php

namespace App\Models;

use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\PersonalAccessToken as SanctumPersonalAccessToken;

class PersonalAccessToken extends SanctumPersonalAccessToken
{
    protected $table = 'personal_access_tokens';

    protected static function booted(): void
    {
        static::saved(function (PersonalAccessToken $token): void {
            Cache::forget('sanctum:tok:'.$token->id);
        });

        static::deleted(function (PersonalAccessToken $token): void {
            Cache::forget('sanctum:tok:'.$token->id);
        });
    }

    /**
     * Increment the per-user token cache version to immediately invalidate cached tokens.
     */
    public static function bumpUserCache(int|string $userId): void
    {
        $key = 'sanctum:user_ver:'.$userId;
        $version = (int) Cache::get($key, 1);
        Cache::forever($key, $version + 1);
    }

    /**
     * Find the token instance matching the given token with APCu/cache backing.
     *
     * @param  string  $token
     * @return static|null
     */
    public static function findToken($token)
    {
        if (strpos($token, '|') === false) {
            return static::where('token', hash('sha256', $token))->first();
        }

        [$id, $secret] = explode('|', $token, 2);

        if (! ctype_digit($id) || $secret === '') {
            return null;
        }

        $cacheKey = 'sanctum:tok:'.$id;
        /** @var array<string, mixed>|null $cached */
        $cached = Cache::get($cacheKey);

        if (is_array($cached) && isset($cached['user_id'], $cached['user_ver'], $cached['token_attrs'], $cached['user_attrs'])) {
            $currentVer = (int) Cache::get('sanctum:user_ver:'.$cached['user_id'], 1);
            if ($currentVer === (int) $cached['user_ver']) {
                $instance = new static;
                $instance->setRawAttributes($cached['token_attrs'], true);
                $instance->exists = true;

                if (! hash_equals((string) $instance->token, hash('sha256', $secret))) {
                    return null;
                }

                $user = new User;
                $user->setRawAttributes($cached['user_attrs'], true);
                $user->exists = true;
                $instance->setRelation('tokenable', $user);

                return $instance;
            }
        }

        $instance = static::with('tokenable')->find($id);

        if (! $instance || ! hash_equals((string) $instance->token, hash('sha256', $secret))) {
            return null;
        }

        $tokenable = $instance->tokenable;
        if ($tokenable instanceof User) {
            $userVer = (int) Cache::get('sanctum:user_ver:'.$tokenable->id, 1);
            Cache::put($cacheKey, [
                'user_id' => $tokenable->id,
                'user_ver' => $userVer,
                'token_attrs' => $instance->getAttributes(),
                'user_attrs' => $tokenable->getAttributes(),
            ], 60);
        }

        return $instance;
    }
}
