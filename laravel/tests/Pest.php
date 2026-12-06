<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/*
 * Pest bootstrap for the suite copied to laravel/tests/Pest/.
 * Every test in that folder boots the Laravel app and runs on a fresh DB.
 */
pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Pest');
