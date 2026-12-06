<?php

use App\Http\Controllers\Api\ActivityLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\PostController;
use App\Http\Controllers\Api\UploadController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);
Route::get('/invitations/verify', [AuthController::class, 'verifyInvitation']);
Route::post('/invitations/accept', [AuthController::class, 'acceptInvitation']);
Route::post('/forgot-password', [AuthController::class, 'forgotPassword']);
Route::post('/reset-password', [AuthController::class, 'resetPassword']);

Route::get('/posts', [PostController::class, 'index']);
Route::get('/posts/{key}', [PostController::class, 'show'])->where('key', '[A-Za-z0-9_-]+');

Route::middleware('auth:sanctum')->group(function (): void {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'me']);
    Route::put('/profile', [AuthController::class, 'updateProfile']);
    Route::put('/profile/avatar', [AuthController::class, 'updateAvatar']);
    Route::put('/profile/password', [AuthController::class, 'updatePassword']);
    Route::get('/profile/login-history', [AuthController::class, 'loginHistory']);

    Route::post('/uploads', [UploadController::class, 'store']);

    Route::get('/stats/total-posts', [DashboardController::class, 'totalPosts']);
    Route::get('/stats/my-posts', [DashboardController::class, 'myPosts']);
    Route::get('/stats/views', [DashboardController::class, 'views']);
    Route::get('/stats/users', [DashboardController::class, 'usersCount']);
    Route::get('/stats/daily-views', [DashboardController::class, 'dailyViews']);
    Route::get('/stats/authors', [DashboardController::class, 'authors']);
    Route::get('/stats/my-archive', [DashboardController::class, 'myArchive']);
    Route::get('/stats/status', [DashboardController::class, 'statusCounts']);
    Route::get('/stats/recent-posts', [DashboardController::class, 'recentPosts']);
    Route::get('/stats/top-posts', [DashboardController::class, 'topPosts']);
    Route::get('/activity-logs', [ActivityLogController::class, 'index']);

    Route::get('/users', [UserController::class, 'index']);
    Route::post('/users', [UserController::class, 'store']);
    Route::get('/users/email-previews/{template}', [UserController::class, 'emailPreview']);
    Route::put('/users/{id}', [UserController::class, 'update'])->whereNumber('id');
    Route::post('/users/{id}/approve', [UserController::class, 'approve'])->whereNumber('id');
    Route::post('/users/{id}/deactivate', [UserController::class, 'deactivate'])->whereNumber('id');
    Route::post('/users/{id}/reactivate', [UserController::class, 'reactivate'])->whereNumber('id');
    Route::post('/users/{id}/resend-invitation', [UserController::class, 'resendInvitation'])->whereNumber('id');
    Route::delete('/users/{id}', [UserController::class, 'destroy'])->whereNumber('id');

    Route::post('/posts', [PostController::class, 'store']);
    Route::put('/posts/{key}', [PostController::class, 'update'])->where('key', '[A-Za-z0-9_-]+');
    Route::delete('/posts/{key}', [PostController::class, 'destroy'])->where('key', '[A-Za-z0-9_-]+');
});
