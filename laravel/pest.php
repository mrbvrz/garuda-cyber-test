<?php

use Illuminate\Support\Facades\Config;

uses()->group('api');

beforeEach(function () {
    Config::set('database.default', 'sqlite');
    Config::set('database.connections.sqlite', [
        'driver' => 'sqlite',
        'database' => ':memory:',
        'prefix' => '',
    ]);
});

afterEach(function () {
    // Cleanup if needed
});

// Global helpers
function csrf_token()
{
    return request()->session()->token();
}

function actingAs($user, $guard = null)
{
    return test()->actingAs($user, $guard);
}
